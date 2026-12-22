const path=require('node:path'),http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto'),QR=require('./vendor/QRCode')
const alg=crypto.getHashes().includes('keccak-256')?'keccak-256':'sha256'
const hash=x=>'0x'+crypto.createHash(alg).update(x).digest('hex')
const {validate}=require('./lib/profile.cjs')
const sample='data:application/pdf;base64,'+fs.readFileSync(__dirname+'/public/DEMO.pdf').toString('base64')
const file='batches-v2.json'
let rows=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):[]
const roles=['inspector','producer','carrier','retailer']
function check(ok){if(!ok)throw Error('Sai mã, sai quyền hoặc trạng thái lô đã thay đổi.')}
function change({role,action,id,meta,code,note='',values,partner},time=Date.now()){
 check(roles.includes(role)&&typeof id==='string'&&/^[A-Z0-9-]{1,32}$/.test(id))
 let b=rows.find(x=>x.id===id)
 if(action==='register'){
  check(!b&&role==='producer'&&meta?.id===id&&meta.area&&meta.variety&&Number(meta.weight)>0)
  validate(meta)
  b={id,meta,digest:hash(JSON.stringify(meta)),owner:role,state:1,history:[],alg}
  rows.unshift(b)
 }else{
  check(b&&typeof note==='string'&&note.length<=200)
  const own=b.owner===role&&b.state===2
  if(!['recallBatch','rejectQuality','cancelHandover'].includes(action))check(hash(JSON.stringify(b.meta))===b.digest)
  switch(action){
   case 'approveQuality':case 'rejectQuality':
    check(role==='inspector'&&b.state===1)
    if(action==='approveQuality'){check(hash(JSON.stringify(b.meta))===b.digest);b.state=2}
    else{check(note.trim());b.state=3}break
   case 'initiateHandover':
    check(own&&!b.to&&role!=='retailer'&&typeof code==='string'&&code.length>=6)
    check(role==='producer'||b.measured)
    const digest=hash(code);check(!rows.some(row=>row.used?.includes(digest)))
    ;(b.used??=[]).push(digest)
    b.partner=typeof partner==='string'?partner.slice(0,80):''
    b.to=role==='producer'?'carrier':'retailer';b.secret=hash(code);break
   case 'confirmHandover':
    check(b.state===2&&b.to===role&&typeof code==='string'&&hash(code)===b.secret)
    b.measured=false;b.owner=role;b.holder=b.partner;b.to=null;delete b.secret;break
   case 'cancelHandover':check(own&&b.to);b.to=null;delete b.secret;break
   case 'measure':{
    check(own&&role!=='producer'&&Array.isArray(values)&&values.length===3&&values.every(Number.isFinite))
    const [t,h,m]=values;check(h>=0&&m>=0&&h<=100&&m<=100&&Math.abs(t)<=100&&values.every(x=>Math.abs(x*10-Math.round(x*10))<1e-7));b.measured=true
    if(t<15||t>25||h>65||m>12.5){b.state=4;b.to=null;delete b.secret}break}
   case 'sell':check(own&&role==='retailer'&&b.measured&&!b.to);b.state=5;break
   case 'recallBatch':check(['producer','inspector'].includes(role)&&b.state!==6&&note.trim());b.state=6;b.to=null;delete b.secret;break
   default:check(false)
  }
 }
 b.history.unshift({role,action,note:action==='initiateHandover'?b.partner:note,values:action==='measure'?values:undefined,time,org:role==='producer'?b.meta.farm:role==='inspector'?'Lab DEMO':b.holder})
}
if(!rows.length){
 for(let i=1;i<=8;i++){
  let id='DL-260'+i, time=Date.now()-(9-i)*86400000
  function step(role,action,extra={}){change({id,role,action,code:crypto.randomUUID(),...extra},time+=1800000)}
  step('producer','register',{meta:{id,area:['','Cư M’gar','Buôn Ma Thuột','Krông Năng','Ea H’leo','Buôn Đôn','Ea Kar','Krông Pắc','Cư Kuin'][i],variety:i%2?'Robusta Honey':'Robusta Natural',weight:120*i,date:'2026-10-12',lat:'12.68',lng:'108.05',sample:true,kind:'COA',farm:i%2?'HTX Đồi Xanh':'Nông trại Ea Kao',doc:sample,mime:'application/pdf'}})
  if(i===5)continue
  if(i===6){step('inspector','rejectQuality',{note:'Chưa đạt chỉ tiêu mẫu'});continue}
  step('inspector','approveQuality')
  if(i===7)continue
  if(i===8){step('producer','recallBatch',{note:'Kiểm tra lại bao bì'});continue}
  for(const [from,to] of [['producer','carrier'],['carrier','retailer']]){
   const code=crypto.randomUUID()
   step(from,'initiateHandover',{code,partner:to==='carrier'?(i%2?'Xe Cao Nguyên':'Xe Ban Mê'):(i%2?'Quầy An':'Quầy Mộc')});step(to,'confirmHandover',{code})
   step(to,'measure',{values:[21,i===3?73:58,11.2]})
   if(i>=3)break
  }
  if(i===1)step('retailer','sell')
 }
 fs.writeFileSync(file,JSON.stringify(rows))
}
function qr(url){
 const q=new QR(-1,0);q.addData(url);q.make()
 const n=q.getModuleCount()
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 '+(n+8)+' '+(n+8)+'" shape-rendering="crispEdges"><rect x="-4" y="-4" width="100%" height="100%" fill="white"/>'
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.isDark(i,j))svg+='<rect x="'+j+'" y="'+i+'" width="1" height="1"/>'
 return svg+'</svg>'
}
const counts=new Map()
function limit(ip){const minute=Math.floor(Date.now()/60000);if(counts.get(ip)?.minute!==minute)counts.set(ip,{minute,n:0});return ++counts.get(ip).n<=120}
http.createServer(async(req,res)=>{
 const send=(data,type='application/json')=>{res.setHeader('Content-Type',type+'; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(data)}
 try{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'")
 const u=new URL(req.url,'http://localhost')
 if(req.method==='POST'){
  if(!limit(req.socket.remoteAddress)){res.statusCode=429;return send(JSON.stringify({error:'Thử lại sau một phút.'}))}
  check(u.pathname==='/api/batches'&&req.headers['content-type']==='application/json'&&(!req.headers.origin||new URL(req.headers.origin).host===req.headers.host))
  let raw='';req.setEncoding('utf8');for await(const chunk of req){raw+=chunk;check(raw.length<4500000)}
  const data=JSON.parse(raw)
  if(data.action==='digest')return send(JSON.stringify(hash(JSON.stringify(data.meta))))
  const before=rows.slice()
  const index=rows.findIndex(b=>b.id===data.id)
  if(index!==-1)before[index]=structuredClone(rows[index])
  try{change(data);fs.writeFileSync(file+'.tmp',JSON.stringify(rows));fs.renameSync(file+'.tmp',file)}
  catch(err){rows=before;throw err}
  return send('{}')
 }
 if(u.pathname==='/api/batches')return send(JSON.stringify(rows.map(({secret,used,...b})=>({...b,match:hash(JSON.stringify(b.meta))===b.digest}))))
 if(u.pathname==='/DEMO.pdf')return send(fs.readFileSync(__dirname+'/public/DEMO.pdf'),'application/pdf')
 if(u.pathname==='/qr')return send(qr(u.searchParams.get('url')||''),'image/svg+xml')
 const ui=path.join(__dirname,'demo-ui')
 if(!fs.existsSync(path.join(ui,'index.html'))){res.statusCode=503;return send('Chưa có giao diện demo. Chạy: node scripts/build-demo.mjs','text/plain')}
 const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.json':'application/json','.txt':'text/plain','.woff2':'font/woff2'}
 const asset=path.join(ui,path.normalize(decodeURIComponent(u.pathname)).replace(/^([\\/]*\.\.)+/,''))
 const inside=asset.startsWith(ui+path.sep)&&fs.existsSync(asset)&&fs.statSync(asset).isFile()
 // every other path is a client-side route (/producer, /verify/ID …): serve the single page
 const target=inside?asset:path.join(ui,'index.html')
 res.setHeader('Cache-Control',target.includes('_next')?'public, max-age=31536000, immutable':'no-store')
 res.setHeader('Content-Type',(types[path.extname(target)]||'application/octet-stream')+(/\.(js|css|html|txt|json)$/.test(target)?'; charset=utf-8':''))
 return res.end(fs.readFileSync(target))
 }catch(e){res.statusCode=400;send(JSON.stringify({error:e.message}))}
}).listen(process.env.PORT||3000,process.env.HOST||'127.0.0.1',()=>console.log('AgriChain demo http://localhost:'+(process.env.PORT||3000)))
