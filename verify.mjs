// Read-only Studionet verification. No wallet access.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createClient,abi} from 'genlayer-js'
import {studionet} from 'genlayer-js/chains'
import {reportId,verified,checkRecord} from './src/core.js'

const {address,deployment,examples=[]}=JSON.parse(readFileSync('public/deployment.json','utf8'))
const client=createClient({chain:studionet})
assert.equal(studionet.id,61999)
const read=(functionName,args=[])=>client.readContract({address,functionName,args,transactionHashVariant:'latest-final'})
const tx=hash=>client.waitForTransactionReceipt({hash,waitUntil:'finalized',fullTransaction:true,retries:8,interval:6000})
const norm=s=>s.replaceAll('\r\n','\n').trimEnd()
const code=norm(readFileSync('contracts/field_merge.py','utf8'))
assert.equal(norm(await client.getContractCode(address)),code)
assert.equal(await read('version'),'fieldmerge.1')
const deploy=await tx(deployment)
assert.equal(deploy.statusName,'FINALIZED')
assert.equal(deploy.lifecycle.outcome,'accepted')
assert.equal(deploy.txExecutionResultName,'FINISHED_WITH_RETURN')
console.log('Source SHA256',createHash('sha256').update(code).digest('hex'),address)
const records=[]
function canonical(v){
  if(Array.isArray(v))return '['+v.map(canonical).join(',')+']'
  if(v && typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'
  return JSON.stringify(v).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))
}
for(const e of examples){
  const receipt=await tx(e.tx)
  const actor=receipt.from_address.toLowerCase()
  assert.ok(verified(receipt,{actor,address}))
  assert.equal(BigInt(receipt.fees.userValue),0n)
  const call=abi.calldata.decode(Uint8Array.from(receipt.data.calldata.raw))
  assert.equal(call.get(''),'file_report')
  assert.deepEqual(call.get('args'),e.args)
  const id=await reportId(actor,e.args[2])
  const record=JSON.parse(await read('report',[id]))
  const ticket=JSON.parse(await read('ticket',[record.ticket]))
  checkRecord({method:'file_report',actor,id,args:e.args},record,ticket)
  assert.equal(record.route,e.route)
  const tickets={}
  for(const candidate of Object.keys(record.pairs)){
    tickets[candidate]=JSON.parse(await read('report',[candidate])).incoming
  }
  const binding=canonical({tickets,incoming:record.incoming})
  assert.equal(createHash('sha256').update(binding).digest('hex'),record.input)
  console.log(id,record.route,ticket.id,ticket.count)
  records.push(record)
}
if(records.length){
  assert.equal(records.length,3)
  assert.equal(records[1].previous,records[0].incoming.id)
  assert.equal(records[1].ticket,records[0].ticket)
  assert.deepEqual(records[1].pairs[records[0].ticket],['SAME','SAME'])
  assert.notEqual(records[2].ticket,records[0].ticket)
  assert.ok(records[2].pairs[records[0].ticket].includes('DIFFERENT'))
  assert.ok(JSON.parse(await read('ticket',[records[0].ticket])).count>=2)
  console.log('Synthetic replay checked.')
}
