// Runs every automated check and keeps its output in evidence/<name>.log, with a summary in evidence/run.json.
// Steps in one row are independent and run side by side. MetaMask is included when `npm run metamask:get` was run before.
const fs=require('node:fs')
const {spawn}=require('node:child_process')
const node=process.execPath,hh=require.resolve('hardhat/internal/cli/cli.js'),dir='evidence'
fs.mkdirSync(dir,{recursive:true})
const npm=(...args)=>process.platform==='win32'?['cmd.exe',['/c','npm',...args]]:['npm',args]
const lanes=[
 [
  [['typecheck',node,[require.resolve('typescript/bin/tsc'),'--noEmit']],['lint',...npm('run','-s','lint')]],
  [['contract-tests',node,[hh,'test']],['coverage',node,['scripts/coverage.cjs']],['gas',node,[hh,'run','scripts/gas.cjs']]],
  [['qa',...npm('run','-s','qa')],['demo-browser',node,['scripts/browser.mjs']],['keyboard',node,['scripts/keyboard-check.mjs']]],
  [['npm-audit',...npm('audit','--omit=dev')]]
 ],
 [
  [['full-stack',node,['scripts/local.cjs','--verify']]],
  [['public-rehearsal',node,['scripts/rehearse-public.mjs']],['sepolia-rehearsal',node,['scripts/rehearse-sepolia.mjs']]]
 ]
]
const result={started:new Date().toISOString(),node:process.version,platform:process.platform,status:'running',steps:[]}
const save=()=>fs.writeFileSync(dir+'/run.json',JSON.stringify(result,null,2)+'\n')
const plain=text=>text.replace(/\x1b\[[0-9;]*m/g,'').split(process.cwd()).join('.').split(require('node:path').dirname(process.cwd())).join('..').split('\n').filter(l=>!/ExperimentalWarning|trace-warnings/.test(l)).join('\n')
const step=([name,bin,args])=>new Promise(done=>{
 const began=Date.now(),p=spawn(bin,args,{windowsHide:true});let text=''
 p.stdout.on('data',d=>text+=d);p.stderr.on('data',d=>text+=d)
 p.on('error',e=>text+=e.message)
 p.on('close',code=>{
  fs.writeFileSync(`${dir}/${name}.log`,plain(text).trimEnd()+'\n')
  result.steps.push({name,ok:code===0,seconds:Math.round((Date.now()-began)/1000)});save()
  console.log(code===0?'PASS':'FAIL',name,Math.round((Date.now()-began)/1000)+'s');done(code===0)
 })
})
;(async()=>{
 save();let ok=true
 for(const row of lanes)ok=(await Promise.all(row.map(async lane=>{for(const s of lane)if(!await step(s))return false;return true}))).every(Boolean)&&ok
 result.status=ok?'passed':'failed';result.finished=new Date().toISOString();save()
 console.log(ok?'All automated checks passed.':'Some checks failed, see evidence/*.log');if(!ok)process.exitCode=1
})()
