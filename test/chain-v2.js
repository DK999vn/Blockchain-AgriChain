const assert=require('node:assert/strict')
const {ethers}=require('hardhat')
// Added in the hardening round: admin handover, specific errors, role re-check on confirm, pagination,
// device-signed readings (EIP-712) and a guided walk to the Sold state with invariants.
describe('AgriChain v2',()=>{
 let admin,p,c,r,a,other,third,b
 const doc=ethers.id('doc'),h=ethers.id('sample'),cid='bafy'+'a'.repeat(52),k='DL-1'
 const proof=()=>[1000,1600000000,12000000,108000000,doc]
 const rev=async(promise,name)=>{
  try{await promise}catch(e){
   const text=String(e.message)+String(e.shortMessage||'')
   assert.ok(text.includes(name),'expected '+name+' got '+text.slice(0,200));return
  }
  assert.fail('expected revert '+name)
 }
 beforeEach(async()=>{
  ;[admin,p,c,r,a,other,third]=await ethers.getSigners()
  b=await ethers.deployContract('AgriChain',[p.address,c.address,r.address,a.address])
 })
 const register=(id=k)=>b.connect(p).register(id,h,cid,proof())
 const approve=(id=k)=>b.connect(a).approveQuality(id,h)
 async function hand(id,from,to,code){await b.connect(from).initiateHandover(id,to.address,ethers.id(code));await b.connect(to).confirmHandover(id,code)}

 describe('administrator transfer (two steps)',()=>{
  it('proposes, accepts, and the old admin loses every power',async()=>{
   await b.proposeAdmin(other.address)
   assert.equal(await b.pendingAdmin(),other.address);assert.equal(await b.administrator(),admin.address)
   await b.connect(other).acceptAdmin()
   assert.equal(await b.administrator(),other.address);assert.equal(await b.pendingAdmin(),ethers.ZeroAddress)
   assert.equal(await b.role(other.address),5n);assert.equal(await b.role(admin.address),0n)
   assert.equal(await b.organization(other.address),'AgriChain')
   await rev(b.createOrg('Old'),'Unauthorized');await rev(b.assign(third.address,3,'Transport 01'),'Unauthorized')
   await b.connect(other).createOrg('Org New');await b.connect(other).assign(third.address,3,'Transport 01')
   await b.connect(other).revoke(third.address)
   const ev=await b.queryFilter(b.filters.AdminTransferred())
   assert.equal(ev.length,1);assert.equal(ev[0].args.previousAdmin,admin.address);assert.equal(ev[0].args.newAdmin,other.address)
  })
  it('the previous admin can never come back as another role and the new admin cannot be revoked',async()=>{
   await b.proposeAdmin(other.address);await b.connect(other).acceptAdmin()
   await rev(b.connect(other).assign(admin.address,3,'Transport 01'),'InvalidProfile')
   await rev(b.connect(other).revoke(other.address),'Unauthorized')
  })
  it('only the admin proposes; only the nominee accepts; bad nominees are refused',async()=>{
   await rev(b.connect(other).proposeAdmin(other.address),'Unauthorized')
   await rev(b.proposeAdmin(ethers.ZeroAddress),'InvalidProfile');await rev(b.proposeAdmin(admin.address),'InvalidProfile')
   await rev(b.proposeAdmin(p.address),'InvalidProfile')
   await b.proposeAdmin(other.address)
   await rev(b.connect(third).acceptAdmin(),'NotPendingAdmin');await rev(b.connect(admin).acceptAdmin(),'NotPendingAdmin')
   await b.proposeAdmin(third.address)
   await rev(b.connect(other).acceptAdmin(),'NotPendingAdmin')
  })
  it('a nomination can be withdrawn; a role granted meanwhile blocks acceptance',async()=>{
   await b.proposeAdmin(other.address);await b.cancelAdminProposal()
   await rev(b.connect(other).acceptAdmin(),'NotPendingAdmin')
   await rev(b.connect(other).cancelAdminProposal(),'Unauthorized')
   await b.proposeAdmin(other.address);await b.assign(other.address,3,'Transport 01')
   await rev(b.connect(other).acceptAdmin(),'InvalidProfile')
   assert.equal(await b.administrator(),admin.address)
  })
  it('batches and roles keep working across a transfer',async()=>{
   await register();await b.proposeAdmin(other.address);await b.connect(other).acceptAdmin()
   await approve();assert.equal((await b.get(k)).state,2n)
  })
 })

 describe('specific errors',()=>{
  it('wrong id characters, existing id and blank profile use distinct errors',async()=>{
   await rev(b.connect(p).register('bad id',h,cid,proof()),'InvalidId');await rev(b.connect(p).register('',h,cid,proof()),'InvalidId')
   await rev(b.connect(p).register(k,ethers.ZeroHash,cid,proof()),'InvalidProfile')
   await register();await rev(register(),'BatchExists')
  })
  it('state, owner, recipient and code errors are told apart',async()=>{
   await register()
   await rev(b.connect(p).initiateHandover(k,c.address,h),'WrongState')
   await approve()
   await rev(b.connect(c).initiateHandover(k,r.address,h),'NotOwner')
   await b.connect(p).initiateHandover(k,c.address,ethers.id('abcdef'))
   await rev(b.connect(p).initiateHandover(k,c.address,ethers.id('other1')),'HandoverPending')
   await rev(b.connect(r).confirmHandover(k,'abcdef'),'NotRecipient')
   await rev(b.connect(c).confirmHandover(k,'zzzzzz'),'CodeMismatch')
   await rev(b.connect(a).approveQuality(k,h),'WrongState')
  })
 })

 describe('confirmHandover re-checks both roles',()=>{
  beforeEach(async()=>{await register();await approve();await b.connect(p).initiateHandover(k,c.address,ethers.id('abcdef'))})
  it('the recipient lost its role after the handover started',async()=>{
   await b.revoke(c.address);await rev(b.connect(c).confirmHandover(k,'abcdef'),'WrongRole')
   await b.assign(c.address,3,'Transport 01');await b.connect(c).confirmHandover(k,'abcdef')
   assert.equal((await b.get(k)).owner,c.address)
  })
  it('the sender lost its role, so the leg is no longer valid',async()=>{
   await b.revoke(p.address);await rev(b.connect(c).confirmHandover(k,'abcdef'),'WrongRole')
  })
  it('the recipient organization was disabled',async()=>{
   await b.setOrg('Transport 01',false);await rev(b.connect(c).confirmHandover(k,'abcdef'),'WrongRole')
   await b.setOrg('Transport 01',true);await b.connect(c).confirmHandover(k,'abcdef')
  })
  it('a revoked owner cannot cancel; after restore it can',async()=>{
   await b.revoke(p.address);await rev(b.connect(p).cancelHandover(k),'WrongRole')
   await b.assign(p.address,2,'Farm 01');await b.connect(p).cancelHandover(k)
  })
 })

 describe('pagination',()=>{
  it('batchCount, idAt and list agree with ids',async()=>{
   assert.equal(await b.batchCount(),0n);assert.deepEqual([...await b.list(0,10)],[])
   for(const id of ['A-1','A-2','A-3','A-4','A-5'])await register(id)
   assert.equal(await b.batchCount(),5n);assert.equal(await b.idAt(2),'A-3')
   assert.deepEqual([...await b.list(0,2)],['A-1','A-2']);assert.deepEqual([...await b.list(3,10)],['A-4','A-5'])
   assert.deepEqual([...await b.list(5,3)],[]);assert.deepEqual([...await b.list(99,3)],[]);assert.deepEqual([...await b.list(1,0)],[])
   await rev(b.idAt(5),'')
   const all=[];for(let o=0;o<5;o+=2)all.push(...await b.list(o,2))
   assert.deepEqual(all,['A-1','A-2','A-3','A-4','A-5'])
  })
 })

 describe('device-signed readings (EIP-712)',()=>{
  let dev,domain
  const types={Reading:[{name:'id',type:'string'},{name:'temp',type:'int16'},{name:'rh',type:'uint16'},{name:'bean',type:'uint16'},{name:'signedAt',type:'uint64'}]}
  const now=async()=>(await ethers.provider.getBlock('latest')).timestamp
  const sign=(w,id,t,hh,m,at)=>w.signTypedData(domain,types,{id,temp:t,rh:hh,bean:m,signedAt:at})
  beforeEach(async()=>{
   dev=ethers.Wallet.createRandom()
   domain={name:'AgriChain',version:'1',chainId:(await ethers.provider.getNetwork()).chainId,verifyingContract:await b.getAddress()}
   await register();await approve();await hand(k,p,c,'abcdef')
  })
  it('the contract digest equals the standard EIP-712 hash',async()=>{
   const at=await now()
   assert.equal(await b.readingDigest(k,200,600,100,at),ethers.TypedDataEncoder.hash(domain,types,{id:k,temp:200,rh:600,bean:100,signedAt:at}))
  })
  it('a registered device reading is accepted, recorded and cannot be replayed',async()=>{
   await b.setDevice(dev.address,true)
   const at=await now(),sig=await sign(dev,k,215,603,111,at)
   await b.connect(c).measureSigned(k,215,603,111,at,sig)
   const e=(await b.queryFilter(b.filters.History())).at(-1)
   assert.equal(e.args.action,'measure');assert.equal(e.args.note,'device-signed');assert.equal(e.args.temp,215n)
   assert.equal((await b.queryFilter(b.filters.DeviceReading())).length,1);assert.equal((await b.get(k)).measured,true)
   await rev(b.connect(c).measureSigned(k,215,603,111,at,sig),'ReadingReused')
  })
  it('a bad signed reading still locks the batch',async()=>{
   await b.setDevice(dev.address,true);const at=await now()
   await b.connect(c).measureSigned(k,300,600,100,at,await sign(dev,k,300,600,100,at))
   assert.equal((await b.get(k)).state,4n)
  })
  it('refuses unknown signers, edited values, other batches, bad signatures and wrong senders',async()=>{
   const at=await now(),sig=await sign(dev,k,200,600,100,at)
   await rev(b.connect(c).measureSigned(k,200,600,100,at,sig),'InvalidSignature')
   await b.setDevice(dev.address,true)
   await rev(b.connect(c).measureSigned(k,201,600,100,at,sig),'InvalidSignature')
   await rev(b.connect(c).measureSigned('DL-9',200,600,100,at,sig),'InvalidSignature')
   await rev(b.connect(c).measureSigned(k,200,600,100,at,'0x1234'),'InvalidSignature')
   const bytes=ethers.getBytes(sig);bytes[64]=29
   await rev(b.connect(c).measureSigned(k,200,600,100,at,ethers.hexlify(bytes)),'InvalidSignature')
   const high=ethers.Signature.from(sig),n=BigInt('0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141')
   const flipped=ethers.concat([high.r,ethers.toBeHex(n-BigInt(high.s),32),ethers.toBeHex(high.v===27?28:27,1)])
   await rev(b.connect(c).measureSigned(k,200,600,100,at,flipped),'InvalidSignature')
   await rev(b.connect(r).measureSigned(k,200,600,100,at,sig),'NotOwner')
   await b.connect(c).measureSigned(k,200,600,100,at,sig)
  })
  it('refuses readings from the future or older than an hour',async()=>{
   await b.setDevice(dev.address,true);const t=await now()
   await rev(b.connect(c).measureSigned(k,200,600,100,t+1000,await sign(dev,k,200,600,100,t+1000)),'StaleReading')
   const old=t-3601;await rev(b.connect(c).measureSigned(k,200,600,100,old,await sign(dev,k,200,600,100,old)),'StaleReading')
   const ok=t-3000;await b.connect(c).measureSigned(k,200,600,100,ok,await sign(dev,k,200,600,100,ok))
  })
  it('removing a device invalidates its future readings; only the admin manages devices',async()=>{
   await rev(b.connect(other).setDevice(dev.address,true),'Unauthorized')
   await rev(b.setDevice(ethers.ZeroAddress,true),'InvalidProfile');await rev(b.setDevice(dev.address,false),'InvalidProfile')
   await b.setDevice(dev.address,true);await rev(b.setDevice(dev.address,true),'InvalidProfile')
   await b.setDevice(dev.address,false)
   const at=await now();await rev(b.connect(c).measureSigned(k,200,600,100,at,await sign(dev,k,200,600,100,at)),'InvalidSignature')
   assert.equal((await b.queryFilter(b.filters.DeviceSet())).length,2)
  })
  it('keeps the same rules as measure (wrong holder role or ranges)',async()=>{
   await b.setDevice(dev.address,true);const at=await now()
   await rev(b.connect(c).measureSigned(k,1001,0,0,at,await sign(dev,k,1001,0,0,at)),'InvalidProfile')
  })
 })

 describe('guided walk to Sold, then invariants',()=>{
  it('Sold is terminal except recall; nothing else moves it and immutable data is unchanged',async()=>{
   await register();await approve();await hand(k,p,c,'first1');await b.connect(c).measure(k,200,600,100)
   await hand(k,c,r,'second');await b.connect(r).measure(k,200,600,100)
   const before=await b.get(k);await b.connect(r).sell(k)
   const sold=await b.get(k);assert.equal(sold.state,5n)
   for(const f of ['metadataHash','cid','producer'])assert.equal(sold[f],before[f])
   assert.equal(sold.owner,r.address);assert.equal(sold.recipient,ethers.ZeroAddress)
   const all=[admin,p,c,r,a,other]
   for(const s of all){
    const x=b.connect(s)
    await rev(x.approveQuality(k,h),s===a?'WrongState':'WrongRole')
    await rev(x.rejectQuality(k,'reason'),s===a?'WrongState':'WrongRole')
    await rev(x.initiateHandover(k,c.address,ethers.id('zzzzzz'+all.indexOf(s))),'WrongState')
    await rev(x.confirmHandover(k,'second'),'WrongState')
    await rev(x.measure(k,200,600,100),'WrongState')
    await rev(x.sell(k),'WrongState')
   }
   for(const s of [admin,c,r,other])await rev(b.connect(s).recallBatch(k,'late'),'WrongRole')
   const again=await b.get(k);assert.equal(again.state,5n);assert.equal(again.cid,before.cid)
   await b.connect(a).recallBatch(k,'late recall')
   assert.equal((await b.get(k)).state,6n)
   await rev(b.connect(a).recallBatch(k,'twice'),'WrongState')
   const hist=(await b.queryFilter(b.filters.History())).map(e=>e.args.action)
   assert.deepEqual(hist,['register','approveQuality','initiateHandover','confirmHandover','measure','initiateHandover','confirmHandover','measure','sell','recallBatch'])
  })
  it('a Sold batch can also be recalled by its producer',async()=>{
   await register();await approve();await hand(k,p,c,'first1');await b.connect(c).measure(k,200,600,100)
   await hand(k,c,r,'second');await b.connect(r).measure(k,200,600,100);await b.connect(r).sell(k)
   await b.connect(p).recallBatch(k,'farm recall');assert.equal((await b.get(k)).state,6n)
  })
 })
})
