// Counts the storage slots each AgriChain function fills or changes, with a transaction trace on the in-process Hardhat network.
// Usage: npx hardhat run scripts/slots.cjs   Output: evidence/storage-slots.json, { function: [gas, new slots, changed slots, cleared slots] }
const {ethers}=require('hardhat')
const fs=require('node:fs')
async function main(){
 const [,p,c,r,a]=await ethers.getSigners();const out={}
 const add=async(name,pending)=>{
  const rc=await (await pending).wait()
  const trace=await ethers.provider.send('debug_traceTransaction',[rc.hash,{disableMemory:true}])
  const writes=trace.structLogs.filter(l=>l.op==='SSTORE')
  // Gas of an SSTORE before the Glamsterdam upgrade: 20,000 or more fills an empty slot, 2,900 or 5,000 changes a used one.
  const fresh=writes.filter(l=>l.gasCost>=20000).length,changed=writes.filter(l=>l.gasCost>=2900&&l.gasCost<20000).length
  // A cleared slot earns a refund. The new value is the second item from the top of the stack.
  const cleared=writes.filter(l=>l.gasCost>=2900&&BigInt('0x'+l.stack.at(-2).replace(/^0x/,''))===0n).length
  const key=out[name]?name+'2':name
  out[key]=[Number(rc.gasUsed),fresh,changed,cleared]
 }
 const b=await ethers.deployContract('AgriChain',[p.address,c.address,r.address,a.address])
 await add('deploy',b.deploymentTransaction())
 const id='DAKLAK-2601',h=ethers.id('profile'),cid='bafkrei'+'a'.repeat(52)
 await add('register',b.connect(p).register(id,h,cid,[150000,1600000000,12860000,108080000,ethers.id('file')]))
 await add('approveQuality',b.connect(a).approveQuality(id,h))
 await add('initiateHandover',b.connect(p).initiateHandover(id,c.address,ethers.id('code-one')))
 await add('confirmHandover',b.connect(c).confirmHandover(id,'code-one'))
 await add('measure',b.connect(c).measure(id,210,580,110))
 await add('initiateHandover',b.connect(c).initiateHandover(id,r.address,ethers.id('code-two')))
 await add('confirmHandover',b.connect(r).confirmHandover(id,'code-two'))
 await add('measure',b.connect(r).measure(id,220,600,112))
 await add('sell',b.connect(r).sell(id))
 await add('recallBatch',b.connect(a).recallBatch(id,'Phát hiện dư lượng vượt mức khi kiểm tra lại mẫu lưu'))
 fs.writeFileSync('evidence/storage-slots.json',JSON.stringify(out,null,1)+'\n');console.log(JSON.stringify(out))
}
main().catch(e=>{console.error(e);process.exit(1)})
