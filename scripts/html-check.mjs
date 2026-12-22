import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const source=readFileSync(new URL('../AgriChain.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0]
const store=new Map()
const storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
async function page(hash){
 const nodes=new Map()
 const root={innerHTML:'',querySelector(selector){
  if(!this.innerHTML.includes('id="'+selector.slice(1)+'"')&&selector!=='.btn'&&!nodes.get('#pages')?.innerHTML?.includes('id="'+selector.slice(1)+'"'))return null
  if(!nodes.has(selector))nodes.set(selector,{scrollIntoView(){}})
  return nodes.get(selector)
 }}
 await runInNewContext(source,{location:{hash,href:'file:///AgriChain.html'+hash},window:{},localStorage:storage,sessionStorage:storage,URL,URLSearchParams,atob,TextEncoder,crypto,Response,AbortSignal,scrollTo(){},setInterval(){},document:{getElementById:()=>root}})
 await new Promise(r=>setTimeout(r,50))
 assert.ok(!root.textContent,root.textContent)
 assert.ok(!nodes.get('#msg')?.textContent,nodes.get('#msg')?.textContent)
 return root.innerHTML+Array.from(nodes.values()).map(x=>x.innerHTML||'').join('')
}
const home=await page('')
assert.match(home,/Hành trình cà phê/)
assert.match(home,/DL-2608/)
assert.match(home,/Phân bố trạng thái/)
assert.match(await page('#/producer#new'),/name="farm"/)
assert.match(await page('#/inspector?id=DL-2605'),/data-action="approveQuality"/)
assert.match(await page('#/carrier?id=DL-2604'),/data-action="measure"/)
assert.match(await page('#/retailer?id=DL-2602'),/data-action="sell"/)
assert.match(await page('#/verify/DL-2608'),/ĐÃ THU HỒI/)
assert.match(await page('#/verify/DL-2603'),/CẢNH BÁO/)
assert.match(await page('#/verify/DL-2602'),/data:image\/svg\+xml/)
assert.match(await page('#/verify/MISSING'),/Không tìm thấy/)
assert.match(await page('#/'),/DL-2608/)
console.log('PASS offline HTML rendering in Node VM with DOM stubs: dashboard, registration, inspection, transport, retail, recalled, compromised, QR, unknown, reload')
