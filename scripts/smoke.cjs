const assert=require('node:assert/strict')
const {Contract,JsonRpcProvider,id}=require('ethers')
const {signedPost}=require('./signed-upload.cjs')
const cfg=require('../deployment.json')
const url='http://127.0.0.1:'+(process.env.AGRI_PORT||3000)
const rpc=new JsonRpcProvider('http://127.0.0.1:8545',{chainId:31337,name:'hardhat'},{cacheTimeout:-1})
async function main(){
 assert.equal(cfg.chain,31337)
 assert.equal((await rpc.getNetwork()).chainId,31337n)
 const [inspector,farm,carrier,shop,admin]=await Promise.all(cfg.roles.map(async a=>new Contract(cfg.address,cfg.abi,await rpc.getSigner(a))))
 const receipts=[]
 const tx=async p=>{
  const sent=await p
  const r=await sent.wait()
  assert.equal(r.status,1)
  const confirmed=await rpc.getTransactionReceipt(r.hash)
  assert.equal(confirmed.blockNumber,r.blockNumber)
  const decoded=admin.interface.parseTransaction({data:sent.data})
  receipts.push({action:decoded.name,subject:String(decoded.args[0]),wallet:r.from,block:r.blockNumber,hash:r.hash,gasUsed:String(r.gasUsed)})
  return r.hash
 }
 const stamp=Date.now().toString(36).toUpperCase()
 // A fresh address every run: a persistent chain remembers earlier organizations, and a wallet may only return to its own.
 const extra={address:require('ethers').Wallet.createRandom().address}
 const org='Fleet '+stamp
 await tx(admin.createOrg(org))
 await tx(admin.assign(extra.address,3,org))
 assert.equal(await admin.role(extra.address),3n)
 await tx(admin.setOrg(org,false))
 assert.equal(await admin.role(extra.address),0n)
 await tx(admin.setOrg(org,true))
 assert.equal(await admin.role(extra.address),3n)
 const doc='data:application/pdf;base64,'+require('fs').readFileSync('public/DEMO.pdf').toString('base64')
 for(const suffix of ['SALE','LOCK','READY','WAIT','REJECT','TRANSIT','SOLD','APPROVED']){
  const key='DL-'+stamp+'-'+suffix
  const m={id:key,area:'Cư M’gar',variety:'Robusta (mẫu)',weight:'100',date:'2026-01-01',lat:'12.68',lng:'108.05',farm:'Farm 01',kind:'COA',mime:'application/pdf',doc,sample:true}
  const body=JSON.stringify(m)
  const upload=await signedPost(url,await rpc.getSigner(cfg.roles[1]),body)
  assert.equal(upload.status,200,'Kubo upload '+upload.status)
  const {cid,digest}=await upload.json()
  assert.equal(digest,id(body))
  await tx(farm.register(key,digest,cid,[100000,Date.parse(m.date)/1000,12680000,108050000,id(doc)]))
  async function read(state){
   const r=await fetch(url+'/api/batches?id='+key)
   assert.equal(r.status,200)
   const [b]=await r.json()
   assert.equal(b.id,key);assert.equal(b.state,state);assert.equal(b.match,true);assert.deepEqual(b.meta,m)
   return b
  }
  await read(1)
  if(suffix==='WAIT')continue
  if(suffix==='REJECT'){await tx(inspector.rejectQuality(key,'Mẫu không đạt'));await read(3);continue}
  await tx(inspector.approveQuality(key,digest))
  if(suffix==='APPROVED'){await read(2);continue}
  async function send(from,to,i){
   const code=key+'-TEST-'+i
   await tx(from.initiateHandover(key,cfg.roles[i],id(code)))
   await assert.rejects(to.confirmHandover.staticCall(key,'wrong'))
   await tx(to.confirmHandover(key,code))
  }
  await send(farm,carrier,2)
  await tx(carrier.measure(key,210,suffix==='LOCK'?651:620,115))
  if(suffix==='TRANSIT'){assert.equal((await read(2)).owner,'carrier');continue}
  if(suffix==='LOCK'){
   await read(4)
   await assert.rejects(carrier.initiateHandover.staticCall(key,cfg.roles[3],id(key)))
   continue
  }
  await send(carrier,shop,3)
  await tx(shop.measure(key,220,600,110))
  assert.equal((await read(2)).owner,'retailer')
  assert.equal((await fetch(url+'/verify/'+key)).status,200)
  if(suffix==='READY')continue
  await tx(shop.sell(key));await read(5)
  if(suffix==='SOLD')continue
  const recall=await tx(inspector.recallBatch(key,'Thu hồi thử nghiệm'))
  const result=await read(6)
  assert.equal(result.history[0].tx,recall)
  assert.equal(result.history[0].note,'Thu hồi thử nghiệm')
 }
 const fs=require('node:fs')
 fs.mkdirSync('evidence',{recursive:true})
 fs.writeFileSync('evidence/receipts.json',JSON.stringify({chain:cfg.chain,address:cfg.address,stamp,receipts},null,2))
 console.log('PASS Hardhat + Next HTTP + Kubo + recall')
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>rpc.destroy())

