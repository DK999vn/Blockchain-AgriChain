// Gives your own MetaMask addresses fake ETH and a role on the LOCAL Hardhat chain (no real value, nothing leaves this machine).
// Usage:
//   node scripts/local-wallets.cjs inspector=0x.. producer=0x.. carrier=0x.. retailer=0x.. fund=0x.. [eth=1000]
// Balances set with hardhat_setBalance are not blocks, so they are saved in .run/faucet.json and re-applied by START-ALL.
// Roles are real transactions (journaled), so they survive restarts like any other data.
const fs=require('node:fs')
const {JsonRpcProvider,Contract,getAddress,parseEther}=require('ethers')
const cfg=JSON.parse(fs.readFileSync('deployment.json','utf8'))
const RPC=process.env.RPC_URL||'http://127.0.0.1:8545'
const levels={inspector:1,producer:2,carrier:3,retailer:4}
const labels={inspector:'MetaMask Kiem dinh',producer:'MetaMask Nong trai',carrier:'MetaMask Van chuyen',retailer:'MetaMask Cua hang'}
const FILE='.run/faucet.json'
function applyFaucet(list){return list}
async function main(){
 if(cfg.chain!==31337)throw Error('This helper is for the local Hardhat chain only (deployment.json chain is '+cfg.chain+')')
 const args=Object.fromEntries(process.argv.slice(2).map(a=>a.split('=')).map(([k,v])=>[k.toLowerCase(),v]))
 const eth=args.eth||'1000'
 const wanted=[]
 for(const k of [...Object.keys(levels),'fund'])if(args[k])wanted.push([k,getAddress(args[k].toLowerCase())])
 if(!wanted.length)throw Error('give at least one of inspector= producer= carrier= retailer= fund= with a 0x address')
 const p=new JsonRpcProvider(RPC,{chainId:31337,name:'hardhat'},{cacheTimeout:-1})
 const saved=fs.existsSync(FILE)?JSON.parse(fs.readFileSync(FILE,'utf8')):{}
 for(const [,a] of wanted){
  await p.send('hardhat_setBalance',[a,'0x'+parseEther(eth).toString(16)])
  saved[a]=eth
 }
 fs.mkdirSync('.run',{recursive:true});fs.writeFileSync(FILE,JSON.stringify(saved,null,1))
 const admin=await p.getSigner(cfg.roles[4])
 const c=new Contract(cfg.address,cfg.abi,admin)
 for(const [k,a] of wanted){
  if(!levels[k])continue
  const have=Number(await c.role(a))
  if(have===levels[k]){console.log(k.padEnd(10),a,'already has the role')}
  else if(have){console.log(k.padEnd(10),a,'already holds role',have,'- not changed')}
  else{
   const org=labels[k]+' '+a.slice(2,8)
   if(!(await c.knownOrg(org)))await (await c.createOrg(org)).wait()
   await (await c.assign(a,levels[k],org)).wait()
   console.log(k.padEnd(10),a,'role granted (org "'+org+'")')
  }
 }
 for(const [k,a] of wanted)console.log(k.padEnd(10),a,'balance',Number(await p.getBalance(a))/1e18,'ETH (fake, local only), role',Number(await c.role(a)))
}
main().catch(e=>{console.error('ERROR:',e.message);process.exit(1)})
