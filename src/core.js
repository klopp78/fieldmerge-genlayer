export function verified(receipt,p) {
  if(receipt?.from_address?.toLowerCase()!==p.actor || receipt?.to_address?.toLowerCase()!==p.address.toLowerCase() ||
    receipt.statusName!=='FINALIZED'||receipt.lifecycle?.state!=='finalized') throw Error('Finalized transaction identity not verified.')
  return receipt.lifecycle.outcome==='accepted' && receipt.txExecutionResultName==='FINISHED_WITH_RETURN'
}
export function checkRecord(p,r,t){
  if(!t || t.id!==r?.ticket || r.incoming.id!==p.id) throw Error('Ticket identity mismatch.')
  if(p.method==='file_report'){
    if(r.incoming.author!==p.actor||r.incoming.site!==p.args[0]||r.incoming.note!==p.args[1]) throw Error('Report readback mismatch.')
  } else if(t.id!==p.id||!t.closed||t.owner!==p.actor) throw Error('Closure not verified.')
}
export async function reportId(actor,nonce){
  const bytes=new TextEncoder().encode(JSON.stringify([actor.toLowerCase(),nonce]))
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
}
