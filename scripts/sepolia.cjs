// Puts AgriChain on the real Sepolia test network with public IPFS (Pinata). The contract is deployed from MetaMask in the
// browser, so no private key is ever typed, stored or read here. The Pinata key is typed into the same local page and kept in
// .env.sepolia (ignored by git). Usage:
//   npm run sepolia               first run: deployment page, then the app; later runs: the app only
//   npm run sepolia -- --new      deploy a new contract
//   npm run sepolia -- --lan      also serve phones on the same Wi-Fi; QR codes then carry this computer's LAN address
process.chdir(require('node:path').join(__dirname,'..'))
const {spawn,spawnSync}=require('node:child_process')
const fs=require('node:fs'),http=require('node:http'),os=require('node:os'),crypto=require('node:crypto')
const {join,resolve}=require('node:path')
const {JsonRpcProvider,Interface,AbiCoder}=require('ethers')
const {ours,stopTree}=require('./platform.cjs')
const CHAIN=11155111,FILE='deployment.sepolia.json',ENV='.env.sepolia',run=resolve('.run'),pidFile=join(run,'pids.json')
const PORT=process.env.AGRI_PORT||'3000',PAGE=Number(process.env.AGRI_DEPLOY_PORT||3700),RPC=process.env.SEPOLIA_RPC_URL||'https://ethereum-sepolia-rpc.publicnode.com'
const EXPLORER='https://sepolia.etherscan.io',args=process.argv.slice(2),say=m=>console.log('[SEPOLIA] '+m)
fs.mkdirSync(run,{recursive:true})
const readEnv=()=>fs.existsSync(ENV)?Object.fromEntries(fs.readFileSync(ENV,'utf8').split(/\r?\n/).map(l=>l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map(m=>[m[1],m[2]])):{}
const savedKey=()=>process.env.PINATA_JWT||readEnv().PINATA_JWT||''
function saveKey(jwt){
 if(!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(jwt))throw Error('Chuỗi vừa dán không phải JWT. Trên Pinata hãy chép ô "JWT", không phải "API Key" hay "API Secret".')
 fs.writeFileSync(ENV,'PINATA_JWT='+jwt+'\n',{mode:0o600});say('Đã lưu khóa Pinata trong '+ENV+' (git bỏ qua tệp này).')
}
const artifact=()=>JSON.parse(fs.readFileSync('artifacts/contracts/AgriChain.sol/AgriChain.json','utf8'))
// Everything is re-read from the chain: the page only supplies a transaction hash.
async function record(hash){
 const p=new JsonRpcProvider(RPC),{abi,bytecode,deployedBytecode}=artifact()
 if(Number((await p.getNetwork()).chainId)!==CHAIN)throw Error('RPC không phải Sepolia.')
 let r,tx;for(let i=0;i<40&&!(r&&tx);i++){r=await p.getTransactionReceipt(hash);tx=await p.getTransaction(hash);if(!(r&&tx))await new Promise(x=>setTimeout(x,1500))}
 if(!r||!tx||r.status!==1||!r.contractAddress)throw Error('Không tìm thấy giao dịch triển khai thành công.')
 if(await p.getCode(r.contractAddress)!==deployedBytecode||!tx.data.startsWith(bytecode))throw Error('Mã hợp đồng trên chuỗi không khớp với mã nguồn trong máy.')
 const encoded='0x'+tx.data.slice(bytecode.length),[producer,carrier,retailer,inspector]=AbiCoder.defaultAbiCoder().decode(new Interface(abi).deploy.inputs,encoded)
 const dep={address:r.contractAddress,chain:CHAIN,roles:[inspector,producer,carrier,retailer,tx.from],startBlock:r.blockNumber,deployTx:hash,constructorArguments:encoded.slice(2),abi}
 fs.writeFileSync(FILE,JSON.stringify(dep,null,2)+'\n');p.destroy();return dep
}
function verifyInput(){ // the file Etherscan asks for under "Solidity (Standard-Json-Input)"
 const {buildInfo}=JSON.parse(fs.readFileSync('artifacts/contracts/AgriChain.sol/AgriChain.dbg.json','utf8'))
 fs.writeFileSync(join(run,'etherscan-input.json'),JSON.stringify(JSON.parse(fs.readFileSync(resolve('artifacts/contracts/AgriChain.sol',buildInfo),'utf8')).input))
}
// Virtual adapters (WSL, Hyper-V, VirtualBox, VPN...) also have private addresses that a phone cannot reach: skip them, prefer Wi-Fi.
function lan(nets=os.networkInterfaces()){
 const found=Object.entries(nets).filter(([n])=>!/vethernet|wsl|hyper-v|virtual|vmware|vmnet|vbox|docker|^br-|tailscale|zerotier|vpn|loopback|^(tun|tap)/i.test(n))
  .flatMap(([n,l])=>l.filter(a=>a.family==='IPv4'&&!a.internal&&/^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(a.address)).map(a=>({n,ip:a.address})))
 return (found.find(x=>/wi-?fi|wlan|wlp|wireless/i.test(x.n))||found[0])?.ip
}
async function startApp(dep,jwt){
 const pids=fs.existsSync(pidFile)?JSON.parse(fs.readFileSync(pidFile,'utf8')):{}
 if(pids.next){if(ours(pids.next)){say('Dừng bản web đang chạy trên máy.');stopTree(pids.next)}delete pids.next}
 if(await fetch('http://127.0.0.1:'+PORT+'/').then(()=>true,()=>false)){await new Promise(r=>setTimeout(r,2000));if(await fetch('http://127.0.0.1:'+PORT+'/').then(()=>true,()=>false))throw Error('Cổng '+PORT+' đang bận. Chạy npm run stop-all rồi thử lại.')}
 if(fs.existsSync('deployment.json')&&JSON.parse(fs.readFileSync('deployment.json','utf8')).chain===31337)fs.copyFileSync('deployment.json',join(run,'deployment-local.json'))
 fs.copyFileSync(FILE,'deployment.json')
 const wifi=args.includes('--lan'),ip=wifi&&lan();if(wifi&&!ip)throw Error('Không tìm thấy địa chỉ Wi-Fi của máy.')
 const local='http://localhost:'+PORT,origin=ip?'http://'+ip+':'+PORT:local
 const env={...process.env,NEXT_TELEMETRY_DISABLED:'1',RPC_URL:RPC,AGRI_STORAGE:'pinata',NEXT_PUBLIC_AGRI_STORAGE:'pinata',NEXT_PUBLIC_QR_ORIGIN:origin,START_BLOCK:String(dep.startBlock),PINATA_JWT:jwt};delete env.DEPLOY_KEY
 const next=require.resolve('next/dist/bin/next'),b=spawnSync(process.execPath,[next,'build'],{env,stdio:'inherit',windowsHide:true});if(b.status!==0)throw Error('Không build được ứng dụng web.')
 const log=fs.openSync(join(run,'next.log'),'a'),child=spawn(process.execPath,[next,'start','-H',ip?'0.0.0.0':'127.0.0.1','-p',PORT],{env,detached:true,stdio:['ignore',log,log],windowsHide:true});child.unref()
 pids.next=child.pid;fs.writeFileSync(pidFile,JSON.stringify(pids,null,2))
 for(let i=0;i<80;i++){if(await fetch('http://127.0.0.1:'+PORT+'/').then(r=>r.ok,()=>false)){say('Hợp đồng: '+EXPLORER+'/address/'+dep.address);say('Ứng dụng: '+local+(ip?'   ·   điện thoại cùng Wi-Fi: '+origin:''));return local}await new Promise(r=>setTimeout(r,500))}
 throw Error('Ứng dụng web không khởi động, xem .run/next.log')
}
function openBrowser(url){if(process.env.AGRI_NO_OPEN)return;const [c,a]=process.platform==='win32'?['cmd',['/c','start','',url]]:process.platform==='darwin'?['open',[url]]:['xdg-open',[url]];spawn(c,a,{detached:true,stdio:'ignore',windowsHide:true}).on('error',()=>{}).unref()}
function deployPage(){
 const token=crypto.randomBytes(16).toString('hex'),state={},{abi,bytecode}=artifact()
 const files={'/':['scripts/sepolia/index.html','text/html; charset=utf-8'],'/page.js':['scripts/sepolia/page.js','text/javascript; charset=utf-8'],'/ethers.js':['node_modules/ethers/dist/ethers.umd.min.js','text/javascript; charset=utf-8']}
 const server=http.createServer(async(q,s)=>{
  const send=(code,body)=>{s.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});s.end(JSON.stringify(body))}
  if(!['localhost:'+PAGE,'127.0.0.1:'+PAGE].includes(q.headers.host))return send(403,{error:'host'})
  if(q.method==='GET'&&files[q.url]){const [f,t]=files[q.url];s.writeHead(200,{'Content-Type':t,'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'});return s.end(fs.readFileSync(f))}
  if(q.method==='GET'&&q.url==='/info')return send(200,{abi,bytecode,token,key:!!savedKey()})
  if(q.method==='GET'&&q.url==='/status')return send(200,state)
  if(q.method==='POST'&&q.url==='/key'&&q.headers['x-agri-token']===token){
   let body='';for await(const c of q){body+=c;if(body.length>4000)return send(413,{error:'size'})}
   try{saveKey(String(JSON.parse(body).jwt||'').trim());return send(200,{ok:true})}catch(e){return send(400,{error:e.message})}
  }
  if(q.method==='POST'&&q.url==='/deployed'&&q.headers['x-agri-token']===token){
   let body='';for await(const c of q){body+=c;if(body.length>2000)return send(413,{error:'size'})}
   try{
    const {hash}=JSON.parse(body);if(!/^0x[0-9a-f]{64}$/i.test(hash))throw Error('Mã giao dịch không hợp lệ.')
    const dep=await record(hash);state.address=dep.address;send(200,{address:dep.address,explorer:EXPLORER+'/address/'+dep.address})
    startApp(dep,savedKey()).then(url=>{state.url=url;say('Xong. Giữ cửa sổ này mở cho tới khi chia ETH xong, rồi bấm Ctrl+C. Ứng dụng vẫn chạy.')},e=>{state.error=e.message;console.error('[SEPOLIA] LỖI: '+e.message)})
   }catch(e){send(400,{error:e.message})}
   return
  }
  send(404,{error:'not found'})
 }).on('error',e=>{console.error('[SEPOLIA] LỖI: '+e.message);process.exit(1)}).listen(PAGE,'127.0.0.1',()=>{const url='http://localhost:'+PAGE;say('Mở '+url+' trong trình duyệt có MetaMask.');openBrowser(url)})
}
module.exports={lan}
if(require.main===module)(async()=>{
 const c=spawnSync(process.execPath,[require.resolve('hardhat/internal/cli/cli.js'),'compile'],{stdio:'inherit',windowsHide:true});if(c.status!==0)throw Error('Không biên dịch được hợp đồng.')
 verifyInput()
 if(fs.existsSync(FILE)&&!args.includes('--new')&&savedKey()){say('Dùng hợp đồng đã triển khai trong '+FILE+' (thêm --new để triển khai mới).');openBrowser(await startApp(JSON.parse(fs.readFileSync(FILE,'utf8')),savedKey()));return}
 deployPage()
})().catch(e=>{console.error('[SEPOLIA] LỖI: '+e.message);process.exitCode=1})
