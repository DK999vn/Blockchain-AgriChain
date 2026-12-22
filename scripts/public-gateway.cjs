// One public entrance (port 3600) for a tunnel: /rpc -> Hardhat 8545 (read + signed-transaction methods only), everything else -> Next on 3000.
// Why a gateway: the Hardhat node also answers hardhat_* / evm_* / eth_sendTransaction-for-any-account, so exposing 8545 directly would let
// any visitor impersonate the administrator. Only the wallet methods listed below are forwarded; the rest get a JSON-RPC error.
const http=require('node:http')
const PORT=Number(process.env.GATEWAY_PORT||3600),WEB=Number(process.env.AGRI_PORT||3000),RPC=Number(process.env.RPC_PORT||8545)
const ALLOW=new Set(['eth_chainId','net_version','web3_clientVersion','eth_blockNumber','eth_call','eth_estimateGas','eth_gasPrice','eth_maxPriorityFeePerGas','eth_feeHistory','eth_getBalance','eth_getCode','eth_getStorageAt','eth_getLogs','eth_getBlockByNumber','eth_getBlockByHash','eth_getBlockReceipts','eth_getTransactionByHash','eth_getTransactionReceipt','eth_getTransactionCount','eth_sendRawTransaction','eth_getBlockTransactionCountByNumber','eth_syncing'])
const MAX_BODY=200_000,MAX_BATCH=50,LIMIT=900  // requests per minute per visitor on /rpc
const hits=new Map();setInterval(()=>hits.clear(),60_000).unref()
const who=req=>String(req.headers['cf-connecting-ip']||req.socket.remoteAddress)
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type','Access-Control-Max-Age':'600'}
const send=(res,code,obj,extra={})=>{res.writeHead(code,{'Content-Type':'application/json',...cors,...extra});res.end(JSON.stringify(obj))}
const deny=(id,method)=>({jsonrpc:'2.0',id:id??null,error:{code:-32601,message:'Method not allowed on the public gateway: '+String(method).slice(0,40)}})
function forwardRpc(body,res){
 const r=http.request({host:'127.0.0.1',port:RPC,method:'POST',path:'/',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}},up=>{
  res.writeHead(up.statusCode||502,{'Content-Type':'application/json',...cors});up.pipe(res)})
 r.on('error',()=>send(res,502,{jsonrpc:'2.0',id:null,error:{code:-32000,message:'chain not reachable'}}))
 r.end(body)
}
function handleRpc(req,res){
 if(req.method==='OPTIONS'){res.writeHead(204,cors);return res.end()}
 if(req.method!=='POST')return send(res,405,{error:'POST only'})
 const k=who(req),n=(hits.get(k)||0)+1;hits.set(k,n)
 if(n>LIMIT)return send(res,429,{jsonrpc:'2.0',id:null,error:{code:-32005,message:'rate limit'}},{'Retry-After':'30'})
 let size=0;const chunks=[]
 req.on('data',c=>{size+=c.length;if(size>MAX_BODY){send(res,413,{error:'too large'});req.destroy()}else chunks.push(c)})
 req.on('end',()=>{
  if(size>MAX_BODY)return
  let msg;try{msg=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{return send(res,400,{jsonrpc:'2.0',id:null,error:{code:-32700,message:'parse error'}})}
  const list=Array.isArray(msg)?msg:[msg]
  if(!list.length||list.length>MAX_BATCH)return send(res,400,{jsonrpc:'2.0',id:null,error:{code:-32600,message:'bad batch'}})
  const bad=list.find(m=>!m||typeof m.method!=='string'||!ALLOW.has(m.method))
  if(bad)return send(res,200,Array.isArray(msg)?list.map(m=>m&&ALLOW.has(m.method)?null:deny(m&&m.id,m&&m.method)).filter(Boolean):deny(bad&&bad.id,bad&&bad.method))
  forwardRpc(JSON.stringify(msg),res)
 })
}
function handleWeb(req,res){
 const headers={...req.headers}
 // The document upload endpoint only trusts same-origin requests from a local host. Check the PUBLIC origin here, then present it as local.
 if(['POST','GET'].includes(req.method)&&req.url.split('?')[0]==='/api/documents'){
  const host=req.headers.host,origin=req.headers.origin
  // POST must come from the public origin itself; GET (signing challenge) has no origin header.
  if(!host||req.method==='POST'&&origin!=='https://'+host&&origin!=='http://'+host)return send(res,403,{error:'forbidden'})
  headers.host='127.0.0.1:'+WEB;if(req.method==='POST')headers.origin='http://127.0.0.1:'+WEB
 }
 const r=http.request({host:'127.0.0.1',port:WEB,method:req.method,path:req.url,headers},up=>{res.writeHead(up.statusCode||502,up.headers);up.pipe(res)})
 r.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end('web app not reachable')})
 req.pipe(r)
}
const server=http.createServer((req,res)=>{
 if(req.url.split('?')[0]==='/rpc')return handleRpc(req,res)
 handleWeb(req,res)
})
server.headersTimeout=15_000;server.requestTimeout=60_000
module.exports={server,ALLOW}
if(require.main===module)server.listen(PORT,'127.0.0.1',()=>console.log('[gateway] http://127.0.0.1:'+PORT+'  /rpc -> :'+RPC+' (allow-listed methods), rest -> :'+WEB))
