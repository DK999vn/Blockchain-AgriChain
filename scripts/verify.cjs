const fs=require('node:fs')
const {spawnSync}=require('node:child_process')
const dir='evidence'
fs.mkdirSync(dir,{recursive:true})
const result={started:new Date().toISOString(),status:'running',steps:[]}
function persist(){fs.writeFileSync(dir+'/run.json',JSON.stringify(result,null,2))}
function step(name,args){
 console.log('Checking',name)
 const run=spawnSync(process.execPath,args,{stdio:'inherit',windowsHide:true})
 result.steps.push({name,exitCode:run.status,ok:run.status===0})
 persist()
 if(run.status!==0)throw run.error||Error(name+' failed')
}
try{
 persist()
 step('build demo UI',['scripts/build-demo.mjs'])
 for(const name of ['regression','check','wallet-check','integration'])step(name,['scripts/'+name+'.mjs'])
 step('install browser',['node_modules/playwright/cli.js','install','chromium'])
 step('demo responsive and workflow',['scripts/browser.mjs'])
 step('Hardhat, Next, Kubo, gas, explorer, mobile',['scripts/local.cjs','--verify'])
 result.status='automated-checks-passed'
 console.log('Automated checks complete. Physical phone and MetaMask remain separate checks.')
}catch(e){result.status='failed';console.error(e.message);process.exitCode=1}
finally{result.finished=new Date().toISOString();persist()}
