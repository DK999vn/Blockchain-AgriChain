const assert=require('node:assert/strict')
const {ethers}=require('hardhat')
// Extra coverage: every external function is checked for access control, state order, boundaries and events.
describe('AgriChain extra',()=>{
 let admin,p,c,r,a,other,b
 const doc=ethers.id('doc'),h=ethers.id('sample'),cid='bafy'+'a'.repeat(52),k='DL-1'
 const proof=()=>[1000,1600000000,12000000,108000000,doc]
 const rev=async(promise,name)=>{
  try{await promise}catch(e){
   const text=String(e.message)+String(e.shortMessage||'')
   if(name)assert.ok(text.includes(name),'expected '+name+' got '+text.slice(0,160))
   return
  }
  assert.fail('expected revert'+(name?' '+name:''))
 }
 beforeEach(async()=>{
  ;[admin,p,c,r,a,other]=await ethers.getSigners()
  b=await ethers.deployContract('AgriChain',[p.address,c.address,r.address,a.address])
 })
 const register=(id=k)=>b.connect(p).register(id,h,cid,proof())
 const approve=(id=k)=>b.connect(a).approveQuality(id,h)
 async function hand(id,from,to,code){
  await b.connect(from).initiateHandover(id,to.address,ethers.id(code));await b.connect(to).confirmHandover(id,code)
 }
 async function toRetailer(id=k){
  await register(id);await approve(id);await hand(id,p,c,'a-'+id)
  await b.connect(c).measure(id,200,600,100);await hand(id,c,r,'b-'+id)
 }
 describe('deployment',()=>{
  it('sets administrator, immutable constants and initial roles',async()=>{
   assert.equal(await b.administrator(),admin.address)
   assert.equal(await b.MIN_TEMP(),150n);assert.equal(await b.MAX_TEMP(),250n);assert.equal(await b.MAX_RH(),650n);assert.equal(await b.MAX_BEAN(),125n)
   assert.equal(await b.role(admin.address),5n);assert.equal(await b.role(a.address),1n);assert.equal(await b.role(p.address),2n)
   assert.equal(await b.role(c.address),3n);assert.equal(await b.role(r.address),4n);assert.equal(await b.role(other.address),0n)
   assert.equal(await b.organization(p.address),'Farm 01')
  })
  it('rejects a zero address or duplicate wallet at deployment',async()=>{
   await rev(ethers.deployContract('AgriChain',[ethers.ZeroAddress,c.address,r.address,a.address]),'InvalidProfile')
   await rev(ethers.deployContract('AgriChain',[p.address,p.address,r.address,a.address]),'InvalidProfile')
  })
 })
 describe('register',()=>{
  it('stores hash, CID, proof and emits History',async()=>{
   await assert.doesNotReject(register())
   const x=await b.get(k)
   assert.equal(x.metadataHash,h);assert.equal(x.cid,cid);assert.equal(x.state,1n);assert.equal(x.owner,p.address);assert.equal(x.producer,p.address)
   assert.equal(await b.ids(0),k)
   const logs=await b.queryFilter(b.filters.History(),0)
   assert.equal(logs.length,1);assert.equal(logs[0].args.action,'register');assert.equal(logs[0].args.actor,p.address)
  })
  for(const who of ['a','c','r','admin','other'])it('only a producer can register ('+who+' refused)',async()=>{
   const s={a,c,r,admin,other}[who];await rev(b.connect(s).register(k,h,cid,proof()),'InvalidTransition')
  })
  it('validates id, hash, CID and proof fields',async()=>{
   for(const id of ['','bad id','lower','A'.repeat(33),'DL_1','DL 1'])await rev(b.connect(p).register(id,h,cid,proof()))
   await rev(b.connect(p).register(k,ethers.ZeroHash,cid,proof()))
   await rev(b.connect(p).register(k,h,'short',proof()),'InvalidProfile')
   await rev(b.connect(p).register(k,h,'x'.repeat(101),proof()),'InvalidProfile')
   const future=Math.floor(Date.now()/1000)+10*365*24*3600
   const bad=proof();bad[1]=future;await rev(b.connect(p).register(k,h,cid,bad),'InvalidProfile')
   await assert.doesNotReject(b.connect(p).register('A'.repeat(32),h,cid,proof()))
   const edge=proof();edge[2]=90000000;edge[3]=-180000000;await assert.doesNotReject(b.connect(p).register('EDGE',h,cid,edge))
  })
  it('cannot overwrite an existing batch even after recall',async()=>{
   await register();await b.connect(p).recallBatch(k,'x')
   await rev(register(),'InvalidTransition')
  })
 })
 describe('quality gate',()=>{
  beforeEach(register)
  it('approve requires matching hash and Pending state',async()=>{
   await rev(b.connect(a).approveQuality(k,ethers.id('x')),'InvalidTransition')
   await rev(b.connect(a).approveQuality('NOPE',h),'InvalidTransition')
   await approve();assert.equal((await b.get(k)).state,2n)
   await rev(approve(),'InvalidTransition')
  })
  for(const who of ['p','c','r','admin','other'])it('only inspector can approve/reject ('+who+')',async()=>{
   const s={p,c,r,admin,other}[who]
   await rev(b.connect(s).approveQuality(k,h),'InvalidTransition');await rev(b.connect(s).rejectQuality(k,'why'),'InvalidTransition')
  })
  it('reject needs a real reason and blocks circulation',async()=>{
   await rev(b.connect(a).rejectQuality(k,''),'InvalidTransition')
   await rev(b.connect(a).rejectQuality(k,'   '),'InvalidTransition')
   await rev(b.connect(a).rejectQuality(k,'x'.repeat(801)),'InvalidTransition')
   await b.connect(a).rejectQuality(k,'bad lot')
   assert.equal((await b.get(k)).state,3n)
   await rev(b.connect(p).initiateHandover(k,c.address,h),'InvalidTransition')
   await rev(b.connect(a).rejectQuality(k,'again'),'InvalidTransition')
  })
  it('unapproved batch cannot be handed over, measured or sold',async()=>{
   await rev(b.connect(p).initiateHandover(k,c.address,h),'InvalidTransition')
   await rev(b.connect(c).measure(k,200,600,100),'InvalidTransition')
   await rev(b.connect(r).sell(k),'InvalidTransition')
  })
 })
 describe('two-step handover',()=>{
  beforeEach(async()=>{await register();await approve()})
  it('producer may only hand to a carrier, carrier only to a retailer',async()=>{
   await rev(b.connect(p).initiateHandover(k,r.address,h),'Unauthorized')
   await rev(b.connect(p).initiateHandover(k,other.address,h),'Unauthorized')
   await rev(b.connect(p).initiateHandover(k,p.address,h),'Unauthorized')
   await rev(b.connect(p).initiateHandover(k,c.address,ethers.ZeroHash),'InvalidTransition')
  })
  it('only the current owner can initiate; no double pending handover',async()=>{
   await rev(b.connect(c).initiateHandover(k,r.address,h),'InvalidTransition')
   await b.connect(p).initiateHandover(k,c.address,h)
   await rev(b.connect(p).initiateHandover(k,c.address,ethers.id('2')),'InvalidTransition')
  })
  it('code must match, be at least 6 chars, and only the named recipient confirms',async()=>{
   await b.connect(p).initiateHandover(k,c.address,ethers.id('abcdef'))
   await rev(b.connect(c).confirmHandover(k,'wrongg'),'InvalidTransition')
   await rev(b.connect(r).confirmHandover(k,'abcdef'),'InvalidTransition')
   await rev(b.connect(p).confirmHandover(k,'abcdef'),'InvalidTransition')
   await b.connect(c).confirmHandover(k,'abcdef')
   assert.equal((await b.get(k)).owner,c.address);assert.equal((await b.get(k)).recipient,ethers.ZeroAddress)
   await rev(b.connect(c).confirmHandover(k,'abcdef'),'InvalidTransition')
  })
  it('short code cannot be confirmed',async()=>{
   await b.connect(p).initiateHandover(k,c.address,ethers.id('abc'))
   await rev(b.connect(c).confirmHandover(k,'abc'),'InvalidCode')
  })
  it('a handover code can never be reused, even after cancel',async()=>{
   await b.connect(p).initiateHandover(k,c.address,ethers.id('abcdef'))
   await b.connect(p).cancelHandover(k)
   await rev(b.connect(p).initiateHandover(k,c.address,ethers.id('abcdef')),'InvalidCode')
   assert.equal(await b.spent(ethers.id('abcdef')),true)
  })
  it('cancel only by owner while pending',async()=>{
   await rev(b.connect(p).cancelHandover(k),'InvalidTransition')
   await b.connect(p).initiateHandover(k,c.address,h)
   await rev(b.connect(c).cancelHandover(k),'InvalidTransition')
   await rev(b.connect(other).cancelHandover(k),'InvalidTransition')
   await b.connect(p).cancelHandover(k)
  })
  it('emits Destination and History events with actor',async()=>{
   await b.connect(p).initiateHandover(k,c.address,h)
   const d=await b.queryFilter(b.filters.Destination(),0)
   assert.equal(d[0].args.recipient,c.address);assert.equal(d[0].args.actor,p.address)
   const hist=(await b.queryFilter(b.filters.History(),0)).map(e=>e.args.action)
   assert.deepEqual(hist,['register','approveQuality','initiateHandover'])
  })
  it('revoked recipient cannot confirm',async()=>{
   await b.connect(p).initiateHandover(k,c.address,ethers.id('abcdef'))
   await b.connect(admin).revoke(c.address)
   await rev(b.connect(c).confirmHandover(k,'abcdef'),'InvalidCode')
  })
 })
 describe('storage conditions',()=>{
  beforeEach(async()=>{await register();await approve();await hand(k,p,c,'first1')})
  it('values exactly at the limits are safe; one step over locks',async()=>{
   await b.connect(c).measure(k,150,650,125);assert.equal((await b.get(k)).state,2n)
   await b.connect(c).measure(k,250,650,125);assert.equal((await b.get(k)).state,2n)
   await b.connect(c).measure(k,251,0,0);assert.equal((await b.get(k)).state,4n)
  })
  it('rejects non-physical readings',async()=>{
   await rev(b.connect(c).measure(k,1001,0,0),'InvalidProfile')
   await rev(b.connect(c).measure(k,-1001,0,0),'InvalidProfile')
   await rev(b.connect(c).measure(k,200,1001,0),'InvalidProfile')
   await rev(b.connect(c).measure(k,200,0,1001),'InvalidProfile')
  })
  for(const who of ['p','a','r','admin','other'])it('only the holding carrier/retailer measures ('+who+')',async()=>{
   const s={p,a,r,admin,other}[who];await rev(b.connect(s).measure(k,200,600,100),'InvalidTransition')
  })
  it('compromised batch freezes: no measure, handover, confirm or sale, but recall still works',async()=>{
   await b.connect(c).measure(k,200,700,100)
   await rev(b.connect(c).measure(k,200,600,100),'InvalidTransition')
   await rev(b.connect(c).initiateHandover(k,r.address,h),'InvalidTransition')
   await b.connect(a).recallBatch(k,'mold');assert.equal((await b.get(k)).state,6n)
  })
  it('reading is recorded as History with the numbers',async()=>{
   await b.connect(c).measure(k,215,603,111)
   const e=(await b.queryFilter(b.filters.History(),0)).at(-1)
   assert.equal(e.args.action,'measure');assert.equal(e.args.temp,215n);assert.equal(e.args.rh,603n);assert.equal(e.args.bean,111n)
  })
  it('carrier needs a fresh reading for each custody leg',async()=>{
   await rev(b.connect(c).initiateHandover(k,r.address,h),'InspectionRequired')
   await b.connect(c).measure(k,200,600,100)
   await b.connect(c).initiateHandover(k,r.address,h)
  })
 })
 describe('retail and recall',()=>{
  it('retailer must measure then sell; only the holder sells; cannot sell twice',async()=>{
   await toRetailer()
   await rev(b.connect(r).sell(k),'InspectionRequired')
   await b.connect(r).measure(k,200,600,100)
   for(const s of [p,c,a,admin,other])await rev(b.connect(s).sell(k),'InvalidTransition')
   await b.connect(r).sell(k);assert.equal((await b.get(k)).state,5n)
   await rev(b.connect(r).sell(k),'InvalidTransition')
   await rev(b.connect(r).measure(k,200,600,100),'InvalidTransition')
  })
  it('recall: only inspector or the producer of that batch, with a reason, once',async()=>{
   await register();await register('DL-2')
   for(const s of [c,r,admin,other])await rev(b.connect(s).recallBatch(k,'why'),'InvalidTransition')
   await rev(b.connect(p).recallBatch(k,''),'InvalidTransition')
   await rev(b.connect(p).recallBatch('NOPE','why'),'InvalidTransition')
   await b.connect(a).recallBatch(k,'tainted')
   await rev(b.connect(a).recallBatch(k,'again'),'InvalidTransition')
   assert.equal((await b.get(k)).state,6n)
   await b.connect(p).recallBatch('DL-2','mine')
  })
  it('a different producer cannot recall someone elses batch',async()=>{
   await register();await b.connect(admin).createOrg('Farm 02');await b.connect(admin).assign(other.address,2,'Farm 02')
   await rev(b.connect(other).recallBatch(k,'not mine'),'InvalidTransition')
  })
  it('recalled batch stays frozen: nothing can move it',async()=>{
   await toRetailer();await b.connect(r).measure(k,200,600,100);await b.connect(p).recallBatch(k,'stop')
   await rev(b.connect(r).sell(k),'InvalidTransition');await rev(b.connect(r).measure(k,200,600,100),'InvalidTransition')
   await rev(approve(),'InvalidTransition')
  })
  it('recall clears a pending handover',async()=>{
   await register();await approve();await b.connect(p).initiateHandover(k,c.address,ethers.id('abcdef'))
   await b.connect(a).recallBatch(k,'stop')
   assert.equal((await b.get(k)).recipient,ethers.ZeroAddress)
  })
 })
 describe('membership and organizations',()=>{
  it('only the administrator manages organizations and roles',async()=>{
   for(const s of [p,c,r,a,other]){
    await rev(b.connect(s).createOrg('Z'),'Unauthorized');await rev(b.connect(s).setOrg('Lab',false),'Unauthorized')
    await rev(b.connect(s).assign(other.address,3,'Transport 01'),'Unauthorized');await rev(b.connect(s).revoke(c.address),'Unauthorized')
   }
  })
  it('organization names are validated and unique',async()=>{
   await rev(b.createOrg(''),'InvalidProfile');await rev(b.createOrg(' lead'),'InvalidProfile');await rev(b.createOrg('trail '),'InvalidProfile')
   await rev(b.createOrg('x'.repeat(121)),'InvalidProfile');await rev(b.createOrg('Lab'),'InvalidProfile')
   await b.createOrg('Org 9');assert.equal(await b.knownOrg('Org 9'),true);assert.equal(await b.enabledOrg('Org 9'),true)
  })
  it('setOrg needs a known org and a real change; AgriChain org is protected',async()=>{
   await rev(b.setOrg('Ghost',false),'InvalidTransition');await rev(b.setOrg('Lab',true),'InvalidTransition')
   await rev(b.setOrg('AgriChain',false),'Unauthorized')
   await b.setOrg('Lab',false);assert.equal(await b.role(a.address),0n)
   await b.setOrg('Lab',true);assert.equal(await b.role(a.address),1n)
  })
  it('assign cannot create admins, cannot target AgriChain org, cannot stack roles, zero address, unknown or disabled org',async()=>{
   await rev(b.assign(other.address,5,'Lab'),'Unauthorized');await rev(b.assign(other.address,3,'AgriChain'),'Unauthorized')
   await rev(b.assign(p.address,3,'Transport 01'),'InvalidProfile');await rev(b.assign(ethers.ZeroAddress,3,'Transport 01'),'InvalidProfile')
   await rev(b.assign(other.address,0,'Transport 01'),'InvalidProfile');await rev(b.assign(other.address,3,'Ghost'),'InvalidProfile')
   await b.setOrg('Transport 01',false);await rev(b.assign(other.address,3,'Transport 01'),'InvalidProfile')
  })
  it('a revoked wallet can only regain its original role and organization',async()=>{
   await b.revoke(c.address);assert.equal(await b.role(c.address),0n)
   await rev(b.assign(c.address,4,'Retail 01'),'InvalidProfile');await rev(b.assign(c.address,3,'Lab'),'InvalidProfile')
   await b.assign(c.address,3,'Transport 01');assert.equal(await b.role(c.address),3n)
  })
  it('revoke needs an active non-admin wallet and emits Permission',async()=>{
   await rev(b.revoke(other.address),'Unauthorized');await rev(b.revoke(admin.address),'Unauthorized')
   await b.revoke(p.address)
   const e=(await b.queryFilter(b.filters.Permission(),0)).at(-1)
   assert.equal(e.args.wallet,p.address);assert.equal(e.args.assigned,0n)
   await rev(b.revoke(p.address),'Unauthorized')
  })
  it('revoked producer can no longer register',async()=>{
   await b.revoke(p.address);await rev(register(),'InvalidTransition')
  })
  it('history and ownership survive permission changes',async()=>{
   await register();await approve();await hand(k,p,c,'abcdef')
   await b.revoke(c.address)
   assert.equal((await b.get(k)).owner,c.address)
   await rev(b.connect(c).measure(k,200,600,100),'InvalidTransition')
  })
 })
 describe('tamper evidence',()=>{
  it('stored hash is immutable: no function overwrites metadataHash or cid',async()=>{
   await register()
   const before=await b.get(k)
   await approve();await hand(k,p,c,'abcdef');await b.connect(c).measure(k,200,600,100)
   const after=await b.get(k)
   assert.equal(after.metadataHash,before.metadataHash);assert.equal(after.cid,before.cid);assert.equal(after.producer,before.producer)
   const fns=b.interface.fragments.filter(f=>f.type==='function'&&f.stateMutability!=='view'&&f.stateMutability!=='pure').map(f=>f.name)
   assert.deepEqual(fns.sort(),['approveQuality','assign','cancelHandover','confirmHandover','createOrg','initiateHandover','measure','recallBatch','register','rejectQuality','revoke','sell','setOrg'])
  })
  it('approval of a modified document is impossible',async()=>{
   await register();await rev(b.connect(a).approveQuality(k,ethers.id('edited document')),'InvalidTransition')
  })
 })
})
