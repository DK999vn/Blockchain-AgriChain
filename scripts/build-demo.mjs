// Builds the Demo Mode UI: the same React app, compiled as a static export with NEXT_PUBLIC_AGRI_MODE=demo.
// The export has no API routes and no web3 code; demo.cjs serves it and provides /api/batches.
// Output: ./demo-ui (git-ignored). Works on a temp copy so the real .next build is untouched.
import {cpSync,rmSync,symlinkSync,mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {join,resolve} from 'node:path'
const src=resolve(import.meta.dirname,'..'),dir=resolve(src,'..','demo-build-tmp')
const skip=new Set(['node_modules','.next','.run','.agri-ipfs','.metamask','.pyenv','.runtime','evidence','coverage','cache','artifacts','.git','demo-ui','out','test','contracts'])
rmSync(dir,{recursive:true,force:true});mkdirSync(dir,{recursive:true})
cpSync(src,dir,{recursive:true,filter:p=>!skip.has(p.slice(src.length+1).split(/[\\/]/)[0])})
symlinkSync(join(src,'node_modules'),join(dir,'node_modules'),'junction')
rmSync(join(dir,'app/api'),{recursive:true,force:true});rmSync(join(dir,'app/wallet-config.json'),{recursive:true,force:true})
const page=join(dir,'app/[[...path]]/page.tsx')
writeFileSync(page,readFileSync(page,'utf8')+"\nexport const dynamicParams=false\nexport function generateStaticParams(){return [{path:[]}]}\n")
writeFileSync(join(dir,'next.config.js'),"module.exports={output:'export',poweredByHeader:false,images:{unoptimized:true}}\n")
// the stand-in module is never loaded in demo mode (dead branch), but keep the import resolvable
if(!existsSync(join(dir,'deployment.json')))writeFileSync(join(dir,'deployment.json'),'{"chain":0,"address":""}')
const r=spawnSync(process.execPath,[join(src,'node_modules/next/dist/bin/next'),'build'],{cwd:dir,stdio:'inherit',env:{...process.env,NEXT_PUBLIC_AGRI_MODE:'demo',NEXT_TELEMETRY_DISABLED:'1'}})
if(r.status!==0)process.exit(r.status||1)
rmSync(join(src,'demo-ui'),{recursive:true,force:true})
cpSync(join(dir,'out'),join(src,'demo-ui'),{recursive:true})
rmSync(dir,{recursive:true,force:true})
console.log('demo UI built: demo-ui/')
