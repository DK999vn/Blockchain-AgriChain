// Stands in for a storage sensor: signs one reading with the sensor's key (EIP-712), exactly as the contract expects.
//   node scripts/device-sign.cjs new                                  creates a sensor key in .run/sensor.key, prints its address
//   node scripts/device-sign.cjs DL-2609 21.5 60 11.2                 prints the signed JSON to paste into the app
// The administrator registers the printed address first (Quản trị > Cảm biến bảo quản). Test keys only.
const fs=require('node:fs')
const {Wallet}=require('ethers')
const FILE='.run/sensor.key'
const types={Reading:[{name:'id',type:'string'},{name:'temp',type:'int16'},{name:'rh',type:'uint16'},{name:'bean',type:'uint16'},{name:'signedAt',type:'uint64'}]}
async function signReading(wallet,cfg,{id,temp,rh,bean,signedAt=Math.floor(Date.now()/1000)-5}){
 const reading={id,temp:Math.round(temp*10),rh:Math.round(rh*10),bean:Math.round(bean*10),signedAt}
 const signature=await wallet.signTypedData({name:'AgriChain',version:'1',chainId:cfg.chain,verifyingContract:cfg.address},types,reading)
 return {...reading,signature}
}
module.exports={signReading}
if(require.main===module)(async()=>{
 const [id,...v]=process.argv.slice(2)
 if(id==='new'){
  if(fs.existsSync(FILE))throw Error(FILE+' already exists; delete it yourself to make a new sensor')
  const w=Wallet.createRandom();fs.mkdirSync('.run',{recursive:true});fs.writeFileSync(FILE,w.privateKey,{mode:0o600})
  return console.log('Sensor address: '+w.address)
 }
 if(!id||v.length!==3||v.some(x=>!Number.isFinite(Number(x))))throw Error('usage: device-sign.cjs new | device-sign.cjs <batch id> <temp C> <RH %> <bean %>')
 if(!fs.existsSync(FILE))throw Error('no sensor key yet; run: node scripts/device-sign.cjs new')
 const cfg=JSON.parse(fs.readFileSync('deployment.json','utf8'))
 console.log(JSON.stringify(await signReading(new Wallet(fs.readFileSync(FILE,'utf8').trim()),cfg,{id,temp:+v[0],rh:+v[1],bean:+v[2]})))
})().catch(e=>{console.error('ERROR: '+e.message);process.exit(1)})
