// Explains the gas of the Sepolia run: recalculates the local measurement with the Glamsterdam prices
// (EIP-2780, EIP-8037, EIP-8038) and shows what is left for MetaMask's DelegationManager.
// Usage: node scripts/gas-model.cjs   (needs evidence/storage-slots.json and evidence/sepolia-run.json)
const fs=require('node:fs')
const slots=require('../evidence/storage-slots.json'),run=require('../evidence/sepolia-run.json')
const CODE=(require('../artifacts/contracts/AgriChain.sol/AgriChain.json').deployedBytecode.length-2)/2
const NEW_SLOT=(97920+10000+2100)-22100   // state gas + storage write + cold access, minus the earlier price
const CHANGED=(10000+2100)-5000           // storage write + cold access, minus the earlier price
const REFUND=11616-4800                   // larger refund for a cleared slot
const DEPLOY=CODE*(1530-200)+Math.ceil(CODE/32)*6+183600-(53000-24000) // code bytes, code hash, new account, base cost
const seen={},rows={}
const add=(name,sepolia,extra=0)=>{const key=seen[name]?name+'2':name;seen[name]=1
 const [local,fresh,changed,cleared]=slots[key]
 const recalculated=local+fresh*NEW_SLOT+changed*CHANGED-cleared*REFUND+extra
 rows[key]={local,fresh,changed,cleared,recalculated,sepolia,rest:sepolia-recalculated}}
add('deploy',run.deploy.gas,DEPLOY)
for(const t of run.transactions)add(t.action,t.gas)
fs.writeFileSync('evidence/gas-model.json',JSON.stringify(rows,null,1))
console.table(rows)
const batch=Object.entries(rows).filter(([k])=>k!=='deploy'&&k!=='recallBatch').map(([,v])=>v),sum=k=>batch.reduce((a,v)=>a+v[k],0)
console.log('One batch, registration to sale:',{local:sum('local'),recalculated:sum('recalculated'),sepolia:sum('sepolia')})
