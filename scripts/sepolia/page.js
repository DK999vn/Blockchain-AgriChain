/* global ethers */
const $=id=>document.getElementById(id),E=window.ethereum
const labels={admin:'Quản trị',inspector:'Kiểm định',producer:'Nông trại',carrier:'Vận chuyển',retailer:'Cửa hàng'},order=Object.keys(labels)
let info,accounts=[],done=false,key=false
const say=(id,text,kind='')=>{$(id).textContent=text;$(id).className=kind}
const reason=e=>e?.code===4001||e?.code==='ACTION_REJECTED'?'Bạn đã từ chối trong MetaMask.':(e?.shortMessage||e?.message||String(e)).slice(0,200)
const link=(id,text,url,label)=>{$(id).className='ok';$(id).textContent=text+' ';const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent=label;$(id).append(a)}
const provider=()=>new ethers.BrowserProvider(E)
// MetaMask's own suggestion on Sepolia can be far above the market. The page sends a fee taken from the latest block.
async function fees(){
 const tip=100000000n,base=(await provider().getBlock('latest'))?.baseFeePerGas??0n
 return {maxPriorityFeePerGas:tip,maxFeePerGas:base*3n+tip}
}
const picked=()=>Object.fromEntries([...document.querySelectorAll('select[data-a]')].map(s=>[s.value,s.dataset.a]))
async function onSepolia(){
 const hex='0xaa36a7'
 if(await E.request({method:'eth_chainId'})!==hex)await E.request({method:'wallet_switchEthereumChain',params:[{chainId:hex}]})
 if(await E.request({method:'eth_chainId'})!==hex)throw Error('MetaMask chưa ở mạng Sepolia.')
}
// The active MetaMask account must be the administrator: it pays and becomes the contract's admin.
async function admin(){
 await onSepolia()
 const active=(await E.request({method:'eth_accounts'}))[0],want=picked().admin
 if(active?.toLowerCase()!==want?.toLowerCase())throw Error('Hãy chuyển MetaMask sang tài khoản quản trị '+want.slice(0,8)+'… rồi bấm lại.')
 return provider().getSigner(active)
}
function check(){
 const p=picked(),full=order.every(r=>p[r]);$('deploy').disabled=!full||done||!key
 return full
}
$('keyform').onsubmit=async e=>{
 e.preventDefault()
 try{
  const r=await fetch('/key',{method:'POST',headers:{'Content-Type':'application/json','x-agri-token':info.token},body:JSON.stringify({jwt:$('jwt').value})}),j=await r.json()
  if(!r.ok)throw Error(j.error)
  $('jwt').value='';key=true;say('s0','Đã lưu khóa Pinata trên máy này.','ok');check()
 }catch(e){say('s0',reason(e),'bad')}
}
// asked=false: after a reload, list the accounts that are already connected without opening MetaMask.
async function list(asked){
 try{
  if(!E)throw Error('Chưa thấy MetaMask. Hãy cài tiện ích MetaMask trong trình duyệt này.')
  if(asked)await E.request({method:'wallet_requestPermissions',params:[{eth_accounts:{}}]})
  else if((await E.request({method:'eth_accounts'})).length<5)return
  await onSepolia();accounts=await E.request({method:'eth_accounts'})
  if(accounts.length<5)throw Error('Mới có '+accounts.length+' tài khoản được kết nối. Bấm lại và chọn đủ 5.')
  const table=$('roles');while(table.rows.length>1)table.deleteRow(1)
  for(const [i,a] of accounts.slice(0,5).entries()){
   const row=table.insertRow(),code=document.createElement('code');code.textContent=a;row.insertCell().append(code)
   const s=document.createElement('select');s.dataset.a=a;s.setAttribute('aria-label','Vai trò của '+a);for(const r of order){const o=document.createElement('option');o.value=r;o.textContent=labels[r];s.append(o)}
   s.value=order[i];s.onchange=check;row.insertCell().append(s)
   row.insertCell().textContent=Number(ethers.formatEther(await provider().getBalance(a))).toFixed(4)
  }
  // Gas prices per operation differ between networks, so the network itself estimates this deployment.
  const fee=(await fees()).maxFeePerGas,data=await new ethers.ContractFactory(info.abi,info.bytecode).getDeployTransaction(...['producer','carrier','retailer','inspector'].map(r=>picked()[r]))
  const gas=done?0n:await provider().estimateGas({from:accounts[0],data:data.data}).catch(()=>30000000n)
  $('cost').textContent=done?'':'Phí triển khai tối đa khoảng '+Number(ethers.formatEther(fee*gas)).toFixed(5)+' ETH theo giá gas hiện tại.'
  say('s1','Đã kết nối '+accounts.length+' tài khoản trên Sepolia.','ok');check()
 }catch(e){say('s1',reason(e),'bad')}
}
$('connect').onclick=()=>list(true)
$('deploy').onclick=async()=>{
 $('deploy').disabled=true
 try{
  const signer=await admin(),p=picked()
  say('s3','Chờ bạn xác nhận trong MetaMask…')
  const tx=await new ethers.ContractFactory(info.abi,info.bytecode,signer).deploy(p.producer,p.carrier,p.retailer,p.inspector,await fees())
  const hash=tx.deploymentTransaction().hash;say('s3','Đã gửi, chờ ghi khối: '+hash)
  await tx.waitForDeployment()
  const r=await fetch('/deployed',{method:'POST',headers:{'Content-Type':'application/json','x-agri-token':info.token},body:JSON.stringify({hash})}),j=await r.json()
  if(!r.ok)throw Error(j.error)
  done=true;link('s3','Đã triển khai tại '+j.address,j.explorer,'Xem trên Etherscan');$('fund').disabled=false;say('s5','Đang tạo ứng dụng cho Sepolia, mất khoảng 1 phút…');poll()
 }catch(e){say('s3',reason(e),'bad');check()}
}
$('fund').onclick=async()=>{
 $('fund').disabled=true
 try{
  const signer=await admin(),p=picked(),value=ethers.parseEther($('amount').value.trim().replace(',','.'))
  if(value<=0n||value>ethers.parseEther('0.05'))throw Error('Chọn số từ 0 đến 0.05 ETH.')
  for(const r of order.slice(1)){const missing=value-await provider().getBalance(p[r]);if(missing<=0n)continue;say('s4','Xác nhận chuyển cho '+labels[r]+' trong MetaMask…');await (await signer.sendTransaction({to:p[r],value:missing,...await fees()})).wait()}
  say('s4','Đã chia ETH cho 4 tài khoản.','ok')
 }catch(e){say('s4',reason(e),'bad');$('fund').disabled=false}
}
async function poll(){
 for(;;){
  const s=await (await fetch('/status')).json().catch(()=>({}))
  if(s.url){link('s5','Ứng dụng đã chạy trên Sepolia.',s.url,'Mở '+s.url);return}
  if(s.error){say('s5',s.error,'bad');return}
  await new Promise(r=>setTimeout(r,1500))
 }
}
fetch('/info').then(r=>r.json()).then(j=>{info=j;key=j.key;if(key)say('s0','Đã có khóa Pinata từ lần trước.','ok')}).then(async()=>{
 const s=await (await fetch('/status')).json();if(s.address||s.url){done=true;$('fund').disabled=false;say('s3','Đã triển khai'+(s.address?' tại '+s.address:'')+'.','ok');poll()}
 if(E)await list(false)
}).catch(()=>say('s1','Mất kết nối với chương trình trên máy. Hãy chạy lại npm run sepolia.','bad'))
