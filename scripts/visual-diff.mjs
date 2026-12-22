// Screenshot regression for the stylesheet migration.
//   node scripts/visual-diff.mjs save <dir>      store screenshots of key pages at 390/768/1440 px
//   node scripts/visual-diff.mjs compare <dir>   re-shoot and report the share of differing pixels per page
import {chromium} from 'playwright'
import {browserOptions} from './platform.cjs'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
const [mode,dir]=process.argv.slice(2)
if(!['save','compare'].includes(mode)||!dir){console.error('usage: visual-diff.mjs save|compare <dir>');process.exit(2)}
const base='http://127.0.0.1:'+(process.env.AGRI_PORT||3000)
const widths=[390,768,1440]
const browser=await chromium.launch(browserOptions())
mkdirSync(dir,{recursive:true})
const list=await (await fetch(base+'/api/batches')).json().catch(()=>[])
const sample=process.env.VISUAL_ID||list.find?.(b=>b.state===2&&b.match)?.id||list[0]?.id
const pages=['/','/producer','/inspector','/admin','/explorer','/verify']
if(sample)pages.push('/verify/'+sample)
let worst=0
for(const width of widths){
 const ctx=await browser.newContext({viewport:{width,height:900},colorScheme:'light'})
 const page=await ctx.newPage()
 for(const path of pages){
  await page.goto(base+path);await page.waitForSelector('main',{timeout:30000});await page.waitForFunction(()=>!document.body.innerText.includes('Đang tải'),null,{timeout:60000});await page.waitForTimeout(400)
  const file=join(dir,(path.replace(/[^A-Za-z0-9]+/g,'_')||'home')+'-'+width+'.png')
  const shot=await page.screenshot({fullPage:true})
  if(mode==='save'){writeFileSync(file,shot);continue}
  if(!existsSync(file)){console.log('MISSING baseline',file);continue}
  const a='data:image/png;base64,'+readFileSync(file).toString('base64'),b='data:image/png;base64,'+shot.toString('base64')
  const r=await page.evaluate(async([a,b])=>{
   const load=s=>new Promise(ok=>{const i=new Image();i.onload=()=>ok(i);i.src=s})
   const [x,y]=await Promise.all([load(a),load(b)])
   const w=Math.max(x.width,y.width),h=Math.max(x.height,y.height)
   const draw=i=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#f0f';g.fillRect(0,0,w,h);g.drawImage(i,0,0);return g.getImageData(0,0,w,h).data}
   const p=draw(x),q=draw(y);let diff=0
   for(let i=0;i<p.length;i+=4)if(Math.abs(p[i]-q[i])+Math.abs(p[i+1]-q[i+1])+Math.abs(p[i+2]-q[i+2])>24)diff++
   return {diff,total:w*h,sizeA:[x.width,x.height],sizeB:[y.width,y.height]}
  },[a,b])
  const pct=100*r.diff/r.total;worst=Math.max(worst,pct)
  console.log((pct<0.5?'OK  ':'DIFF'),width,path,pct.toFixed(2)+'%','size',r.sizeA.join('x'),'->',r.sizeB.join('x'))
 }
 await ctx.close()
}
await browser.close()
if(mode==='compare')console.log('worst page difference',worst.toFixed(2)+'%')
