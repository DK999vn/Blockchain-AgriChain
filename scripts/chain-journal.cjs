// Makes the local Hardhat chain survive restarts.
// Hardhat keeps its chain only in memory, so every block is journaled (sender, target, calldata, value, gas, timestamp)
// to .run/chain-journal.jsonl and replayed in order on the next start. Same blocks, same events, same contract address.
// Transaction hashes of replayed blocks differ from the original ones (replayed transactions are unsigned), so receipts saved
// before a restart are historical records, while the events and state on the chain are identical.
const fs=require('node:fs')
const path=require('node:path')
const RPC=process.env.RPC_URL||'http://127.0.0.1:8545'
const FILE=path.resolve('.run/chain-journal.jsonl')
let id=0
async function rpc(method,params=[]){
 const r=await fetch(RPC,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',method,params,id:++id}),signal:AbortSignal.timeout(15000)})
 const j=await r.json()
 if(j.error)throw Error(method+': '+j.error.message)
 return j.result
}
const head=async()=>parseInt(await rpc('eth_blockNumber'),16)
const hex=n=>'0x'+n.toString(16)
async function readBlock(n){
 const b=await rpc('eth_getBlockByNumber',[hex(n),true])
 return {n,time:parseInt(b.timestamp,16),txs:b.transactions.map(t=>({from:t.from,to:t.to,data:t.input,value:t.value,gas:t.gas,maxFee:t.maxFeePerGas,maxPriority:t.maxPriorityFeePerGas,gasPrice:t.gasPrice}))}
}
const lines=()=>fs.existsSync(FILE)?fs.readFileSync(FILE,'utf8').split('\n').filter(Boolean).length:0
// Append the blocks the file does not hold yet. If the chain is shorter than the file (fresh chain), rewrite from scratch.
async function sync(){
 const h=await head(),have=lines()
 if(have>h){fs.renameSync(FILE,FILE.replace('.jsonl','-'+Date.now()+'.old'))}
 let from=lines()+1
 if(from>h)return {saved:0,head:h}
 fs.mkdirSync(path.dirname(FILE),{recursive:true})
 let out=''
 for(let n=from;n<=h;n++)out+=JSON.stringify(await readBlock(n))+'\n'
 if(lines()!==from-1)return {saved:0,head:h}// another process (STOP-ALL vs watcher) already wrote these blocks
 fs.appendFileSync(FILE,out)
 return {saved:h-from+1,head:h}
}
async function replay(log=console.log){
 if(!fs.existsSync(FILE))return 0
 const blocks=fs.readFileSync(FILE,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l))
 if(!blocks.length)return 0
 if(await head()!==0)throw Error('replay needs a fresh chain')
 const impersonated=new Set()
 for(const b of blocks){
  if(b.n!==(await head())+1)throw Error('journal gap at block '+b.n)
  await rpc('evm_setNextBlockTimestamp',[hex(b.time)])
  if(!b.txs.length){await rpc('evm_mine');continue}
  if(b.txs.length>1)throw Error('block '+b.n+' has several transactions; journal replay supports one per block')
  const t=b.txs[0]
  if(!impersonated.has(t.from)){await rpc('hardhat_impersonateAccount',[t.from]);impersonated.add(t.from)}
  const tx={from:t.from,data:t.data,value:t.value,gas:t.gas}
  if(t.to)tx.to=t.to
  if(t.maxFee){tx.maxFeePerGas=t.maxFee;tx.maxPriorityFeePerGas=t.maxPriority}else tx.gasPrice=t.gasPrice
  const hash=await rpc('eth_sendTransaction',[tx])
  const rc=await rpc('eth_getTransactionReceipt',[hash])
  if(!rc||rc.status!=='0x1')log('warning: replayed transaction in block '+b.n+' did not succeed (status '+(rc&&rc.status)+')')
  if(await head()!==b.n)throw Error('block number drift at '+b.n)
 }
 return blocks.length
}
// Hardhat's clock restarts at the moment the node starts; a journal from earlier needs an earlier genesis date.
function genesisDate(){
 if(!fs.existsSync(FILE))return undefined
 const first=fs.readFileSync(FILE,'utf8').split('\n').find(Boolean)
 return first?new Date((JSON.parse(first).time-120)*1000).toISOString():undefined
}
// After replay the chain clock lags real time; one empty block at the present moment brings it back.
async function catchUp(){
 const last=await rpc('eth_getBlockByNumber',['latest',false]),now=Math.floor(Date.now()/1000)
 if(now-parseInt(last.timestamp,16)>30){await rpc('evm_setNextBlockTimestamp',[hex(now)]);await rpc('evm_mine')}
}
module.exports={sync,replay,head,lines,FILE,genesisDate,catchUp}
if(require.main===module){
 const mode=process.argv[2]
 if(mode==='watch'){
  ;(async()=>{
   for(;;){try{await sync()}catch{}await new Promise(r=>setTimeout(r,3000))}
  })()
 }else sync().then(r=>console.log(JSON.stringify(r)),e=>{console.error(e.message);process.exit(1)})
}
