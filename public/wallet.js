(()=>{
 const el=id=>document.getElementById(id)
 let provider,version=0
 const say=s=>el('status').textContent=s
 function reset(){
  version++
  el('address').textContent='Chưa kết nối'
  el('chain').textContent='—'
  el('contract').textContent='Chưa kiểm tra'
  el('app').hidden=true
 }
 async function refresh(ask=false){
  reset()
  const ticket=version
  if(!provider){say('Chưa tìm thấy MetaMask. Hãy kiểm tra tiện ích trên Edge rồi tải lại.');return}
  try{
   const addresses=await provider.request({method:ask?'eth_requestAccounts':'eth_accounts'})
   if(ticket!==version)return
   if(!addresses?.length){say('Hãy chọn Kết nối MetaMask để cấp quyền xem địa chỉ ví.');return}
   const chain=Number(await provider.request({method:'eth_chainId'}))
   if(ticket!==version)return
   el('address').textContent=addresses[0]
   el('chain').textContent=chain===31337?'Hardhat · 31337':chain===11155111?'Sepolia · 11155111':'Chain ID '+chain
   say('Ví đã kết nối. Đang kiểm tra hợp đồng…')
   const r=await fetch('/wallet-config.json',{cache:'no-store'})
   if(!r.ok)throw Error('Chưa có cấu hình hợp đồng.')
   const cfg=await r.json()
   if(ticket!==version)return
   if(!cfg.address){el('contract').textContent='Chưa triển khai';say('Ví đã kết nối. Cần chạy START-WEB3.cmd để triển khai hợp đồng.');return}
   if(chain!==cfg.chain){say('Ví đã kết nối. Chọn mạng '+cfg.chain+' để kiểm tra hợp đồng.');return}
   const code=await provider.request({method:'eth_getCode',params:[cfg.address,'latest']})
   if(ticket!==version)return
   if(!code||code==='0x'){say('Đã kết nối ví nhưng chưa thấy hợp đồng ở địa chỉ cấu hình.');return}
   el('contract').textContent=cfg.address
   el('app').hidden=!cfg.app
   say('Đã kết nối ví và tìm thấy mã hợp đồng. Chưa ký giao dịch.')
  }catch(e){if(ticket===version)say(e.code===4001?'Bạn đã từ chối kết nối.':e.code===-32002?'Có yêu cầu đang chờ trong MetaMask.':e.message||'Chưa đọc được thông tin ví.')}
 }
 function bind(p){
  if(!p||provider===p)return
  provider=p
  p.on?.('accountsChanged',()=>refresh())
  p.on?.('chainChanged',()=>refresh())
  p.on?.('disconnect',()=>{reset();say('Ví đã ngắt kết nối.')})
  refresh()
 }
 window.addEventListener('eip6963:announceProvider',e=>{if(e.detail?.info?.rdns==='io.metamask')bind(e.detail.provider)})
 window.dispatchEvent(new Event('eip6963:requestProvider'))
 if(!provider)bind(window.ethereum?.providers?.find(p=>p.isMetaMask)||(window.ethereum?.isMetaMask?window.ethereum:null))
 if(!provider)refresh()
 el('connect').onclick=async()=>{el('connect').disabled=true;try{await refresh(true)}finally{el('connect').disabled=false}}
})()
