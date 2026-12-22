import {chromium} from 'playwright'
import {browserOptions} from './platform.cjs'
import {spawn} from 'node:child_process'
import {mkdtempSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'agri-browser-'))
const server=spawn(process.execPath,[fileURLToPath(new URL('../demo.cjs',import.meta.url))],{cwd:dir,env:{...process.env,HOST:'127.0.0.1',PORT:'31224'}})
const base='http://127.0.0.1:31224'
let browser
try{
 await once(server.stdout,'data')
 browser=await chromium.launch(browserOptions())
 mkdirSync('evidence',{recursive:true})
 const errors=[]
 for(const width of [390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  for(const [name,path,selector] of [['dashboard','/','#list .row'],['passport','/verify/DL-2602','#qr svg'],['alert','/verify/DL-2603','.notice.red'],['register','/producer#new','input[name=farm]']]){
   await page.goto(base+path)
   await page.waitForSelector(selector)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+width)
   await page.screenshot({path:'evidence/'+name+'-'+width+'.png',fullPage:true})
  }
  await page.close()
 }
 const p=await browser.newPage()
 p.on('dialog',d=>d.accept())
 const go=async path=>{await p.goto(base+path);await p.waitForSelector('h1')}
 const act=async kind=>{await Promise.all([p.waitForEvent('framenavigated',f=>f===p.mainFrame()),p.locator('[data-action="'+kind+'"] button').click()]);await p.waitForSelector('h1')}
 await go('/producer#new')
 for(const [k,v] of Object.entries({farm:'Farm QA',id:'QA-999',area:'Ea Kar',weight:'50',variety:'Robusta',lat:'12',lng:'108',date:'2025-01-01'}))await p.fill('[name='+k+']',v)
 await p.setInputFiles('[name=doc]','public/DEMO.pdf')
 await act('register')
 await go('/');await p.fill('#search','QA-999')
 assert.equal(await p.locator('.row').count(),1)
 assert.ok((await p.locator('.row').innerText()).includes('Chờ duyệt'))
 await go('/inspector?id=QA-999');await act('approveQuality')
 for(const [a,b] of [['producer','carrier'],['carrier','retailer']]){
  await go('/'+a+'?id=QA-999')
  await p.selectOption('[name=partner]',{index:1})
  await p.fill('[name=code]','demo-'+a);await act('initiateHandover')
  await go('/'+b+'?id=QA-999');await p.fill('[name=code]','demo-'+a);await act('confirmHandover')
  await act('measure')
 }
 await act('sell')
 await go('/producer?id=QA-999');await p.locator('aside summary').click();await p.fill('[name=note]','QA');await act('recallBatch')
 await go('/verify/QA-999');await p.waitForSelector('.notice.red')
 await go('/');await p.fill('#search','QA-999');assert.equal(await p.locator('.row').count(),1)
 assert.ok((await p.locator('.row').innerText()).includes('Đã thu hồi'))
 assert.deepEqual(errors,[])
 console.log('PASS desktop, tablet, mobile and demo UI workflow')
}finally{await browser?.close();server.kill()}
