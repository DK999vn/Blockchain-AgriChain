// Measures real gas used by each AgriChain function on the in-process Hardhat network.
// Usage: npx hardhat run scripts/gas.cjs   (set GAS_LABEL to name the output file)
const {ethers}=require('hardhat')
const fs=require('node:fs')
async function main(){
 const [admin,p,c,r,a,x,x2]=await ethers.getSigners();const dev=ethers.Wallet.createRandom()
 const out={}
 const used=async(name,promise)=>{const t=await promise;const rc=await t.wait();out[name]=Number(rc.gasUsed)}
 const b=await ethers.deployContract('AgriChain',[p.address,c.address,r.address,a.address])
 out.deploy=Number((await b.deploymentTransaction().wait()).gasUsed)
 const doc=ethers.id('doc'),h=ethers.id('sample'),cid='bafy'+'a'.repeat(52),code=ethers.id('code-123')
 await used('createOrg',b.createOrg('Farm 02'))
 await used('assign',b.assign(x.address,2,'Farm 02'))
 await used('register',b.connect(p).register('G-1',h,cid,[1000,1600000000,12000000,108000000,doc]))
 await used('approveQuality',b.connect(a).approveQuality('G-1',h))
 await used('initiateHandover',b.connect(p).initiateHandover('G-1',c.address,code))
 await used('confirmHandover',b.connect(c).confirmHandover('G-1','code-123'))
 await used('measure',b.connect(c).measure('G-1',200,600,100))
 await used('setDevice',b.setDevice(dev.address,true))
 {const at=(await ethers.provider.getBlock('latest')).timestamp
  const dom={name:'AgriChain',version:'1',chainId:(await ethers.provider.getNetwork()).chainId,verifyingContract:await b.getAddress()}
  const types={Reading:[{name:'id',type:'string'},{name:'temp',type:'int16'},{name:'rh',type:'uint16'},{name:'bean',type:'uint16'},{name:'signedAt',type:'uint64'}]}
  await used('measureSigned',b.connect(c).measureSigned('G-1',200,600,100,at,await dev.signTypedData(dom,types,{id:'G-1',temp:200,rh:600,bean:100,signedAt:at})))}
 await used('proposeAdmin',b.proposeAdmin(x2.address))
 await used('acceptAdmin',b.connect(x2).acceptAdmin())
 out.listPage10=Number(await b.list.estimateGas(0,10))
 await used('recallBatch',b.connect(p).recallBatch('G-1','test'))
 const file=process.env.GAS_LABEL||'gas'
 fs.mkdirSync('evidence',{recursive:true})
 fs.writeFileSync('evidence/'+file+'.json',JSON.stringify(out,null,1))
 console.log(JSON.stringify(out))
}
main().catch(e=>{console.error(e);process.exit(1)})
