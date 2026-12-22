import {BrowserProvider,Contract,id} from 'ethers'
import config from '../deployment.json'
import {uploadMessage} from './upload-message'
import {parseReading} from './reading'
import type {Web} from './web'
export type {Web}
const local=process.env.NEXT_PUBLIC_AGRI_STORAGE==='kubo'
const roles=['inspector','producer','carrier','retailer','admin']
// A refusal found while estimating gas arrives as raw bytes. Name it with the contract's ABI so explainError can translate it.
function decoded(c:Contract,e:any){
 const data=e?.data??e?.info?.error?.data?.data??e?.info?.error?.data
 if(e?.revert||typeof data!=='string')return e
 let name:string|undefined
 try{name=c.interface.parseError(data)?.name}catch{}
 return name?Object.assign(Error(name),{revert:{name}}):e
}
export function createWeb(w:any):Web{
 const digest=(m:unknown)=>id(JSON.stringify(m))
 return {
  kind:'web3',chain:config.chain,address:config.address,
  origin:process.env.NEXT_PUBLIC_QR_ORIGIN||location.origin,
  network:(config.chain===31337?'Hardhat':'Sepolia')+' · '+(local?'Kubo':'Pinata'),digest,
  async connect(){
   if(!w.ethereum)throw Error('Hãy cài MetaMask để ký giao dịch.')
   const p=new BrowserProvider(w.ethereum)
   if(Number((await p.getNetwork()).chainId)!==config.chain){
    const hex='0x'+config.chain.toString(16)
    try{await w.ethereum.request({method:'wallet_switchEthereumChain',params:[{chainId:hex}]})}
    catch(e:any){
     if(e?.code!==4902&&e?.data?.originalError?.code!==4902)throw e
     if(config.chain!==31337)throw Error('Hãy thêm mạng Sepolia trong MetaMask.')
     await w.ethereum.request({method:'wallet_addEthereumChain',params:[{chainId:hex,chainName:'Hardhat Local',rpcUrls:[/^(127\.0\.0\.1|localhost)$/.test(location.hostname)?'http://127.0.0.1:8545':location.origin+'/rpc'],nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18}}]})
    }
    location.reload()
    return
   }
   const account=await p.getSigner()
   if(Number((await p.getNetwork()).chainId)!==config.chain)throw Error('Chọn mạng '+config.chain+' trong MetaMask.')
   const c=new Contract(config.address,config.abi,account)
   const balance=Number(await p.getBalance(account.address))/1e18
   // MetaMask caches eth_call results for the "latest" tag; read at an explicit block number so roles are never stale.
   const at={blockTag:await p.getBlockNumber()}
   const role=roles[Number(await c.role(account.address,at))-1]
   const nominee=!role&&(await c.pendingAdmin(at)).toLowerCase()===account.address.toLowerCase()
   return {address:account.address,role,nominee,balance:balance.toFixed(4),chain:config.chain}
  },
  // After a page load: show the wallet only if this site is already permitted on the right network. Never prompts.
  async restore(){
   if(!w.ethereum)return null
   const accounts=await w.ethereum.request({method:'eth_accounts'})
   if(!accounts?.length||Number(await w.ethereum.request({method:'eth_chainId'}))!==config.chain)return null
   return this.connect()
  },
  async disconnect(){
   // MetaMask lets a dapp drop its own permission; the extension itself stays unlocked.
   await w.ethereum?.request?.({method:'wallet_revokePermissions',params:[{eth_accounts:{}}]}).catch(()=>{})
   location.reload()
  },
  async send(d:any){
   if(!w.ethereum)throw Error('Cần MetaMask để ký giao dịch.')
   const p=new BrowserProvider(w.ethereum)
   const s=await p.getSigner()
   if(Number((await p.getNetwork()).chainId)!==config.chain)throw Error('Hãy chuyển sang mạng '+config.chain)
   const c=new Contract(config.address,config.abi,s)
   const at={blockTag:await p.getBlockNumber()}
   if(d.action==='acceptAdmin'){
    // The nominee has no role yet; the contract only lets the nominated wallet through.
    if((await c.pendingAdmin(at)).toLowerCase()!==s.address.toLowerCase())throw Error('Ví này không phải người được đề cử làm quản trị viên.')
   }else if(!roles.includes(d.role)||Number(await c.role(s.address,at))!==roles.indexOf(d.role)+1)throw Error('Ví không có quyền này.')
   let args:any[]=[]
   if(d.action==='register'){
    if(await c.get(d.id,at).then((b:any)=>Number(b.state)!==0))throw Error('Mã lô đã tồn tại.')
    if(!local&&!confirm('Hồ sơ và chứng từ sẽ công khai trên IPFS. Tiếp tục?'))throw Error('Đã hủy.')
    {
     const body=JSON.stringify(d.meta),bodyDigest=digest(d.meta)
     // The server only accepts uploads authorised by a wallet signature over this exact body (single-use challenge).
     const challenge=await fetch('/api/documents',{cache:'no-store'})
     if(!challenge.ok)throw Error('Không lấy được thử thách ký từ máy chủ.')
     const {nonce,expires}=await challenge.json()
     const signature=await s.signMessage(uploadMessage({chain:config.chain,contract:config.address,digest:bodyDigest,nonce,expires}))
     const res=await fetch('/api/documents',{method:'POST',headers:{'Content-Type':'application/json','x-agri-nonce':nonce,'x-agri-expires':String(expires),'x-agri-signature':signature},body})
     if(!res.ok)throw Error((await res.json().catch(()=>({}))).error||'Không lưu được chứng từ. Kiểm tra dung lượng và máy chủ.')
     const stored=await res.json()
     if(stored.digest!==digest(d.meta))throw Error('Mã băm khi tải lên không khớp.')
     if(stored.cid)args=[stored.digest,stored.cid]
     else if(local)throw Error('Máy chủ không trả về CID.')
    }
    if(!args.length){ // the server has no Pinata key: the user supplies one for this upload only
     const jwt=prompt('Nhập JWT Pinata có quyền pin file (chỉ dùng cho lần tải này)')
     if(!jwt)throw Error('Thiếu JWT')
     const fd=new FormData()
     fd.append('file',new Blob([JSON.stringify(d.meta)],{type:'application/json'}),d.id+'.json')
     const r=await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS',{method:'POST',headers:{Authorization:'Bearer '+jwt},body:fd})
     if(!r.ok)throw Error('Pinata không nhận hồ sơ.')
     args=[digest(d.meta),(await r.json()).IpfsHash]
    }
    args.push([Math.round(+d.meta.weight*1000),Date.parse(d.meta.date)/1000,Math.round(+d.meta.lat*1e6),Math.round(+d.meta.lng*1e6),id(d.meta.doc)])
   }else if(d.action==='initiateHandover'){
    args=[d.partner,id(d.code)]
   }else if(d.action==='confirmHandover')args=[d.code]
   else if(d.action==='measure')args=d.values.map((x:number)=>Math.round(x*10))
   else if(d.action==='measureSigned'){const r=parseReading(d.reading,d.id);args=[r.temp,r.rh,r.bean,r.signedAt,r.signature]}
   else if(d.action==='approveQuality')args=[d.digest]
   else if(d.note)args=[d.note]
   // MetaMask's own suggestion on Sepolia can be far above the market, so a public network gets a fee from the latest block.
   const base=config.chain===31337?null:(await p.getBlock('latest'))?.baseFeePerGas
   const fee=base==null?[]:[{maxPriorityFeePerGas:BigInt(1e8),maxFeePerGas:base*BigInt(3)+BigInt(1e8)}]
   const params=d.action==='assign'?[d.wallet,Number(d.level),d.org]:['revoke','proposeAdmin'].includes(d.action)?[d.wallet]:['cancelAdminProposal','acceptAdmin'].includes(d.action)?[]:[d.id,...args]
   const request=async()=>d.action==='createOrg'?await c.createOrg(d.org,...fee):
     ['enableOrg','disableOrg'].includes(d.action)?await c.setOrg(d.org,d.action==='enableOrg',...fee):
     ['enableDevice','disableDevice'].includes(d.action)?await c.setDevice(d.wallet,d.action==='enableDevice',...fee):
     await c[d.action](...params,...fee)
   const tx=await request().catch((e:any)=>{throw decoded(c,e)})
   d.pending?.(tx.hash)
   const receipt=await tx.wait()
   if(!receipt?.status)throw Error('Giao dịch thất bại.')
   return {hash:receipt.hash,block:receipt.blockNumber,gas:String(receipt.gasUsed)}
  }
 }
}
export function listenWallet(w:any){
 if(w.ethereum?.on&&!w.agriListening){w.agriListening=true;w.ethereum.on('accountsChanged',()=>location.reload());w.ethereum.on('chainChanged',()=>location.reload())}
}

