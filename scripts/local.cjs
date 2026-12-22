const {spawn,spawnSync}=require('node:child_process')
const {existsSync,mkdirSync,openSync}=require('node:fs')
const {kuboBinary}=require('./platform.cjs')
const {join,resolve}=require('node:path')
const net=require('node:net')
const PORT=process.env.AGRI_PORT||'3000'
const children=[]
const lan=process.env.AGRI_LAN==='1'
const ip=Object.values(require('node:os').networkInterfaces()).flat().find(x=>x&&!x.internal&&x.family==='IPv4'&&/^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(x.address))?.address
if(lan&&!ip)throw Error('No private IPv4 found')
if(lan)console.log('QR origin: http://'+ip+':'+PORT)
const env={...process.env,AGRI_STORAGE:'kubo',NEXT_PUBLIC_AGRI_STORAGE:'kubo',NEXT_PUBLIC_QR_ORIGIN:lan?'http://'+ip+':'+PORT:'',IPFS_PATH:resolve('.agri-ipfs'),RPC_URL:'http://127.0.0.1:8545',START_BLOCK:'0',NEXT_TELEMETRY_DISABLED:'1'}
delete env.DEPLOY_KEY
// The verification run uploads more batches per minute than a person would; the limiter itself is tested by upload-auth-check.mjs.
if(process.argv.includes('--verify'))Object.assign(env,{AGRI_LIMIT_IP:'1000',AGRI_LIMIT_WALLET:'1000'})
const hh=require.resolve('hardhat/internal/cli/cli.js')
const next=require.resolve('next/dist/bin/next')
function run(bin,args){
 console.log('>',bin,...args)
 const result=spawnSync(bin,args,{stdio:'inherit',windowsHide:true,env})
 if(result.error)throw result.error
 if(result.status!==0)throw Error('Failed: '+args.join(' '))
}
// Runs independent checks at the same time and prints each one's output in one piece.
async function together(names){
 const results=await Promise.all(names.map(name=>new Promise(done=>{
  const p=spawn(process.execPath,['scripts/'+name],{env,windowsHide:true});let text=''
  p.stdout.on('data',d=>text+=d);p.stderr.on('data',d=>text+=d)
  p.on('close',code=>{console.log('> scripts/'+name+'\n'+text.trimEnd());done([name,code])})
 })))
 const failed=results.filter(r=>r[1]!==0).map(r=>r[0])
 if(failed.length)throw Error('Failed: '+failed.join(', '))
}
function stop(){for(const p of children)if(p.exitCode===null)p.kill()}
// Service output goes to .run/<name>.log so the check results stay readable.
function background(name,args){
 mkdirSync('.run',{recursive:true})
 const out=openSync(join('.run',name+'.log'),'w')
 const p=spawn(process.execPath,args,{env,stdio:['ignore',out,out],windowsHide:true})
 children.push(p)
 p.on('exit',code=>{if(!p.killed){console.error('Service stopped: '+name+' (see .run/'+name+'.log)',code);process.exitCode=1;stop()}})
}
function free(port){
 return new Promise((yes,no)=>{
  const server=net.createServer()
  server.once('error',()=>no(Error('Port '+port+' is busy. Close the old demo or node first.')))
  server.listen(port,'127.0.0.1',()=>server.close(yes))
 })
}
async function wait(url,opts){
 for(let i=0;i<90;i++){
  if(process.exitCode)throw Error('Unexpected service exit')
  try{const r=await fetch(url,{...opts,signal:AbortSignal.timeout(3000)});if(r.ok)return}catch{}
  await new Promise(ok=>setTimeout(ok,600))
 }
 throw Error('Timeout: '+url)
}
async function main(){
 await free(8545);await free(+PORT)
 env.KUBO_BIN=kuboBinary()
 if(!env.KUBO_BIN)throw Error('Kubo binary missing. Set KUBO_BIN.')
 if(!existsSync(join(env.IPFS_PATH,'config')))run(env.KUBO_BIN,['init','--empty-repo'])
 run(process.execPath,[hh,'test'])
 background('hardhat',[hh,'node','--hostname','127.0.0.1'])
 await wait(env.RPC_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',method:'eth_chainId',params:[],id:1})})
 run(process.execPath,[hh,'run','scripts/deploy.js','--network','localhost'])
 run(process.execPath,[next,'build'])
 background('next',[next,'start','-H',lan?'0.0.0.0':'127.0.0.1','-p',PORT])
 await wait('http://127.0.0.1:'+PORT+'/')
 run(process.execPath,['scripts/smoke.cjs'])
 if(process.argv.includes('--verify')){
  // mode-check serves the Demo Mode build next to the real app
  if(!existsSync('demo-ui/index.html'))run(process.execPath,['scripts/build-demo.mjs'])
  // live-failures takes the IPFS repository offline and ui-admin rewinds the chain, so those run alone; the rest can overlap.
  run(process.execPath,['scripts/live-failures.cjs'])
  await together(['live-browser.mjs','ui-e2e.mjs','ui-lifecycle.mjs','mode-check.mjs','a11y-check.mjs'])
  run(process.execPath,['scripts/security-check.mjs'])
  run(process.execPath,['scripts/ui-admin.mjs'])
  // Real MetaMask only when the unpacked extension is present (see README); skipped, not faked, otherwise.
  if(existsSync(join(process.env.METAMASK_EXT_DIR||'.metamask/ext','manifest.json')))run(process.execPath,['scripts/metamask-e2e.mjs'])
  else console.log('SKIP metamask-e2e: extension not found (.metamask/ext)')
  stop()
  return
 }
 if(process.argv.includes('--wallet')&&process.platform==='win32'){
  const edge=['ProgramFiles(x86)','ProgramFiles','LOCALAPPDATA'].map(k=>join(process.env[k]||'','Microsoft/Edge/Application/msedge.exe')).find(f=>existsSync(f))
  if(edge)spawn(edge,['http://127.0.0.1:'+PORT+'/wallet.html'],{stdio:'ignore',detached:true}).unref()
 }
 console.log('AgriChain ready: http://127.0.0.1:'+PORT+'/   Ctrl+C to stop')
}
process.on('SIGINT',()=>{stop();process.exit()})
process.on('SIGTERM',()=>{stop();process.exit()})
main().catch(e=>{console.error(e);stop();process.exitCode=1})

