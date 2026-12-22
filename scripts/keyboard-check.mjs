// Keyboard-only navigation checks on the Demo Mode build (same React components as Web3 Mode).
// Uses real key presses: Tab / Shift+Tab / Enter / Space / Escape. Native confirm() dialogs are the only dialogs in the app;
// Playwright's dialog.dismiss() is what Escape/Cancel does to them in the browser.
import {chromium} from 'playwright'
import {browserOptions} from './platform.cjs'
import {spawn} from 'node:child_process'
import {mkdtempSync,writeFileSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const port=32777,base='http://127.0.0.1:'+port,out=[]
const pass=(n,d='')=>{out.push({name:n,detail:d});console.log('PASS',n,d)}
const server=spawn(process.execPath,[fileURLToPath(new URL('../demo.cjs',import.meta.url))],{cwd:mkdtempSync(join(tmpdir(),'agri-kbd-')),env:{...process.env,HOST:'127.0.0.1',PORT:String(port)}})
// Listen before launching the browser: the server may print its only line while the browser is still starting.
const listening=Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('demo server did not start; is port '+port+' in use?')})])
const browser=await chromium.launch(browserOptions())
const describe=p=>p.evaluate(()=>{const e=document.activeElement;if(!e||e===document.body)return null;const s=getComputedStyle(e);return {tag:e.tagName,id:e.id,text:(e.innerText||e.getAttribute('aria-label')||e.getAttribute('name')||'').trim().slice(0,30),outline:s.outlineStyle,width:parseFloat(s.outlineWidth),href:e.getAttribute('href')}})
try{
 await listening
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(base+'/');await page.waitForSelector('#list .row')
 // 1. Tab order through the header: brand, then nav links in visual order
 const seen=[]
 for(let i=0;i<9;i++){await page.keyboard.press('Tab');seen.push(await describe(page))}
 assert.deepEqual(seen.slice(0,8).map(x=>x.href),['/',null,'/','/verify','/producer','/inspector','/carrier','/retailer'],JSON.stringify(seen))
 pass('Tab order: brand, motion switch, then Tổng quan → Tra cứu → Nông trại → Kiểm định → Vận chuyển → Cửa hàng')
 // 2. every focused element shows a visible focus indicator
 for(const x of seen)assert.ok(x&&x.outline!=='none'&&x.width>=2,'no focus ring on '+JSON.stringify(x))
 pass('focus is visible (outline ≥ 2px) on every one of the first 9 stops')
 // 2b. the motion switch stops every animation, is remembered, and turns it on again
 assert.equal(seen[1].id,'motion')
 const moving=()=>page.evaluate(()=>[document.documentElement.dataset.motion,document.getAnimations().filter(a=>a.playState==='running').length])
 assert.equal((await moving())[0],'on');await page.locator('#motion').focus();await page.keyboard.press('Enter');await page.waitForTimeout(1200)
 assert.deepEqual(await moving(),['off',0]);await page.reload();await page.waitForSelector('#list .row');await page.waitForTimeout(1200);assert.deepEqual(await moving(),['off',0])
 await page.locator('#motion').focus();await page.keyboard.press('Enter');assert.equal((await moving())[0],'on')
 pass('the motion switch works from the keyboard, stops every animation and is remembered')
 for(let i=0;i<7;i++)await page.keyboard.press('Tab')
 // 3. Shift+Tab goes back
 await page.keyboard.press('Shift+Tab');const back=await describe(page);assert.deepEqual(back,seen[7])
 pass('Shift+Tab moves focus backwards')
 // 4. keyboard-only lookup form
 await page.goto(base+'/verify');await page.waitForSelector('input[name=id]')
 await page.locator('input[name=id]').focus();await page.keyboard.type('DL-2602');await page.keyboard.press('Enter')
 await page.waitForURL('**/verify/DL-2602');await page.waitForSelector('.facts')
 pass('lookup form submits with Enter and opens /verify/DL-2602')
 // 5. confirm dialog: Escape (cancel) leaves data untouched, accepting applies it
 const rows=await (await fetch(base+'/api/batches')).json()
 const pending=rows.find(b=>b.state===1);assert.ok(pending,'need a pending demo batch')
 const open=async()=>{await page.goto(base+'/inspector?id='+pending.id);await page.waitForSelector('[data-action=approveQuality] button')}
 await open()
 await page.locator('[data-action=approveQuality] button').focus()
 let message=''
 page.once('dialog',d=>{message=d.message();d.dismiss()})
 await page.keyboard.press('Enter');await page.waitForTimeout(500)
 assert.match(message,/Duyệt chất lượng/)
 assert.equal((await (await fetch(base+'/api/batches')).json()).find(b=>b.id===pending.id).state,1)
 assert.ok(await page.locator('[data-action=approveQuality] button').isEnabled())
 pass('confirm dialog opened from the keyboard; dismissing it (Escape/Cancel) changed nothing',message)
 await page.locator('[data-action=approveQuality] button').focus()
 page.once('dialog',d=>d.accept());await page.keyboard.press('Space')
 await page.waitForFunction(()=>!document.querySelector('[data-action=approveQuality]'),null,{timeout:15000})
 assert.equal((await (await fetch(base+'/api/batches')).json()).find(b=>b.id===pending.id).state,2)
 pass('accepting the dialog with the keyboard applied the action (state 1 → 2)')
 // 6. details/summary toggles with Enter
 await page.goto(base+'/producer');await page.waitForSelector('#new summary')
 await page.locator('#new summary').focus();await page.keyboard.press('Enter')
 assert.equal(await page.evaluate(()=>document.querySelector('#new').open),true)
 pass('"Đăng ký lô mới" section opens with Enter on its summary')
 // 7. skip nothing: no positive tabindex anywhere
 const positive=await page.evaluate(()=>[...document.querySelectorAll('[tabindex]')].filter(e=>Number(e.getAttribute('tabindex'))>0).length)
 assert.equal(positive,0);pass('no element uses a positive tabindex')
 assert.deepEqual(errors,[]);pass('no page errors during keyboard session')
 mkdirSync('evidence',{recursive:true});writeFileSync('evidence/keyboard-check.json',JSON.stringify({when:new Date().toISOString(),results:out},null,2))
 console.log('PASS keyboard-check: '+out.length+' checks')
}finally{await browser.close();server.kill()}
