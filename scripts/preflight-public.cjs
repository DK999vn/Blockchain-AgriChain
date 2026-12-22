// Checks a public (Sepolia + Pinata) setup BEFORE deploying. It never prints secrets and never sends a transaction.
// Usage (PowerShell), with values set only in your own shell:
//   $env:RPC_URL='https://...sepolia...'; $env:DEPLOY_KEY='0x...test-only key...'
//   $env:INSPECTOR='0x..'; $env:PRODUCER='0x..'; $env:CARRIER='0x..'; $env:RETAILER='0x..'
//   $env:PINATA_JWT='...'   (optional, only to test the Pinata key)
//   node scripts/preflight-public.cjs
const {JsonRpcProvider,Wallet,isAddress,formatEther}=require('ethers')
const need=['RPC_URL','DEPLOY_KEY','INSPECTOR','PRODUCER','CARRIER','RETAILER']
const out=[];const ok=m=>{out.push(['OK  ',m]);console.log('OK  ',m)},bad=m=>{out.push(['FAIL',m]);console.log('FAIL',m)}
;(async()=>{
 for(const k of need)process.env[k]?ok(k+' is set'):bad(k+' is missing')
 if(out.some(x=>x[0]==='FAIL'))return finish()
 if(!/^0x[0-9a-fA-F]{64}$/.test(process.env.DEPLOY_KEY))bad('DEPLOY_KEY must be 0x + 64 hex characters')
 for(const k of ['INSPECTOR','PRODUCER','CARRIER','RETAILER'])isAddress(process.env[k])?ok(k+' is a valid address'):bad(k+' is not an address')
 const addrs=['INSPECTOR','PRODUCER','CARRIER','RETAILER'].map(k=>process.env[k].toLowerCase())
 new Set(addrs).size===4?ok('the four role wallets are different'):bad('role wallets must be four different addresses')
 let deployer
 try{deployer=new Wallet(process.env.DEPLOY_KEY)}catch{bad('DEPLOY_KEY is not a valid key')}
 if(deployer&&addrs.includes(deployer.address.toLowerCase()))bad('the deployer becomes the administrator; use a wallet that is not one of the four role wallets')
 const p=new JsonRpcProvider(process.env.RPC_URL)
 try{
  const net=await p.getNetwork()
  Number(net.chainId)===11155111?ok('RPC is Sepolia (chainId 11155111)'):bad('RPC chainId is '+net.chainId+', expected 11155111 (Sepolia). Never point this at mainnet.')
  if(deployer){const bal=await p.getBalance(deployer.address);bal>=10n**16n?ok('deployer holds '+formatEther(bal)+' Sepolia ETH (enough)'):bad('deployer holds '+formatEther(bal)+' ETH; get at least 0.02 test ETH from a Sepolia faucet')}
  ok('latest block '+await p.getBlockNumber())
 }catch(e){bad('RPC not reachable: '+e.message.slice(0,80))}
 if(process.env.PINATA_JWT){
  try{const r=await fetch('https://api.pinata.cloud/data/testAuthentication',{headers:{Authorization:'Bearer '+process.env.PINATA_JWT},signal:AbortSignal.timeout(10000)});r.ok?ok('Pinata key accepted'):bad('Pinata rejected the key (HTTP '+r.status+')')}catch(e){bad('Pinata not reachable: '+e.message.slice(0,60))}
 }else console.log('SKIP Pinata key test (PINATA_JWT not set)')
 finish()
})()
function finish(){
 const fails=out.filter(x=>x[0]==='FAIL').length
 console.log(fails?'\nNOT READY: '+fails+' problem(s). Nothing was sent.':'\nREADY: run the deploy steps in DEPLOY-PUBLIC.md. Nothing was sent by this check.')
 process.exit(fails?1:0)
}
