// Accessibility audit with axe-core (WCAG 2.0/2.1 A and AA rules) on the real pages, desktop and phone width.
import {chromium} from 'playwright'
import {browserOptions} from './platform.cjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const url='http://127.0.0.1:'+(process.env.AGRI_PORT||3000)
const axe=readFileSync('node_modules/axe-core/axe.min.js','utf8')
const api=await (await fetch(url+'/api/batches?summary=1')).json()
const rows=api.rows||[]
const sample=rows.find(b=>b.state===2)||rows[0]
assert.ok(sample,'run a lifecycle test first so there is a batch to audit')
const pages=['/','/producer','/inspector','/carrier','/retailer','/admin','/verify','/explorer','/verify/'+sample.id,'/producer?id='+sample.id,'/inspector?id='+sample.id]
const browser=await chromium.launch(browserOptions())
let total=0
try{
 for(const [label,viewport] of [['desktop',{width:1440,height:900}],['phone',{width:390,height:800}]]){
  const page=await browser.newPage({viewport})
  for(const p of pages){
   await page.goto(url+p);await page.waitForTimeout(2500)
   await page.evaluate(axe)
   const r=await page.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))
   for(const v of r.violations){total++;console.log('VIOLATION',label,p,v.id,'('+v.impact+')',v.nodes.length+' nodes',v.help,'\n    e.g.',v.nodes[0].target.join(' '),'|',v.nodes[0].failureSummary?.split('\n')[1]?.trim())}
   if(!r.violations.length)console.log('PASS',label,p,r.passes.length+' rules passed')
  }
  await page.close()
 }
}finally{await browser.close()}
if(total){console.log('FAIL a11y-check:',total,'violation groups');process.exit(1)}
console.log('PASS a11y-check: '+pages.length*2+' page views, 0 WCAG A/AA violations')
