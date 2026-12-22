// Everything that differs between Windows, Linux and macOS lives here, so the other scripts stay the same on all of them.
const {spawnSync}=require('node:child_process')
const {existsSync,readdirSync}=require('node:fs')
const {join,resolve}=require('node:path')
const windows=process.platform==='win32'

// Finds the Kubo binary downloaded by the `kubo` package (KUBO_BIN wins when set).
function kuboBinary(root=resolve(__dirname,'../node_modules/kubo')){
 if(process.env.KUBO_BIN)return process.env.KUBO_BIN
 const name=windows?'ipfs.exe':'ipfs'
 const walk=dir=>{
  for(const item of existsSync(dir)?readdirSync(dir,{withFileTypes:true}):[]){
   const path=join(dir,item.name)
   if(item.isFile()&&item.name===name)return path
   if(item.isDirectory()&&item.name!=='node_modules'){const found=walk(path);if(found)return found}
  }
 }
 return walk(root)
}
// True only when `pid` is alive AND is one of our own program types, so a reused PID is never touched.
function ours(pid){
 if(!pid)return false
 const q=windows?spawnSync('tasklist',['/FI','PID eq '+pid,'/FO','CSV','/NH'],{encoding:'utf8'}):spawnSync('ps',['-p',String(pid),'-o','args='],{encoding:'utf8'})
 return windows?/node\.exe|cloudflared\.exe/i.test(q.stdout||''):/\bnode\b|next-server|cloudflared/.test(q.stdout||'')
}
// Stops a process and its children. start-all.cjs starts services detached, so on Unix the PID is also the group id.
function stopTree(pid){
 if(windows)return spawnSync('taskkill',['/PID',String(pid),'/T','/F'],{stdio:'ignore'}).status===0
 try{process.kill(-pid,'SIGTERM');return true}catch{}
 try{process.kill(pid,'SIGTERM');return true}catch{return false}
}
// Options for chromium.launch: AGRI_CHROMIUM is a path to a Chromium binary, AGRI_BROWSER names an installed browser
// (msedge, chrome); with neither, Playwright's own Chromium is used.
const browserOptions=()=>process.env.AGRI_CHROMIUM?{executablePath:process.env.AGRI_CHROMIUM,headless:true}:process.env.AGRI_BROWSER?{channel:process.env.AGRI_BROWSER,headless:true}:{headless:true}
module.exports={windows,kuboBinary,ours,stopTree,browserOptions}
