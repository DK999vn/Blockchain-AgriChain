// START-ALL backend: starts only what is missing, never redeploys over a live contract.
const {spawn,spawnSync}=require('node:child_process')
const fs=require('node:fs')
const {join,resolve}=require('node:path')
const PORT=process.env.AGRI_PORT||'3000'
const RPC='http://127.0.0.1:8545'
const run=resolve('.run')
fs.mkdirSync(run,{recursive:true})
const pidFile=join(run,'pids.json')
const pids=fs.existsSync(pidFile)?JSON.parse(fs.readFileSync(pidFile,'utf8')):{}
const env={...process.env,AGRI_STORAGE:'kubo',NEXT_PUBLIC_AGRI_STORAGE:'kubo',IPFS_PATH:resolve('.agri-ipfs'),RPC_URL:RPC,START_BLOCK:'0',NEXT_TELEMETRY_DISABLED:'1'}
delete env.DEPLOY_KEY
const journal=require('./chain-journal.cjs')
const hh=require.resolve('hardhat/internal/cli/cli.js')
const next=require.resolve('next/dist/bin/next')
const save=()=>fs.writeFileSync(pidFile,JSON.stringify(pids,null,2))
const say=m=>console.log('[START-ALL] '+m)
const rpc=async(method,params=[])=>{
 const r=await fetch(RPC,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',method,params,id:1}),signal:AbortSignal.timeout(3000)})
 return (await r.json()).result
}
const alive=async()=>{try{return await rpc('eth_chainId')==='0x7a69'}catch{return false}}
const http=async u=>{try{return (await fetch(u,{signal:AbortSignal.timeout(3000)})).ok}catch{return false}}
async function until(fn,label,tries=100){
 for(let i=0;i<tries;i++){if(await fn())return;await new Promise(r=>setTimeout(r,600))}
 throw Error('Timeout waiting for '+label)
}
function service(name,args){
 const out=fs.openSync(join(run,name+'.log'),'a')
 const p=spawn(process.execPath,args,{env,detached:true,stdio:['ignore',out,out],windowsHide:true})
 p.unref()
 pids[name]=p.pid;save()
 return p.pid
}
function step(args){
 const r=spawnSync(process.execPath,args,{env,stdio:'inherit',windowsHide:true})
 if(r.status!==0)throw Error('Failed: '+args.join(' '))
}
function locate(dir){
 for(const item of fs.readdirSync(dir,{withFileTypes:true})){
  const p=join(dir,item.name)
  if(item.isFile()&&item.name==='ipfs.exe')return p
  if(item.isDirectory()&&item.name!=='node_modules'){const f=locate(p);if(f)return f}
 }
}
async function main(){
 say('Node '+process.version)
 // IPFS (Kubo): real repository, real CIDs. The app calls the binary in --offline mode.
 env.KUBO_BIN=env.KUBO_BIN||locate(resolve('node_modules/kubo'))
 if(!env.KUBO_BIN)throw Error('Kubo binary missing. Run npm install or set KUBO_BIN.')
 if(!fs.existsSync(join(env.IPFS_PATH,'config'))){say('init IPFS repo');const r=spawnSync(env.KUBO_BIN,['init','--empty-repo'],{env,stdio:'inherit'});if(r.status!==0)throw Error('ipfs init failed')}
 const v=spawnSync(env.KUBO_BIN,['--offline','id','-f','<id>'],{env,encoding:'utf8'})
 say('IPFS ready, peer '+(v.stdout||'').trim())
 // Hardhat chain 31337
 let fresh=false
 let running=await alive()
 // A node that is up but empty cannot take a journal (its clock and block numbers are already set): restart it from the journal.
 if(running&&journal.lines()&&await journal.head()===0&&pids.hardhat){say('Hardhat is running with an empty chain but a journal exists; restarting it to replay');try{process.kill(pids.hardhat)}catch{};await new Promise(r=>setTimeout(r,1500));running=await alive()}
 if(running)say('Hardhat already running on 8545, reusing')
 else{
  const reset=process.argv.includes('--reset');if(reset&&fs.existsSync(journal.FILE)){fs.renameSync(journal.FILE,journal.FILE.replace('.jsonl','-'+Date.now()+'.old'));say('--reset: previous chain journal archived, starting an empty chain')}
  const genesis=journal.genesisDate();if(genesis)env.AGRI_INITIAL_DATE=genesis
  say('starting Hardhat node');service('hardhat',[hh,'node','--hostname','127.0.0.1'])
  await until(alive,'Hardhat RPC');fresh=true
  // Fake-ETH balances given to your own wallets (scripts/local-wallets.cjs) are not blocks: apply them before any replay.
  if(fs.existsSync(join(run,'faucet.json'))){const f=JSON.parse(fs.readFileSync(join(run,'faucet.json'),'utf8'));for(const [a,eth] of Object.entries(f))await rpc('hardhat_setBalance',[a,'0x'+(BigInt(Math.round(Number(eth)*1000))*10n**15n).toString(16)]);say('applied fake-ETH balances for '+Object.keys(f).length+' wallet(s)')}
  if(journal.lines()){say('replaying '+journal.lines()+' journaled blocks (chain survives restart)');const n=await journal.replay(say);await journal.catchUp();say('replayed '+n+' blocks, head '+await journal.head())}
 }
 // Compile (cached) and deploy only when no contract bytecode exists at the recorded address
 step([hh,'compile'])
 let dep=fs.existsSync('deployment.json')?JSON.parse(fs.readFileSync('deployment.json','utf8')):null
 const code=dep?await rpc('eth_getCode',[dep.address,'latest']):'0x'
 let deployed=false
 if(dep&&code&&code!=='0x')say('contract live at '+dep.address+', no redeploy (data preserved)')
 else{
  if(dep)fs.copyFileSync('deployment.json',join(run,'deployment-'+Date.now()+'.json'))
  say('deploying contract');step([hh,'run','scripts/deploy.js','--network','localhost']);deployed=true
 }
 // Journal watcher: keeps .run/chain-journal.jsonl in step with the chain (started only after any replay)
 if(!pids.journal||!/node\.exe/i.test(spawnSync('tasklist',['/FI','PID eq '+pids.journal,'/FO','CSV','/NH'],{encoding:'utf8'}).stdout))service('journal',[join(__dirname,'chain-journal.cjs'),'watch'])
 // Web app (rebuild only when a new deployment changed the embedded config)
 const newest=d=>fs.readdirSync(d,{withFileTypes:true}).reduce((m,e)=>Math.max(m,e.isDirectory()?newest(join(d,e.name)):fs.statSync(join(d,e.name)).mtimeMs),0)
 const stale=fs.existsSync('.next/BUILD_ID')&&Math.max(newest('app'),newest('lib'),fs.statSync('deployment.json').mtimeMs,fs.existsSync('next.config.js')?fs.statSync('next.config.js').mtimeMs:0)>fs.statSync('.next/BUILD_ID').mtimeMs
 if(stale&&!deployed&&pids.next){try{process.kill(pids.next)}catch{};delete pids.next;save()}
 if(deployed||stale||!fs.existsSync('.next/BUILD_ID')){say('building Next.js');step([next,'build'])}
 if(await http('http://127.0.0.1:'+PORT+'/'))say('web already running on '+PORT)
 else{say('starting web on '+PORT);service('next',[next,'start','-H','127.0.0.1','-p',PORT])}
 await until(()=>http('http://127.0.0.1:'+PORT+'/'),'web app')
 // Health report
 const code2=await rpc('eth_getCode',[JSON.parse(fs.readFileSync('deployment.json','utf8')).address,'latest'])
 say('chainId '+parseInt(await rpc('eth_chainId'),16)+', block '+parseInt(await rpc('eth_blockNumber'),16)+', bytecode '+((code2.length-2)/2)+' bytes')
 say('READY http://127.0.0.1:'+PORT+'/')
 if(process.argv.includes('--open')&&process.platform==='win32')spawn('cmd',['/c','start','','http://127.0.0.1:'+PORT+'/'],{detached:true,stdio:'ignore'}).unref()
}
main().catch(e=>{console.error('[START-ALL] ERROR: '+e.message);process.exitCode=1})
