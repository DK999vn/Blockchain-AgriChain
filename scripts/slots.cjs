// Counts the new storage slots each AgriChain function fills, with a transaction trace on the in-process Hardhat network.
// Usage: npx hardhat run scripts/slots.cjs   Output: evidence/storage-slots.json, { function: [gas, new slots] }
const {ethers}=require('hardhat')
const fs=require('node:fs')
async function main(){
 const [,p,c,r,a]=await ethers.getSigners();const out={}
 const add=async(name,pending)=>{
  const rc=await (await pending).wait()
  const trace=await ethers.provider.send('debug_traceTransaction',[rc.hash,{disableMemory:true}])
  // An SSTORE costs at least 20,000 gas only when it turns a zero slot into a non-zero one.
  if(!out[name])out[name]=[Number(rc.gasUsed),trace.structLogs.filter(l=>l.op==='SSTORE'&&l.gasCost>=20000).length]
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
