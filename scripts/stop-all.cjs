// Stops only the processes recorded by start-all.cjs (by PID, verified to be node).
const fs=require('node:fs')
const {spawnSync}=require('node:child_process')
const f='.run/pids.json'
if(!fs.existsSync(f)){console.log('[STOP-ALL] nothing recorded, nothing to stop');process.exit(0)}
const pids=JSON.parse(fs.readFileSync(f,'utf8'))
// Save every block before the chain stops so the next START-ALL can replay it.
try{const r=require('./chain-journal.cjs');r.sync().then(x=>console.log('[STOP-ALL] chain journal saved, head '+x.head),()=>console.log('[STOP-ALL] chain not reachable, journal left as it was')).then(stopAll)}catch{stopAll()}
function stopAll(){
for(const [name,pid] of Object.entries(pids)){
 const q=spawnSync('tasklist',['/FI','PID eq '+pid,'/FO','CSV','/NH'],{encoding:'utf8'})
 if(!/node\.exe|cloudflared\.exe/i.test(q.stdout)){console.log('[STOP-ALL] '+name+' ('+pid+') already stopped');continue}
 const r=spawnSync('taskkill',['/PID',String(pid),'/T','/F'],{encoding:'utf8'})
 console.log('[STOP-ALL] '+name+' ('+pid+') '+(r.status===0?'stopped':'failed: '+(r.stderr||r.stdout).trim()))
}
fs.unlinkSync(f)
console.log('[STOP-ALL] Done. The chain is journaled in .run/chain-journal.jsonl and replays on the next START-ALL; IPFS data in .agri-ipfs is kept.')
}
