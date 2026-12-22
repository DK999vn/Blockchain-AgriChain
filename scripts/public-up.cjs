// Opens the running local stack to the Internet through a free Cloudflare quick tunnel (no account). Run START-ALL first.
// Starts: the allow-list gateway (3600) and cloudflared. Records their PIDs in .run/pids.json so STOP-ALL stops them.
const {spawn}=require('node:child_process')
const fs=require('node:fs')
const {join,resolve}=require('node:path')
const run=resolve('.run'),pidFile=join(run,'pids.json')
const exe=resolve(process.env.CLOUDFLARED_EXE||'.tools/cloudflared/cloudflared.exe')
if(!fs.existsSync(exe)){console.error('cloudflared missing at '+exe+'. Download cloudflared-windows-amd64.exe from https://github.com/cloudflare/cloudflared/releases/latest and save it there (it is not bundled).');process.exit(1)}
const pids=fs.existsSync(pidFile)?JSON.parse(fs.readFileSync(pidFile,'utf8')):{}
const save=()=>fs.writeFileSync(pidFile,JSON.stringify(pids,null,2))
const alive=pid=>{try{process.kill(pid,0);return true}catch{return false}}
const ok=async u=>{try{return (await fetch(u,{signal:AbortSignal.timeout(3000)})).ok}catch{return false}}
;(async()=>{
 if(!(await ok('http://127.0.0.1:3000/'))){console.error('The web app is not running on 3000. Run START-ALL.cmd first.');process.exit(1)}
 for(const n of ['gateway','tunnel'])if(pids[n]&&alive(pids[n])){try{process.kill(pids[n])}catch{}}
 const g=spawn(process.execPath,[join(__dirname,'public-gateway.cjs')],{detached:true,stdio:['ignore',fs.openSync(join(run,'gateway.log'),'a'),fs.openSync(join(run,'gateway.log'),'a')],windowsHide:true});g.unref()
 pids.gateway=g.pid;save()
 for(let i=0;i<30&&!(await ok('http://127.0.0.1:3600/'));i++)await new Promise(r=>setTimeout(r,300))
 const log=join(run,'tunnel.log');fs.writeFileSync(log,'')
 const out=fs.openSync(log,'a')
 const t=spawn(exe,['tunnel','--no-autoupdate','--url','http://127.0.0.1:3600'],{detached:true,stdio:['ignore',out,out],windowsHide:true});t.unref()
 pids.tunnel=t.pid;save()
 let url=null
 for(let i=0;i<60&&!url;i++){await new Promise(r=>setTimeout(r,1000));const m=fs.readFileSync(log,'utf8').match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);if(m)url=m[0]}
 if(!url){console.error('No tunnel address after 60 s, see '+log);process.exit(1)}
 // The quick-tunnel hostname can take a few seconds to resolve everywhere.
 for(let i=0;i<30&&!(await ok(url+'/'));i++)await new Promise(r=>setTimeout(r,2000))
 fs.writeFileSync(join(run,'public-url.txt'),url+'\n')
 console.log('[PUBLIC] '+url)
 console.log('[PUBLIC] Passport example: '+url+'/verify/<batchId>   |  Wallet RPC (added by the app): '+url+'/rpc')
 console.log('[PUBLIC] The address changes every run and works only while this PC and START-ALL are running.')
})()
