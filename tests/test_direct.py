from pathlib import Path
import datetime
import hashlib
import json
import pytest
from gltest.direct import VMContext, deploy_contract

A, B = ["0x" + c * 40 for c in "12"]
SITE = "park-12"
NOTE = "North gate: lamp 7 is out after dusk."
TIME = 1798000000


def warp(vm, t):
    import genlayer as gl
    value = datetime.datetime.fromtimestamp(t, datetime.timezone.utc).isoformat()
    vm.warp(value)
    gl.message.datetime = value


@pytest.fixture
def desk():
    vm = VMContext()
    with vm.activate():
        c = deploy_contract(Path(__file__).resolve().parents[1] / 'contracts/field_merge.py', vm)
        from genlayer import Address
        vm.sender = Address(A)
        warp(vm, TIME)
        rid = c.file_report(SITE, NOTE, "00000001")
        assert rid == hashlib.sha256(json.dumps([A,"00000001"],separators=(',',':')).encode()).hexdigest()
        yield vm, c, rid


def model(vm, result):
    vm.clear_mocks()
    vm.mock_llm('FIELDMERGE_V1', json.dumps(json.dumps(result)))


@pytest.mark.parametrize('pair,route', [
    (['SAME','SAME'],'merged'), (['DIFFERENT','SAME'],'new'),
    (['SAME','DIFFERENT'],'new'), (['UNCLEAR','SAME'],'review'),
    (['SAME'],'review'), (['YES','SAME'],'review'), (True,'review')])
def test_routing(desk, pair, route):
    vm, c, rid = desk
    from genlayer import Address
    vm.sender = Address(B)
    model(vm, {rid: pair})
    new = c.file_report(SITE, "Lamp seven by the north gate no longer lights up.", "00000001")
    r = json.loads(c.report(new))
    assert r['route'] == route
    assert r['ticket'] == (rid if route == 'merged' else new)
    assert json.loads(c.ticket(rid))['count'] == (2 if route == 'merged' else 1)
    assert vm.run_validator()
    assert not vm.run_validator(leader_result='{}')
    if route == 'merged':
        assert r['previous'] == rid
        with pytest.raises(Exception):
            c.close_ticket(rid)


def test_ambiguous(desk):
    vm,c,rid = desk
    model(vm,{rid:['DIFFERENT','SAME']})
    b = c.file_report(SITE, "Lamp 8 near north gate is dark.", "00000002")
    model(vm,{rid:['SAME','SAME'], b:['SAME','SAME']})
    d = c.file_report(SITE, "Another dark light by north gate.", "00000003")
    assert json.loads(c.report(d))['route'] == 'review'
    assert json.loads(c.recent(1)) == [b,rid]


def test_closed(desk):
    vm,c,rid = desk
    c.close_ticket(rid)
    with pytest.raises(Exception):
        c.close_ticket(rid)
    new = c.file_report(SITE,NOTE,"00000002")
    assert json.loads(c.report(new))['pairs'] == {}


def test_replay_expiry_and_zone(desk):
    vm,c,rid = desk
    with pytest.raises(Exception):
        c.file_report(SITE, NOTE, "00000001")
    other = c.file_report("park-13", NOTE, "00000002")
    assert json.loads(c.report(other))['pairs'] == {}
    warp(vm, TIME+86400)
    new = c.file_report(SITE, NOTE, "00000003")
    assert json.loads(c.report(new))['pairs'] == {}


@pytest.mark.parametrize("site,note,nonce", [
    ("ABC",NOTE,"12345678"), (SITE,"brief","12345678"),
    (SITE,"a"*481,"12345678"), (SITE,NOTE,"x")])
def test_bad_input(desk,site,note,nonce):
    with pytest.raises(Exception):
        desk[1].file_report(site,note,nonce)
