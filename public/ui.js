(()=>{
const root=document.getElementById('root'),web=window.agri
const roles={...(web?{admin:'Quản trị'}:{}),producer:'Nông trại',inspector:'Kiểm định',carrier:'Vận chuyển',retailer:'Cửa hàng'}
const actions={createOrg:'Tạo tổ chức',enableOrg:'Kích hoạt lại',disableOrg:'Tạm khóa tổ chức',assign:'Cấp quyền',revoke:'Thu hồi quyền',register:'Đăng ký lô',approveQuality:'Duyệt chất lượng',rejectQuality:'Từ chối',initiateHandover:'Bắt đầu bàn giao',confirmHandover:'Xác nhận nhận hàng',cancelHandover:'Hủy bàn giao',measure:'Ghi chỉ số',sell:'Xác nhận đã bán',recallBatch:'Thu hồi lô'}
const [,route,slug]=location.pathname.split('/'),verify=route==='verify',role=Object.hasOwn(roles,route)?route:''
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const states=['Không rõ','Chờ duyệt','Đã duyệt','Từ chối','Vi phạm bảo quản','Đã bán','Đã thu hồi']
let rows=[],selected=slug||new URLSearchParams(location.search).get('id'),filter='',query='',busy=false
const $=s=>root.querySelector(s)
const status=b=>b.state===6?'Đã thu hồi':!b.match?'Hồ sơ không khớp':b.state===2?(b.to?'Chờ nhận':b.owner==='carrier'?'Đang vận chuyển':b.owner==='retailer'?'Tại cửa hàng':states[2]):states[b.state]
const danger=b=>!b.match||[3,4,6].includes(b.state)
const badge=b=>`<span class="tag ${danger(b)?'red':b.state===1||b.to?'amber':''}">● &nbsp;${status(b)}</span>`
const nav=`<header><a class="brand" href="/"><svg width="34" height="36" viewBox="0 0 36 36"><path fill="#d0eb84" d="M2 4Q24 2 17 28Q0 24 2 4M34 1Q17 4 20 25Q35 21 34 1"/><path stroke="#153e34" fill="none" stroke-width="2" d="M7 10L19 32L29 8"/></svg>AgriChain</a><nav>${Object.entries({'':'Tổng quan',...roles,verify:'Tra cứu',...(web?{explorer:'Explorer'}:{})}).map(([k,v])=>`<a class="${route===k?'on':''}" href="/${k}">${v}</a>`).join('')}</nav><small>● &nbsp;${web?web.network:'Demo cục bộ'}</small>${web&&!verify?'<button id="wallet" class="light">Kết nối ví</button>':''}</header>`
const field=(name,title,type='text',attrs='')=>`<label>${title}<input name="${name}" type="${type}" required ${attrs}></label>`
const form=(a,fields='',red=false)=>`<form data-action="${a}">${fields}<button class="${red?'warn':''}">${actions[a]}</button></form>`
const reason=field('note','Lý do','text','maxlength="200" pattern=".*\\S.*"')
const code=field('code','Mã bàn giao riêng · ít nhất 6 ký tự','password','minlength="6" autocomplete="new-password"')
let myWallet='',directory={members:[],permissions:[]},page=1,partner='',days=0
const members=type=>directory.members.filter(x=>x.active&&x.role===type)
const selectPartner=type=>{
 const options=web?members(type).map(x=>[x.address,x.org+' · '+x.address]):(type==='carrier'?['Xe Cao Nguyên','Xe Ban Mê']:['Quầy An','Quầy Mộc']).map(x=>[x,x])
 return '<label>Đơn vị nhận<select required name="partner"><option value="">Chọn đối tác</option>'+options.map(([value,name])=>'<option value="'+esc(value)+'">'+esc(name)+'</option>').join('')+'</select></label>'
}
function admin(){
 const active=directory.members.filter(x=>x.assigned&&x.role!=='admin')
 const groups=directory.organizations.filter(x=>x.org!=='AgriChain')
 const groupSelect=(label,items)=>'<label>'+label+'<select name="org" required><option value="">Chọn tổ chức</option>'+items.map(x=>'<option>'+esc(x.org)+'</option>').join('')+'</select></label>'
 const enabled=groups.filter(x=>x.enabled),disabled=groups.filter(x=>!x.enabled)
 return '<section><h2>Tổ chức và ví</h2><p>Quyền quản trị cố định. Ví bị thu hồi chỉ được cấp lại đúng tổ chức và vai trò cũ. Kiểm tra lô đang giữ trước khi tạm khóa ví.</p>'+
 form('createOrg',field('org','Tên tổ chức mới','text','maxlength="36"'))+
 (enabled.length?form('disableOrg',groupSelect('Tạm khóa tất cả ví trong tổ chức',enabled),true):'')+
 (disabled.length?form('enableOrg',groupSelect('Khôi phục tổ chức',disabled)):'')+
 form('assign',groupSelect('Tổ chức nhận quyền',enabled)+field('wallet','Ví Ethereum','text','pattern="0x[a-fA-F0-9]{40}"')+'<label>Vai trò<select name="level">'+['inspector','producer','carrier','retailer'].map((v,i)=>'<option value="'+(i+1)+'">'+roles[v]+'</option>').join('')+'</select></label>')+
 (active.length?form('revoke','<select required name="wallet"><option value="">Chọn ví tạm khóa</option>'+active.map(x=>'<option value="'+esc(x.address)+'">'+esc(x.org)+' · '+esc(x.address)+'</option>').join('')+'</select>',true):'')+
 directory.members.map(x=>'<article>'+esc(x.org)+' · '+roles[x.role]+' · '+(x.active?'Hoạt động':'Đã khóa')+copy(x.address)+'</article>').join('')+'</section>'
}
const copy=value=>value?'<code>'+esc(value)+' <button type="button" class="copy" data-copy="'+esc(value)+'">Chép</button></code>':''
function tx(x){
 if(!web)return '<small>Demo · không có giao dịch blockchain</small>'
 return '<small>'+esc(x.org)+' · Block '+esc(x.block)+' · Đã xác nhận</small>'+copy(x.actor)+copy(x.tx)+(web.chain===11155111?'<a class="back" href="https://sepolia.etherscan.io/tx/'+esc(x.tx)+'" target="_blank" rel="noopener">Etherscan ↗</a>':'')
}
function network(){
 return web?'<section><b>'+web.network+' · Chain ID '+web.chain+' · Block '+esc(directory.block)+'</b>'+copy(web.address)+'</section>':''
}
function explorer(){
 return network()+'<section><h1>Sổ giao dịch</h1><input id="txq" placeholder="Mã lô, ví hoặc transaction hash" aria-label="Tìm giao dịch"><div id="events"></div></section>'
}
const allEvents=items=>items.flatMap(b=>b.history.map(x=>({...x,key:b.id}))).sort((a,b)=>b.time-a.time)
function historyView(){
 const q=$('#txq').value.trim().toLowerCase()
 const entries=[...allEvents(rows),...directory.permissions].sort((a,b)=>b.time-a.time).filter(x=>[x.tx,x.actor,x.key,x.note].join(' ').toLowerCase().includes(q))
 $('#events').innerHTML=entries.map(x=>'<details><summary>'+esc(x.key||'Quản trị')+' · '+esc(actions[x.action])+' · '+new Date(x.time).toLocaleString('vi-VN')+'</summary>'+esc(x.note)+' '+esc(x.values?.join(' / '))+tx(x)+'</details>').join('')||'<p>Chưa có giao dịch phù hợp.</p>'
}
function bars(items){
 const max=Math.max(1,...items.map(x=>x[1]))
 return items.map(([k,n])=>'<div class="bar"><span>'+esc(k)+'</span><meter min="0" max="'+max+'" value="'+n+'"></meter><b>'+n+'</b></div>').join('')
}
function chart(b){
 const readings=b.history.filter(x=>x.values).reverse()
 if(!readings.length)return '<p>Chưa có dữ liệu đo.</p>'
 return '<h3>Điều kiện theo thời gian</h3>'+readings.map(x=>'<article><small>'+new Date(x.time).toLocaleString('vi-VN')+' · '+roles[x.role]+'</small>'+bars([['Nhiệt (°C)',x.values[0]],['RH (%)',x.values[1]],['Ẩm hạt (%)',x.values[2]]])+'</article>').join('')
}
function analytics(items){
 const stats=[['Tổng lô',items.length],['Chờ duyệt',1],['Đã duyệt',2],['Đang vận chuyển','carrier'],['Đã giao','retailer'],['Đã bán',5],['Từ chối',3],['Thu hồi',6],['Vi phạm',4]].map(([k,v],i)=>[k,!i?v:items.filter(b=>typeof v==='string'?b.state===2&&b.owner===v:b.state===v).length])
 const dates={}
 for(const b of items){const d=new Date(b.history.at(-1).time).toLocaleDateString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'});dates[d]=(dates[d]||0)+1}
 const link=(key,name)=>'<a class="entry" href="/'+role+'?id='+key+'">'+esc(key)+' · '+esc(name)+'</a>'
 return '<div class="stats">'+stats.map(([k,n])=>'<div><small>'+k+'</small><strong>'+n+'</strong></div>').join('')+'</div><div class="two"><section><h2>Phân bố trạng thái</h2>'+bars(stats.filter((_,i)=>i&&i!==3&&i!==4))+'<small>Đã duyệt gồm các lô đang vận chuyển hoặc đã giao, chưa bán.</small></section><section><h2>Đăng ký theo ngày</h2>'+(bars(Object.entries(dates).sort().slice(-7))||'Chưa có dữ liệu')+'</section><section><h2>Hoạt động gần đây</h2>'+allEvents(items).slice(0,5).map(x=>link(x.key,actions[x.action]+' · '+new Date(x.time).toLocaleDateString('vi-VN'))).join('')+'</section><section><h2>Trung tâm cảnh báo</h2>'+(items.filter(danger).slice(0,5).map(b=>link(b.id,status(b))).join('')||'Không có cảnh báo')+'</section></div>'
}
function bindExtras(b){
 if($('#txq')){$('#txq').oninput=historyView;historyView()}
 if($('#download'))$('#download').onclick=()=>{
  const a=document.createElement('a'),svg=$('#qr svg')
  a.href=svg?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg)):$('#qr img').src
  a.download=b.id+'.svg';a.click()
 }
 if($('#scan'))$('#scan').onclick=async()=>{
  $('#scan').disabled=true
  const video=$('video')
  let stream
  try{
   const reader=new BarcodeDetector({formats:['qr_code']})
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
   video.hidden=false;video.srcObject=stream;await video.play()
   const stop=()=>{stream.getTracks().forEach(t=>t.stop());video.hidden=true;$('#stop').hidden=true}
   $('#stop').hidden=false;$('#stop').onclick=stop
   window.addEventListener('pagehide',stop,{once:true})
   while(!video.hidden){
    const [hit]=await reader.detect(video)
    if(hit){stop();const id=hit.rawValue.match(/\/verify\/([A-Z0-9-]{1,32})$/)?.[1];if(!id)throw Error('Mã QR không hợp lệ.');location.href='/verify/'+id;break}
    await new Promise(ok=>setTimeout(ok,220))
   }
  }catch(e){stream?.getTracks().forEach(t=>t.stop());video.hidden=true;$('#stop').hidden=true;error(e)}finally{$('#scan').disabled=false}
 }
 try{const note=sessionStorage.getItem('agri-result');if(note){sessionStorage.removeItem('agri-result');$('#msg').textContent=note;$('#msg').className='notice'}}catch{}
}
root.onclick=async e=>{
 const val=e.target.dataset.copy
 if(val)try{await navigator.clipboard.writeText(val);e.target.textContent='Đã chép'}catch{error(Error('Trình duyệt không cho chép. Hãy chọn chuỗi thủ công.'))}
}

function controls(b){
 if(!role)return ''
 let out=''
 if(role==='inspector'&&b.state===1)out+=(b.match?form('approveQuality'):'')+form('rejectQuality',reason,true)
 if(b.state===2){
  if(b.match&&b.to===role)out+=form('confirmHandover',code)
  if(b.owner===role){
   if(role!=='producer')out+=form('measure','<h3>Điều kiện bảo quản</h3><p>15–25 °C · RH ≤ 65% · Hạt ≤ 12,5%</p><div class="trio">'+['Nhiệt (°C)','RH (%)','Hạt (%)'].map((v,i)=>field('v'+i,v,'number','step="0.1" min="'+(i?0:-100)+'" max="100" value="'+[21,58,11][i]+'"')).join('')+'</div>')
   if(b.to)out+=form('cancelHandover')
   else if(role!=='producer'&&!b.measured)out+='<p class="notice amber">Cần đo bảo quản trước khi chuyển hoặc bán.</p>';else if(b.match)out+=role==='retailer'?form('sell'):form('initiateHandover','<h3>Giao cho '+roles[role==='producer'?'carrier':'retailer']+'</h3>'+selectPartner(role==='producer'?'carrier':'retailer')+code)
  }
 }
 if(['producer','inspector'].includes(role)&&b.state!==6)out+='<details><summary>Thu hồi khẩn cấp</summary>'+form('recallBatch',reason,true)+'</details>'
 return out
}
function detail(b){
 const m=b.meta||{},last=b.history.find(x=>x.values),url=(web?.origin||location.origin)+'/verify/'+b.id
 const alert=b.state===6?'ĐÃ THU HỒI · '+esc(b.history[0]?.note):danger(b)?'CẢNH BÁO · Không sử dụng':b.state===1?'Chưa được kiểm định':b.owner==='retailer'?'Hồ sơ đã xác thực':'Chưa tới cửa hàng'
 return `<a href="/${verify?'verify':role}" class="back">← ${verify?'Tra cứu lô khác':'Danh sách lô'}</a>
 <div class="title"><h1>${esc(b.id)}</h1>${badge(b)}</div>
 <div class="notice ${danger(b)?'red':b.state===1||b.owner!=='retailer'?'amber':''}"><strong>${alert}</strong><br>${b.match?'Dữ liệu khớp với mã băm đã lưu.':'Không thể xác minh hồ sơ. Dữ liệu đã thay đổi hoặc không tải được.'} ${web?'':'Dữ liệu demo, không có giá trị chứng nhận.'}</div>
 <div class="grid"><div><section><h2>Hộ chiếu cà phê</h2><div class="facts">${Object.entries({'Sản phẩm':'Cà phê Đắk Lắk','Nông trại':m.farm,'Hồ sơ':m.kind,'Kiểm định':b.history.some(x=>x.action==='approveQuality')?'Đã duyệt':b.state===3?'Từ chối':'Chưa duyệt','Đơn vị':b.holder||m.farm,'Giống cà phê':m.variety,'Vùng trồng':m.area,'Khối lượng':(m.weight||'—')+' kg','Thu hoạch':m.date,'Tọa độ EUDR':[m.lat,m.lng].join(', '),'Đơn vị giữ lô':roles[b.owner]}).map(([k,v])=>`<div><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</div>
 ${last?'<p>Gần nhất · '+last.values.join(' °C / ').replace(/ °C \/ ([^ ]+) °C \/ /,' °C · $1% RH · ')+'% ẩm hạt</p>':''} ${b.issue?'<p class="notice red">'+esc(b.issue)+'</p>':''}${b.match?'<a class="entry" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat='+Number(m.lat)+'&mlon='+Number(m.lng)+'#map=14/'+Number(m.lat)+'/'+Number(m.lng)+'">Xem vùng trồng trên bản đồ ↗</a>':''}${chart(b)}
 ${m.doc&&b.match?'<button id="cert" class="light">Tải chứng từ gốc ↓</button>':'<p>Chưa có chứng từ xác thực</p>'}
 <details><summary>${esc(b.alg||'Keccak-256')} · ${b.match?'Khớp':'Chưa xác minh'}</summary><code>${esc(b.digest)}</code>${b.cid?'<p>IPFS · '+esc(b.cid)+'</p>':''}</details></section>
 <section><h2>Nhật ký hành trình</h2>${b.history.map(x=>`<article><b>${actions[x.action]} ${x.values?esc(x.values.join(' / ')):''}</b><small>${roles[x.role]} · ${new Date(x.time).toLocaleString('vi-VN')}</small>${esc(x.note)}${tx(x)}</article>`).join('')}</section></div>
 <aside>${controls(b)?'<section><h2>'+roles[role]+'</h2>'+controls(b)+'</section>':''}
 <section class="center"><h2>Mã truy xuất</h2><div id="qr">${web?'':'<img width="178" src="/qr?url='+encodeURIComponent(url)+'" alt="QR"> '}</div><a href="${url}">Mở hộ chiếu ↗</a><p>QR xác minh hồ sơ lô, không chứng minh từng gói hàng là thật. ${location.protocol==='file:'?'Bản HTML chỉ mở trên máy này. Dùng máy chủ LAN để quét bằng điện thoại.':''}</p><button class="light" id="download">Tải QR</button> <button class="light" id="print">In hộ chiếu</button></section></aside></div>`
}
function list(){
 const visible=rows.filter(b=>(!myWallet||[b.producer,b.ownerAddress,b.recipient,...b.history.map(x=>x.actor)].some(x=>x?.toLowerCase()===myWallet))&&(!days||Date.now()-b.history.at(-1).time<=days*86400000)&&(!partner||[b.meta?.farm,b.holder,...b.history.map(x=>x.org)].includes(partner))&&(!filter||status(b)===filter)&&[b.id,b.meta?.area,b.meta?.variety].join(' ').toLowerCase().includes(query.toLowerCase()))
 $('#list').innerHTML=visible.slice((page-1)*8,page*8).map(b=>`<a class="row" href="/${role}?id=${b.id}"><div><b>${b.id}</b><small>${esc(b.meta?.variety)}</small></div><div>${esc(b.meta?.area)}<small>${esc(b.meta?.weight)} kg</small></div><div>${roles[b.owner]}</div>${badge(b)}<strong>›</strong></a>`).join('')||'<p>Không tìm thấy lô phù hợp.</p>'
 const pages=Math.max(1,Math.ceil(visible.length/8))
 $('#pages').innerHTML='<button id="prev" '+(page===1?'disabled':'')+'>←</button> Trang '+page+' / '+pages+' <button id="next" '+(page>=pages?'disabled':'')+'>→</button>'
 $('#prev').onclick=()=>{page--;list()};$('#next').onclick=()=>{page++;list()}
 if($('#analytics'))$('#analytics').innerHTML=analytics(visible)
}
function render(){
 const b=rows.find(x=>x.id===selected)
 root.innerHTML=nav+'<main><div id="msg" role="status"></div>'+(web&&route==='explorer'?explorer():selected?(b?detail(b):'<h1>Không tìm thấy lô</h1><a href="/verify">Tra cứu lại</a>'):verify?`<section><h1>Tra cứu hộ chiếu</h1><form data-action="lookup">${field('id','Mã lô','text','placeholder="Mã lô in trên bao bì"')}<button>Tra cứu</button></form>${window.BarcodeDetector&&navigator.mediaDevices?'<button id="scan" class="light">Quét QR</button><button hidden id="stop">Dừng camera</button><video playsinline hidden></video>':'<p>Dùng camera điện thoại mở QR hoặc nhập mã lô.</p>'}</section>`:`
 <div class="hero"><small>ĐẮK LẮK &nbsp; / &nbsp; VIỆT NAM</small><h1>${roles[role]||'Hành trình cà phê'}</h1><p>${role?'Chọn một lô để xem hồ sơ và thực hiện thao tác.':'Theo dõi nguồn gốc từ nông trại đến cửa hàng.'}</p><a class="btn" href="${'/producer#new'}">＋ Đăng ký lô</a>
 <svg viewBox="0 0 460 205" preserveAspectRatio="xMidYMax slice"><circle cx="278" cy="79" r="56" fill="#ffcd78"/><path fill="#7fa979" d="M0 205Q120 10 260 134Q380 27 490 85V210Z"/><path fill="#477f62" d="M0 110Q165 47 460 205H0Z"/><path fill="#265847" d="M26 205Q345 90 470 125V210Z"/>${Array.from({length:15},(_,i)=>'<path d="M260 144Q'+(i*38)+' 158 '+(i*48-100)+' 215" stroke="#a6c580" stroke-width="2" fill="none"/>').join('')}</svg></div>
 ${role==='producer'?`<details id="new" ${location.hash==='#new'?'open':''}><summary>Đăng ký lô mới</summary>${form('register','<div class="facts">'+field('id','Mã lô','text','pattern="[A-Z0-9\\-]{1,32}" placeholder="DL-2609"')+field('farm','Tên nông trại','text','maxlength="100"')+'<label>Chứng từ<select name="kind"><option>VietGAP</option><option>COA</option></select></label>'+field('area','Vùng trồng')+field('variety','Giống cà phê')+field('weight','Khối lượng (kg)','number','min="0.01" step="0.01"')+field('date','Ngày thu hoạch','date')+field('lat','Vĩ độ','number','min="-90" max="90" step="any"')+field('lng','Kinh độ','number','min="-180" max="180" step="any"')+field('doc','VietGAP / COA · tối đa 2 MB','file','accept=".pdf,.png,.jpg,.jpeg"')+'</div>')}</details>`:''}
 ${role==='admin'?admin():''}${!role||role==='admin'?network()+'<div id="analytics"></div>':''}
 <section><div class="title"><h2>Danh sách lô</h2>${web?'<button type="button" id="mine" class="light">Lô liên quan đến ví</button>':''}<input id="search" placeholder="Tìm mã, vùng, giống…" aria-label="Tìm lô"><select id="state" aria-label="Trạng thái"><option value="">Mọi trạng thái</option>${[...new Set(rows.map(status))].map(s=>'<option>'+s+'</option>').join('')}</select><select id="partner" aria-label="Đối tác"><option value="">Mọi đối tác</option>${[...new Set(rows.flatMap(b=>[b.meta?.farm,b.holder,...b.history.map(x=>x.org)]).filter(Boolean))].map(x=>'<option>'+esc(x)+'</option>').join('')}</select><select id="days" aria-label="Thời gian"><option value="0">Mọi thời điểm</option><option value="7">7 ngày qua</option><option value="30">30 ngày qua</option></select></div><div id="list"></div><div id="pages"></div></section>`)+'</main>'
 const showWallet=async silent=>{try{
  const wallet=silent?await web.restore?.():await web.connect()
  if(!wallet)return
  const name=roles[wallet.role]||'Chưa phân quyền'
  $('#wallet').textContent=name+' · '+wallet.address.slice(0,6)+'…'+wallet.address.slice(-4)+' · '+wallet.balance+' ETH · chain '+wallet.chain
  if(!$('#disconnect')){const d=document.createElement('button');d.id='disconnect';d.type='button';d.className='light';d.textContent='Ngắt kết nối';d.onclick=()=>web.disconnect();$('#wallet').after(d)}
  if(role&&wallet.role!==role)throw Error('Ví hiện tại thuộc nhóm '+name+'. Hãy chọn tài khoản '+roles[role]+'.')
 }catch(e){error(e)}}
 if($('#wallet')){$('#wallet').onclick=()=>showWallet(false);showWallet(true)}
 bindExtras(b)
 if($('#list')){list();for(const key of ['search','state','partner','days'])$('#'+key).oninput=()=>{query=$('#search').value;filter=$('#state').value;partner=$('#partner').value;days=Number($('#days').value);page=1;list()}}
 if($('#mine'))$('#mine').onclick=async e=>{
  try{
   myWallet=myWallet?'':(await web.connect()).address.toLowerCase()
   e.target.textContent=myWallet?'Xem mọi lô':'Lô liên quan đến ví'
   page=1;list()
  }catch(err){error(err)}
 }
 if($('#print'))$('#print').onclick=()=>window.print()
 if($('#cert'))$('#cert').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(b.meta.doc.split(',')[1]),c=>c.charCodeAt(0))]));a.download=b.id+({ 'application/pdf':'.pdf','image/png':'.png','image/jpeg':'.jpg'}[b.meta.mime]||'.bin');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
 if(b&&web&&$('#qr'))web.qr($('#qr'),(web?.origin||location.origin)+'/verify/'+b.id)
 if($('#new')){ $('.btn').onclick=()=>$('#new').open=true;if(location.hash==='#new')$('#new').scrollIntoView()}
}
async function post(data){
 const r=await fetch('/api/batches',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const result=await r.json();if(!r.ok)throw Error(result.error);return result
}
function error(e){const box=$('#msg')||root;box.textContent=(e.code==='ACTION_REJECTED'||e.code===4001)?'Bạn đã từ chối giao dịch.':'Thất bại · '+(e.shortMessage||e.message);box.className='notice red';scrollTo(0,0)}
async function load(){
 const res=await fetch('/api/batches'+(web?'?'+(verify?'':'summary=1&')+(selected?'id='+encodeURIComponent(selected):''):''),{cache:'no-store',signal:AbortSignal.timeout(25000)})
 if(!res.ok)throw Error((await res.json().catch(()=>({}))).error||'Không đọc được blockchain. Kiểm tra RPC và deployment.json.')
 const result=await res.json()
 const data=Array.isArray(result)?result:result.rows
 if(!Array.isArray(result))directory={organizations:result.organizations||[],members:result.members,permissions:result.permissions,block:result.block}
 for(const b of data){
  let cached;try{cached=localStorage.getItem('agri:'+b.digest)}catch{}
  if(cached){try{const local=JSON.parse(cached);b.match=b.match&&(web?web.digest(local):await post({action:'digest',meta:local}))===b.digest}catch{b.match=false}}
 }
 if(verify&&slug&&rows.length&&$('#qr')&&JSON.stringify(rows)===JSON.stringify(data))return
 rows=data;render()
}
root.onsubmit=async e=>{
 e.preventDefault();if(busy)return
 const f=e.target,action=f.dataset.action,d=Object.fromEntries(new FormData(f))
 if(action==='lookup'){if(!/^[A-Z0-9-]{1,32}$/i.test(d.id.trim()))return error(Error('Mã lô không hợp lệ.'));location.href='/verify/'+encodeURIComponent(d.id.trim().toUpperCase());return}
 busy=true;const btn=f.querySelector('button');btn.disabled=true;btn.textContent='Đang xử lý…'
 try{
  const b=rows.find(x=>x.id===selected)
  const data={role,action,partner:d.partner,wallet:d.wallet,level:d.level,org:d.org?.trim(),id:selected,code:d.code,note:d.note?.trim(),digest:b?.digest}
  if(action==='register'){
   const file=d.doc
   if(file.size>2*1024*1024||!['image/png','image/jpeg','application/pdf'].includes(file.type))throw Error('Chọn PDF, JPG hoặc PNG tối đa 2 MB.')
   d.mime=file.type;d.doc=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(file)})
   data.meta=d;data.id=d.id
  }
  if(action==='measure')data.values=[+d.v0,+d.v1,+d.v2]
  if(['createOrg','disableOrg','enableOrg','assign','revoke','initiateHandover','confirmHandover','approveQuality','recallBatch','sell','rejectQuality'].includes(action)&&!confirm(actions[action]+' '+(selected||d.wallet||d.org||'')+'?'))return
  const notify=message=>{const el=$('#msg');el.className='notice';el.textContent=message;scrollTo(0,0)}
  let report='Đã lưu · '+actions[action]
  if(web){
   notify('Chờ xác nhận trong MetaMask…')
   data.pending=hash=>notify('Đang chờ ghi khối · '+hash)
   const result=await web.send(data)
   report='Đã xác nhận · Block '+result.block+' · Gas '+result.gas+' · '+result.hash
  }else await post(data)
  try{sessionStorage.setItem('agri-result',report)}catch{}
  if(data.meta)try{localStorage.setItem('agri:'+(web?web.digest(d):await post({action:'digest',meta:d})),JSON.stringify(d))}catch{}
  location.href='/'+role+(data.id?'?id='+data.id:'')
 }catch(e){error(e)}finally{busy=false;btn.disabled=false;btn.textContent=actions[action]}
}
root.innerHTML=nav+'<main>Đang tải hồ sơ…</main>'
load().catch(error)
if(verify&&slug){let refreshing=false;setInterval(async()=>{if(refreshing)return;refreshing=true;try{await load()}catch(e){root.innerHTML=nav+'<main><div id="msg" role="status"></div></main>';error(e)}finally{refreshing=false}},15000)}
})()
