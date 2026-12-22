const assert=require('node:assert/strict')
const {ethers}=require('hardhat')
// Property and fuzz tests with a seeded generator: the same seed always replays the same inputs.
// Set FUZZ_SEED to explore other sequences, FUZZ_RUNS to change the amount of work.
const seed=Number(process.env.FUZZ_SEED||20261222),runs=Number(process.env.FUZZ_RUNS||1)
console.log('      fuzz seed',seed,'runs',runs)
const prng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const rand=prng(seed)
const int=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1))
const pick=a=>a[int(0,a.length-1)]
const States=['Missing','Pending','Approved','Rejected','Compromised','Sold','Recalled']
describe('AgriChain fuzz and properties',function(){
 this.timeout(300000)
 let admin,p,c,r,a,other,b
 const doc=ethers.id('doc'),cid='bafy'+'a'.repeat(52)
 const ok=async f=>{try{const t=await f();await t.wait();return true}catch{return false}}
 beforeEach(async()=>{
  ;[admin,p,c,r,a,other]=await ethers.getSigners()
  b=await ethers.deployContract('AgriChain',[p.address,c.address,r.address,a.address])
 })

 it('register accepts exactly the valid profiles (random boundary inputs)',async()=>{
  const now=(await ethers.provider.getBlock('latest')).timestamp
  const alphabet='ABCXYZ019-'.split(''),bad='abc_ /!é'.split('')
  let accepted=0,refused=0;const seen=new Set()
  for(let i=0;i<60*runs;i++){
   const idChars=Array.from({length:rand()<0.9?int(1,10):int(0,34)},()=>rand()<0.97?pick(alphabet):pick(bad))
   const id=idChars.join('')
   const mix=(good,bad)=>rand()<0.92?good():pick(bad)
   const grams=mix(()=>pick([1,int(1,1e9)]),[0]),harvested=mix(()=>pick([now,now-int(1,1e7)]),[0,now+1e6])
   const lat=mix(()=>pick([-90000000,90000000,0,int(-9e7,9e7)]),[-90000001,90000001]),lng=mix(()=>pick([-180000000,180000000,0,int(-1.8e8,1.8e8)]),[-180000001,180000001])
   const document=mix(()=>doc,[ethers.ZeroHash]),cidText=mix(()=>pick([cid,'c'.repeat(20),'c'.repeat(100)]),['short','c'.repeat(101)])
   const digest=mix(()=>ethers.id('m'+i),[ethers.ZeroHash])
   const valid=grams>0&&harvested>0&&harvested<=now&&lat>=-9e7&&lat<=9e7&&lng>=-1.8e8&&lng<=1.8e8&&document!==ethers.ZeroHash
    &&cidText.length>=20&&cidText.length<=100&&id.length>0&&id.length<=32&&/^[A-Z0-9-]+$/.test(id)&&digest!==ethers.ZeroHash&&!seen.has(id)
   const done=await ok(()=>b.connect(p).register(id,digest,cidText,[grams,harvested,lat,lng,document]))
   assert.equal(done,valid,`id=${JSON.stringify(id)} grams=${grams} harvested=${harvested-now} lat=${lat} lng=${lng} cid=${cidText.length} digest0=${digest===ethers.ZeroHash} doc0=${document===ethers.ZeroHash}`)
   if(done)seen.add(id)
   done?accepted++:refused++
  }
  assert.ok(accepted>0&&refused>0,'generator must hit both outcomes')
  await b.ids(accepted-1);await assert.rejects(b.ids(accepted))
 })

 it('measure locks a batch exactly when a reading leaves the limits',async()=>{
  const h=ethers.id('sample')
  let locked=0,fine=0
  for(let i=0;i<50*runs;i++){
   const id='M-'+i
   await b.connect(p).register(id,h,cid,[1000,1600000000,12000000,108000000,doc])
   await b.connect(a).approveQuality(id,h)
   await b.connect(p).initiateHandover(id,c.address,ethers.id('code-'+i));await b.connect(c).confirmHandover(id,'code-'+i)
   const t=pick([149,150,250,251,int(-1100,1100)]),rh=pick([0,650,651,1000,1001,int(0,1100)]),bean=pick([0,125,126,1000,1001,int(0,1100)])
   const legal=t>=-1000&&t<=1000&&rh<=1000&&bean<=1000
   const done=await ok(()=>b.connect(c).measure(id,t,rh,bean))
   assert.equal(done,legal,`t=${t} rh=${rh} bean=${bean}`)
   if(!legal)continue
   const bad=t<150||t>250||rh>650||bean>125
   const state=States[Number((await b.get(id)).state)]
   assert.equal(state,bad?'Compromised':'Approved',`t=${t} rh=${rh} bean=${bean}`)
   bad?locked++:fine++
  }
  assert.ok(locked>0&&fine>0,'generator must hit both outcomes')
 })

 it('random walk: invariants hold after every step (terminal states, immutability, no outsider access)',async()=>{
  const signers=[admin,p,c,r,a,other],pool=['W-1','W-2','W-3','W-4']
  const hash=Object.fromEntries(pool.map(id=>[id,ethers.id('meta-'+id)]))
  const visited=new Set()
  const snapshot=async()=>Object.fromEntries(await Promise.all(pool.map(async id=>{const x=await b.get(id);return [id,{state:States[Number(x.state)],producer:x.producer,digest:x.metadataHash,cid:x.cid,owner:x.owner,proof:x.proof.toString()}]})))
  let steps=0
  for(let episode=0;episode<8;episode++){
   b=await ethers.deployContract('AgriChain',[p.address,c.address,r.address,a.address])
   const first={},usedSecrets=new Set(),lastSecret={}
   let registered=0,before=await snapshot()
   for(let step=0;step<90*runs;step++,steps++){
    const action=rand()<0.015?'recall':pick(['register','register','approve','approve','approveWrong','reject','initiate','initiate','confirm','confirm','cancel','measure','measure','measureBad','sell','sell']),id=pick(pool)
    const rightActor={register:[p],approve:[a],approveWrong:[a],reject:[a],initiate:[p,c],confirm:[c,r],cancel:[p,c],measure:[c,r],measureBad:[c,r],sell:[r],recall:[p,a]}[action]
    const who=rand()<0.85?pick(rightActor):pick(signers)
    const s=b.connect(who),secret=rand()<0.8&&lastSecret[id]?lastSecret[id]:'code-'+int(0,40)
    const calls={
     register:()=>s.register(id,hash[id],cid,[1000,1600000000,12000000,108000000,doc]),
     approve:()=>s.approveQuality(id,hash[id]),
     approveWrong:()=>s.approveQuality(id,ethers.id('other')),
     reject:()=>s.rejectQuality(id,'bad lot'),
     initiate:()=>s.initiateHandover(id,(rand()<0.85?(who===p?c:r):pick([c,r,p,other])).address,ethers.id(secret)),
     confirm:()=>s.confirmHandover(id,secret),
     cancel:()=>s.cancelHandover(id),
     measure:()=>s.measure(id,200,600,100),
     measureBad:()=>s.measure(id,300,600,100),
     sell:()=>s.sell(id),
     recall:()=>s.recallBatch(id,'recall now')
    }
    const done=await ok(calls[action])
    const after=await snapshot()
    if(who===other||who===admin)assert.equal(done,false,`outsider/admin succeeded: ${action}`)
    if(action==='register'&&done)registered++
    if(action==='initiate'&&done){assert.ok(!usedSecrets.has(secret),'secret reused');usedSecrets.add(secret);lastSecret[id]=secret}
    for(const k of pool){
     const was=before[k],now=after[k];visited.add(now.state)
     if(was.state!=='Missing')assert.notEqual(now.state,'Missing',k+' went back to Missing')
     if(was.state==='Recalled')assert.equal(now.state,'Recalled',k+' left Recalled')
     if(was.state==='Rejected')assert.ok(['Rejected','Recalled'].includes(now.state),k+' Rejected -> '+now.state)
     if(was.state==='Sold')assert.ok(['Sold','Recalled'].includes(now.state),k+' Sold -> '+now.state)
     if(was.state==='Compromised')assert.ok(['Compromised','Recalled'].includes(now.state),k+' Compromised -> '+now.state)
     if(now.state!=='Missing'){
      first[k]??={producer:now.producer,digest:now.digest,cid:now.cid,proof:now.proof}
      assert.deepEqual({producer:now.producer,digest:now.digest,cid:now.cid,proof:now.proof},first[k],k+' immutable data changed')
     }
    }
    before=after
   }
   let n=0;for(;;){try{await b.ids(n);n++}catch{break}}
   assert.equal(n,registered,'ids length must equal successful registrations')
  }
  for(const s of ['Pending','Approved','Recalled'])assert.ok(visited.has(s),'walk never reached '+s)
  console.log('      random walk:',steps,'steps in 8 episodes, states reached:',[...visited].filter(x=>x!=='Missing').join(', '))
 })

 it('events: addresses are indexed, filterable and still decode by name',async()=>{
  const h=ethers.id('ev')
  await b.connect(p).register('E-1',h,cid,[1000,1600000000,12000000,108000000,doc])
  await b.connect(a).approveQuality('E-1',h)
  await b.connect(p).initiateHandover('E-1',c.address,ethers.id('code-999'))
  const byProducer=await b.queryFilter(b.filters.History(null,null,p.address))
  assert.deepEqual(byProducer.map(e=>e.args.action),['register','initiateHandover'])
  assert.equal(byProducer[0].args.actor,p.address)
  const dest=await b.queryFilter(b.filters.Destination(null,c.address,p.address))
  assert.equal(dest.length,1);assert.equal(dest[0].args.id,'E-1')
  await b.createOrg('Org X')
  const org=await b.queryFilter(b.filters.Organization(null,null,admin.address))
  assert.equal(org.at(-1).args.org,'Org X')
  assert.equal((await b.queryFilter('*')).every(e=>e.args!==undefined),true)
 })
})
