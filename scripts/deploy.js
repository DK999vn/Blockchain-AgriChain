const {ethers,network}=require('hardhat')
async function main(){
 const wallets=(await ethers.getSigners()).map(s=>s.address)
 const inspector=network.name==='sepolia'?process.env.INSPECTOR:wallets[4]
 const roles=network.name==='sepolia'?[process.env.PRODUCER,process.env.CARRIER,process.env.RETAILER]:wallets.slice(1,4)
 const c=await ethers.deployContract('AgriChain',[...roles,inspector])
 await c.waitForDeployment()
 require('fs').writeFileSync('deployment.json',JSON.stringify({address:await c.getAddress(),chain:Number((await ethers.provider.getNetwork()).chainId),roles:[inspector,...roles,wallets[0]],startBlock:(await c.deploymentTransaction().wait()).blockNumber,abi:JSON.parse(c.interface.formatJson())},null,2))
 console.log(await c.getAddress())
}
main().catch(e=>{console.error(e);process.exitCode=1})
