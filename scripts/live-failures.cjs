// Failure-path checks against the REAL running stack (Hardhat 8545, Next, Kubo). No mocks.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {Contract,JsonRpcProvider,id}=require('ethers')
const {signedPost}=require('./signed-upload.cjs')
const cfg=require('../deployment.json')
const url='http://127.0.0.1:'+(process.env.AGRI_PORT||3000)
const rpc=new JsonRpcProvider('http://127.0.0.1:8545',{chainId:31337,name:'hardhat'},{cacheTimeout:-1})
const results=[]
const ok=(name,detail='')=>{results.push({name,ok:true,detail});console.log('PASS',name,detail)}
let uploader
const post=async(body,origin=url)=>signedPost(url,uploader||(uploader=await rpc.getSigner(cfg.roles[1])),body,{origin})
async function revert(name,p){
 try{await p;assert.fail('did not revert')}catch(e){
  if(e.code==='ERR_ASSERTION')throw Error(name+': expected revert but succeeded')
  ok(name,'reverted '+(e.revert?.name||e.data||e.shortMessage||'').toString().slice(0,60))
 }
}
async function main(){
 const [inspector,farm,carrier,shop,admin]=await Promise.all(cfg.roles.map(async a=>new Contract(cfg.address,cfg.abi,await rpc.getSigner(a))))
 const stamp=Date.now().toString(36).toUpperCase()
 const key='FAIL-'+stamp
 const doc='data:application/pdf;base64,'+fs.readFileSync('public/DEMO.pdf').toString('base64')
 const m={id:key,area:'Cư M’gar',variety:'Robusta (mẫu)',weight:'100',date:'2026-01-01',lat:'12.68',lng:'108.05',farm:'Farm 01',kind:'COA',mime:'application/pdf',doc,sample:true}
 const body=JSON.stringify(m)
 const up=await post(body);assert.equal(up.status,200)
 const {cid,digest}=await up.json()
 const proof=[100000,Date.parse(m.date)/1000,12680000,108050000,id(doc)]
 // roles and validation, enforced inside the contract
 await revert('carrier cannot register',carrier.register.staticCall(key,digest,cid,proof))
 await revert('inspector cannot register',inspector.register.staticCall(key,digest,cid,proof))
 await revert('zero weight rejected',farm.register.staticCall(key,digest,cid,[0,proof[1],proof[2],proof[3],proof[4]]))
 await revert('latitude out of range rejected',farm.register.staticCall(key,digest,cid,[proof[0],proof[1],91000000,proof[3],proof[4]]))
 await revert('lowercase batch id rejected',farm.register.staticCall('bad id',digest,cid,proof))
 await (await farm.register(key,digest,cid,proof)).wait()
 await revert('duplicate batch id rejected',farm.register.staticCall(key,digest,cid,proof))
 await revert('producer cannot approve quality',farm.approveQuality.staticCall(key,digest))
 await revert('inspector approve with wrong hash rejected',inspector.approveQuality.staticCall(key,id('other')))
 await revert('handover blocked before approval',farm.initiateHandover.staticCall(key,cfg.roles[2],id('secret-1')))
 await (await inspector.approveQuality(key,digest)).wait()
 await revert('cannot approve twice (state order)',inspector.approveQuality.staticCall(key,digest))
 await revert('retailer cannot sell batch it does not own',shop.sell.staticCall(key))
 await revert('producer cannot hand over straight to retailer',farm.initiateHandover.staticCall(key,cfg.roles[3],id('secret-2')))
 await (await farm.initiateHandover(key,cfg.roles[2],id('code-ok-'+stamp))).wait()
 await revert('wrong confirmation code rejected',carrier.confirmHandover.staticCall(key,'wrong-code'))
 await revert('non-recipient cannot confirm',shop.confirmHandover.staticCall(key,'code-ok-'+stamp))
 await revert('handover code cannot be reused',(async()=>{await (await farm.cancelHandover(key)).wait();return farm.initiateHandover.staticCall(key,cfg.roles[2],id('code-ok-'+stamp))})())
 await revert('admin cannot approve quality',admin.approveQuality.staticCall(key,digest))
 await revert('non-admin cannot assign roles',farm.assign.staticCall(cfg.roles[2],3,'Transport 01'))
 // off-chain tampering: on-chain digest differs from the stored document
 const k2='TAMP-'+stamp
 const m2={...m,id:k2}
 const up2=await (await post(JSON.stringify(m2))).json()
 await (await farm.register(k2,id('different-content'),up2.cid,proof)).wait()
 const t=(await (await fetch(url+'/api/batches?id='+k2)).json())[0]
 assert.equal(t.match,false);assert.ok(t.issue)
 ok('tampered/mismatched metadata flagged by API','issue='+t.issue)
 // API input and origin checks
 assert.equal((await post(body,'http://evil.example')).status,403);ok('cross-origin upload rejected (403)')
 assert.equal((await fetch(url+'/api/batches?id=bad%20id')).status,400);ok('invalid batch id rejected (400)')
 assert.deepEqual(await (await fetch(url+'/api/batches?id=NOPE-404')).json(),[]);ok('unknown batch returns empty list')
 assert.equal((await post(JSON.stringify({...m,weight:'-1'}))).status,422);ok('invalid metadata rejected (422)')
 // consumer path needs no wallet
 assert.equal((await fetch(url+'/verify/'+key)).status,200);ok('/verify/<id> served without wallet')
 assert.equal((await fetch(url+'/verify/NOT-A-BATCH')).status,200);ok('unknown QR route renders (client shows not found)')
 // IPFS offline: hide the real repository, upload and read must fail loudly, not fall back to fake data
 const repo='.agri-ipfs',hidden='.agri-ipfs.hidden'
 fs.renameSync(repo,hidden)
 try{
  const r=await post(body);assert.equal(r.status,503);ok('IPFS unavailable: upload returns 503')
  const read=(await (await fetch(url+'/api/batches?id='+key+'&x='+Date.now())).json())[0]
  assert.equal(read.match,false);assert.equal(read.meta,null);ok('IPFS unavailable: batch shown as unverified, no fake data','issue='+read.issue)
 }finally{fs.renameSync(hidden,repo)}
 const back=await post(body);assert.equal(back.status,200);assert.equal((await back.json()).cid,cid);ok('IPFS restored: same CID returned (content addressed)')
 fs.writeFileSync('evidence/live-failures.json',JSON.stringify({when:new Date().toISOString(),contract:cfg.address,results},null,2))
 console.log('PASS live failure suite: '+results.length+' checks')
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>rpc.destroy())
