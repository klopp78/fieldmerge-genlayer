import test from 'node:test'
import assert from 'node:assert/strict'
import {verified,checkRecord,reportId} from '../src/core.js'
const p={actor:'a',address:'b',id:'r',args:['site','body'],method:'file_report'}
const receipt={from_address:'a',to_address:'b',statusName:'FINALIZED',lifecycle:{state:'finalized',outcome:'accepted'},txExecutionResultName:'FINISHED_WITH_RETURN'}
test('exact finality',()=>{
  assert.ok(verified(receipt,p))
  for(const bad of [{statusName:'ACCEPTED'},{from_address:'c'},{to_address:'d'}])
    assert.throws(()=>verified({...receipt,...bad},p))
  assert.equal(verified({...receipt,txExecutionResultName:'REVERT'},p),false)
})
test('specific report and ticket',()=>{
  const r={ticket:'t',incoming:{id:'r',author:'a',site:'site',note:'body'}}
  checkRecord(p,r,{id:'t'})
  assert.throws(()=>checkRecord(p,r,{id:'r'}))
  assert.throws(()=>checkRecord({...p,id:'another'},r,{id:'t'}))
  assert.throws(()=>checkRecord({...p,method:'close_ticket'},r,{id:'t'}))
})
test('concurrent filings do not use global latest',async()=>{
  assert.notEqual(await reportId('a','one'),await reportId('a','two'))
})
