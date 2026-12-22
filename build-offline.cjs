const fs=require('fs'),read=f=>fs.readFileSync(f,'utf8')
const server=read('demo.cjs')
const body=read('lib/profile.cjs').split('module.exports')[0]+'\nconst sample="data:application/pdf;base64,'+fs.readFileSync('public/DEMO.pdf').toString('base64')+'";\n'+server.slice(server.indexOf('const roles='),server.indexOf('http.createServer')).replace('fs.writeFileSync(file,JSON.stringify(rows))','save()')
const modules=fs.readdirSync('vendor/QRCode').filter(x=>x.endsWith('.js')).map(x=>JSON.stringify(x.slice(0,-3))+':function(module,exports,require){'+read('vendor/QRCode/'+x)+'\n}').join(',')
const ui=read('public/ui.js').replace("href=\"$" + "{'/producer#new'}", 'href="/producer#new"').replace('href=\u0022\u0024{role===','href=\u0022#\u0024{role===').replaceAll('location.','loc.').replaceAll('loc.href=', 'location.href=base+"#"+').replaceAll('href="/','href="#/').replace('href="${url}"','href="${url}"').replace("(web?.origin||loc.origin)+'/verify/'","base+'#/verify/'").replace('/qr?url=\'+encodeURIComponent(url)',"data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qr(url))").replace("window.agri","undefined")
const start=`
const base=location.href.split('#')[0],path=location.hash.slice(1)||'/',loc=new URL(path,'https://local.invalid')
window.onhashchange=()=>location.reload()
const modules={${modules}},cache={}
function req(n){n=n.replace('./','');if(!cache[n]){let m=cache[n]={exports:{}};modules[n](m,m.exports,req)}return cache[n].exports}
const QR=req('index'),alg='SHA-256'
let rows=JSON.parse(localStorage.getItem('agriOfflineV2')||'[]')
function save(){localStorage.setItem('agriOfflineV2',JSON.stringify(rows))}
const hashes=new Map()
async function prime(x){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x));hashes.set(x,Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join(''))}
function hash(x){if(!hashes.has(x))hashes.set(x,crypto.randomUUID());return hashes.get(x)}
`
const mid=`
for(const b of rows){const x=JSON.stringify(b.meta);await prime(x);if(!b.digest||b.digest.includes('-'))b.digest=hash(x)}
save()
async function fetch(url,opt){
 try{
 if(opt?.body){
 const d=JSON.parse(opt.body)
 if(d.code)await prime(d.code)
 if(d.meta)await prime(JSON.stringify(d.meta))
 if(d.action==='digest')return Response.json(hash(JSON.stringify(d.meta)))
 change(d);save();return Response.json({})
 }
 return Response.json(rows.map(b=>({...b,match:b.digest===hash(JSON.stringify(b.meta))})))
 }catch(e){return Response.json({error:e.message},{status:400})}
}
;`
fs.writeFileSync('AgriChain.html','<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AgriChain · Đắk Lắk</title><style>'+read('public/style.css')+'</style><body><div id="root">Đang tải…</div><script>(async()=>{'+start+body+mid+ui+'})().catch(e=>document.getElementById("root").textContent=e.message)</script></body></html>')
new Function('return (async()=>{'+start+body+mid+ui+'})()')

