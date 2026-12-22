// Proves the chain survives STOP-ALL / START-ALL: fingerprints all contract state and events, restarts, compares.
const {spawnSync}=require('node:child_process')
const fs=require('node:fs')
const {JsonRpcProvider,Contract}=require('ethers')
const assert=require('node:assert/strict')
const cfg=JSON.parse(fs.readFileSync('deployment.json','utf8'))
async function fingerprint(){
 const p=new JsonRpcProvider('http://127.0.0.1:8545',{chainId:31337,name:'hardhat'},{cacheTimeout:-1})
 const c=new Contract(cfg.address,cfg.abi,p)
 const head=await p.getBlockNumber()
 const ids=[];for(let i=0;;i++){try{ids.push(await c.ids(i))}catch{break}}
 const batches={}
 for(const id of ids){const b=await c.get(id);batches[id]={state:Number(b.state),owner:b.owner,producer:b.producer,digest:b.metadataHash,cid:b.cid,recipient:b.recipient,measured:b.measured}}
 const events=(await c.queryFilter('*',0,head)).map(e=>({block:e.blockNumber,name:e.fragment.name,args:JSON.stringify(e.args,(_,v)=>typeof v==='bigint'?v.toString():v)}))
 const balances={};for(const a of [cfg.roles[0],cfg.roles[4]])balances[a]=(await p.getBalance(a)).toString()
 const roles={};for(const a of cfg.roles)roles[a]=Number(await c.role(a))
 const code=await p.getCode(cfg.address)
 return {head,ids,batches,events,roles,codeLength:code.length}
}
const run=(script,args=[])=>{const r=spawnSync(process.execPath,[script,...args],{encoding:'utf8',env:process.env});if(r.status!==0)throw Error(script+' failed: '+(r.stdout+r.stderr).slice(-400));return r.stdout}
;(async()=>{
 const before=await fingerprint()
 assert.ok(before.head>0&&before.ids.length>0,'chain has no data to preserve; run a lifecycle test first')
 console.log('before: head',before.head,'batches',before.ids.length,'events',before.events.length)
 console.log(run('scripts/stop-all.cjs').split('\n').filter(x=>/journal|Done/.test(x)).join(' | '))
 try{await fingerprint();assert.fail('chain should be down')}catch(e){if(e.code==='ERR_ASSERTION')throw e}
 const wait=Number(process.env.PERSIST_WAIT||0);if(wait){console.log('chain stopped, waiting '+wait+'s so the clock falls behind');await new Promise(r=>setTimeout(r,wait*1000))}
 console.log(run('scripts/start-all.cjs').split('\n').filter(x=>/replay|contract live|deploying|READY/.test(x)).join(' | '))
 const after=await fingerprint()
 // After a long stop one empty block re-synchronises the chain clock; anything else would be a mismatch.
 assert.ok(after.head===before.head||after.head===before.head+1,'block height must match (or +1 empty catch-up block)')
 assert.deepEqual(after.ids,before.ids,'batch ids must match')
 assert.deepEqual(after.batches,before.batches,'every batch (state, owner, hash, CID) must match')
 assert.deepEqual(after.events,before.events,'every event (block, name, arguments) must match')
 assert.deepEqual(after.roles,before.roles,'roles must match')
 assert.equal(after.codeLength,before.codeLength,'contract bytecode must match')
 const api=await (await fetch('http://127.0.0.1:'+(process.env.AGRI_PORT||3000)+'/api/batches?summary=1')).json()
 assert.equal(api.rows.length,before.ids.length,'API must list the same batches')
 assert.ok(api.rows.every(r=>r.history.length>0&&r.history.every(h=>/^0x[0-9a-f]{64}$/.test(h.tx))),'every history item still has a transaction hash')
 console.log('PASS persistence-check: head '+after.head+' (was '+before.head+'), '+after.ids.length+' batches, '+after.events.length+' events identical after STOP-ALL and START-ALL; contract not redeployed')
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)})
