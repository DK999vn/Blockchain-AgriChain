const {spawn,spawnSync}=require('node:child_process')
const {existsSync,readdirSync}=require('node:fs')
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
const hh=require.resolve('hardhat/internal/cli/cli.js')
const next=require.resolve('next/dist/bin/next')
function locate(dir){
 for(const item of readdirSync(dir,{withFileTypes:true})){
  const path=join(dir,item.name)
  if(item.isFile()&&item.name===(process.platform==='win32'?'ipfs.exe':'ipfs'))return path
  if(item.isDirectory()&&item.name!=='node_modules'){const found=locate(path);if(found)return found}
 }
}
function run(bin,args){
 console.log('>',bin,...args)
 const result=spawnSync(bin,args,{stdio:'inherit',windowsHide:true,env})
 if(result.error)throw result.error
 if(result.status!==0)throw Error('Failed: '+args.join(' '))
}
function stop(){for(const p of children)if(p.exitCode===null)p.kill()}
function background(args){
 const p=spawn(process.execPath,args,{env,stdio:'inherit',windowsHide:true})
 children.push(p)
 p.on('exit',code=>{if(!p.killed){console.error('Service stopped',code);process.exitCode=1;stop()}})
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
 env.KUBO_BIN=env.KUBO_BIN||locate(resolve('node_modules/kubo'))
 if(!env.KUBO_BIN)throw Error('Kubo binary missing. Set KUBO_BIN.')
 if(!existsSync(join(env.IPFS_PATH,'config')))run(env.KUBO_BIN,['init','--empty-repo'])
 run(process.execPath,[hh,'test'])
 background([hh,'node','--hostname','127.0.0.1'])
 await wait(env.RPC_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',method:'eth_chainId',params:[],id:1})})
 run(process.execPath,[hh,'run','scripts/deploy.js','--network','localhost'])
 run(process.execPath,[next,'build'])
 background([next,'start','-H',lan?'0.0.0.0':'127.0.0.1','-p',PORT])
 await wait('http://127.0.0.1:'+PORT+'/')
 run(process.execPath,['scripts/smoke.cjs'])
 if(process.argv.includes('--verify')){
  run(process.execPath,['scripts/live-browser.mjs'])
  for(const name of ['live-failures.cjs','ui-e2e.mjs','ui-lifecycle.mjs','mode-check.mjs','security-check.mjs','a11y-check.mjs'])run(process.execPath,['scripts/'+name])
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

