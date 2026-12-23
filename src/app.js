import './style.css'
import {createIcons,Wallet,ArrowUpRight,RefreshCw,Plus,ChevronLeft,ChevronRight} from 'lucide'
import {createClient} from 'genlayer-js'
import {studionet} from 'genlayer-js/chains'
import {formatEther} from 'viem'
import {checkRecord,reportId,verified} from './core.js'
const $=id=>document.getElementById(id)
const reader=createClient({chain:studionet})
const {address}=await (await fetch('./deployment.json',{cache:'no-store'})).json()
const pending='fieldmerge:'+address
let actor, wallet, client, offset=0, selected='', busy=false
createIcons({icons:{Wallet,ArrowUpRight,RefreshCw,Plus,ChevronLeft,ChevronRight}})
const show=t=>{$('notice').textContent=t}
const add=(el,tag,text,cls='')=>{
  const n=document.createElement(tag)
  n.className=cls
  n.textContent=text
  el.append(n)
  return n
}
const stamp=t=>new Date(t*1000).toLocaleString()
async function guard(fn){
  if(busy)return
  busy=true
  try{await fn()}catch(e){show(e.shortMessage||e.message||String(e))}
  finally{busy=false}
}
const read=(functionName,args=[])=>reader.readContract({address,functionName,args,transactionHashVariant:'latest-final'})
async function check(){
  if(!address)throw Error('Waiting for Studionet deployment.')
  if(await read('version')!=='fieldmerge.1')throw Error('Unexpected contract version.')
  $('network').href='https://explorer-studio.genlayer.com/address/'+address
}
async function get(method,id){
  const value=JSON.parse(await read(method,[id]))
  if((value.incoming?.id||value.id)!==id)throw Error('Unexpected record.')
  return value
}
function compose(on){$('compose').hidden=!on;$('detail').hidden=on}
async function detail(id){
  const r=await get('report',id), t=await get('ticket',r.ticket)
  const pane=$('detail')
  compose(false)
  selected=id
  document.querySelectorAll('.item').forEach(b=>b.classList.toggle('active',b.dataset.id===id))
  pane.replaceChildren()
  const row=add(pane,'div','','row')
  add(row,'h2',r.incoming.site)
  add(row,'span',r.route,'badge '+r.route)
  add(pane,'p',r.incoming.note)
  add(pane,'small',stamp(r.incoming.time)+' · '+r.incoming.author)
  const state=t.closed?'Closed':t.expires*1000<=Date.now()?'Expired':'Open'
  add(pane,'h3',state+' · '+t.count+' report(s) · Ticket '+t.id.slice(0,10))
  add(pane,'small',t.closed?'Closed '+stamp(t.closed):'Merge window ends '+stamp(t.expires))
  function jump(where,label){
    add(pane,'button',label).onclick=()=>guard(()=>detail(where))
  }
  if(r.previous)jump(r.previous,'Previous observation')
  if(t.last!==id)jump(t.last,'Latest observation')
  if(state==='Open'&&t.owner===actor)add(pane,'button','Close ticket').onclick=()=>guard(()=>send('close_ticket',[t.id],t.id))
  add(pane,'h3',Object.keys(r.pairs).length?'Candidate comparisons':'First report at this site in the active window')
  for(const [key,pair] of Object.entries(r.pairs)){
    const a=add(pane,'article','')
    const other=await get('report',key)
    add(a,'small','Asset: '+pair[0]+'  /  Fault: '+pair[1])
    add(a,'p',other.incoming.note)
    add(a,'button','View '+key.slice(0,10)).onclick=()=>guard(()=>detail(key))
  }
  const box=add(pane,'details','')
  add(box,'summary','On-chain records')
  add(box,'pre',JSON.stringify({report:r,ticket:t},null,2))
  location.hash=id
}
async function list(focus){
  await check()
  const ids=JSON.parse(await read('recent',[BigInt(offset)]))
  const entries=await Promise.all(ids.map(id=>get('report',id)))
  $('list').replaceChildren()
  for(const r of entries){
    const b=add($('list'),'button','','item')
    b.dataset.id=r.incoming.id
    const row=add(b,'span','','row')
    add(row,'b',r.incoming.site)
    add(row,'span',r.route,'badge '+r.route)
    add(b,'p',r.incoming.note)
    add(b,'small',stamp(r.incoming.time))
    b.onclick=()=>guard(()=>detail(r.incoming.id))
  }
  $('page').textContent='Page '+(offset/12+1)
  $('prev').disabled=offset===0
  $('next').disabled=ids.length<12
  if(focus||ids.length)await detail(focus||ids[0])
  else $('detail').textContent='No reports on this page.'
}
async function identity(){
  if(!client||!actor||Number(await wallet.request({method:'eth_chainId'}))!==61999||
     (await wallet.request({method:'eth_accounts'}))[0]?.toLowerCase()!==actor)throw Error('Connect your wallet to Studionet.')
}
$('provider').onchange=()=>{actor=client=wallet=null;$('account').textContent='Connect wallet'}
$('connect').onclick=()=>guard(async()=>{
  const provider=$('provider').value==='okx'?window.okxwallet:window.ethereum
  if(!provider?.request)throw Error('Wallet unavailable.')
  const [a]=await provider.request({method:'eth_requestAccounts'})
  if(Number(await provider.request({method:'eth_chainId'}))!==61999){
    try{await provider.request({method:'wallet_switchEthereumChain',params:[{chainId:'0xf22f'}]})}
    catch(e){
      if(e.code!==4902)throw e
      await provider.request({method:'wallet_addEthereumChain',params:[{chainId:'0xf22f',chainName:'GenLayer Studionet',nativeCurrency:{name:'Test GEN',symbol:'GEN',decimals:18},rpcUrls:[studionet.rpcUrls.default.http[0]]}]})
    }
  }
  actor=a.toLowerCase()
  wallet=provider
  client=createClient({chain:studionet,provider,account:actor})
  await identity()
  $('account').textContent=a.slice(0,6)+'...'+a.slice(-4)
  show('Connected to Studionet.')
  if(selected&&$('compose').hidden)await detail(selected)
})
function track(p){
  $('tx').hidden=$('resume').hidden=false
  $('tx').href='https://explorer-studio.genlayer.com/tx/'+p.tx
}
async function finish(p){
  if(p.address!==address)throw Error('Pending contract mismatch.')
  track(p)
  show('Awaiting finalized execution...')
  const receipt=await reader.waitForTransactionReceipt({hash:p.tx,waitUntil:'finalized',fullTransaction:true,retries:80,interval:8000})
  if(!verified(receipt,p)){
    localStorage.removeItem(pending)
    $('resume').hidden=true
    throw Error('Finalized without successful execution. Inspect transaction.')
  }
  checkRecord(p,await get('report',p.id),await get('ticket',(await get('report',p.id)).ticket))
  localStorage.removeItem(pending)
  $('resume').hidden=true
  offset=0
  await list(p.id)
  $('compose').reset()
  show('Finalized and verified against contract state.')
}
async function send(method,args,id){
  if(localStorage.getItem(pending))throw Error('Check the pending transaction first.')
  await check()
  await identity()
  const request={address,functionName:method,args,value:0n}
  const fees=await client.estimateTransactionFeesForWrite(request)
  if(!confirm([method, ...args, actor, address,'Estimated protocol fee: '+formatEther(BigInt(fees.feeValue))+' test GEN. No transfer.'].join('\n')))return
  await identity()
  const tx=await client.writeContract({...request,fees:{feeValue:fees.feeValue,distribution:fees.distribution,messageAllocations:fees.messageAllocations}})
  const p={actor,address,tx,method,args,id}
  localStorage.setItem(pending,JSON.stringify(p))
  await finish(p)
}
$('compose').onsubmit=e=>{
  e.preventDefault()
  guard(async()=>{
    await identity()
    const nonce=crypto.randomUUID(),note=$('note').value.trim()
    if(new TextEncoder().encode(note).length>480)throw Error('Observation exceeds 480 bytes.')
    await send('file_report',[$('site').value,note,nonce],await reportId(actor,nonce))
  })
}
$('resume').onclick=()=>guard(()=>finish(JSON.parse(localStorage.getItem(pending))))
$('new').onclick=()=>{if(!busy){compose(true);$('site').focus()}}
$('cancel').onclick=()=>compose(false)
$('prev').onclick=()=>guard(()=>{offset=Math.max(0,offset-12);return list()})
$('next').onclick=()=>guard(()=>{offset+=12;return list()})
$('refresh').onclick=()=>guard(()=>list(selected))
await guard(async()=>{
  const saved=localStorage.getItem(pending)
  if(saved)track(JSON.parse(saved))
  await list(/^#[0-9a-f]{64}$/.test(location.hash)?location.hash.slice(1):'')
  show(saved?'Unverified transaction. Check finality.':'Finalized reports · Studionet')
})
