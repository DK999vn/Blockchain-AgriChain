// Shows why a short handover code is weak: the contract publishes keccak256(code), so anyone can try all codes offline.
// Usage: node scripts/code-strength.cjs   (one CPU core, six-digit codes)
const {keccak256,toUtf8Bytes}=require('ethers')
const target=keccak256(toUtf8Bytes(String(require('node:crypto').randomInt(1e6)).padStart(6,'0')))
const start=Date.now();let tried=0,found
for(let i=0;i<1e6;i++){const c=String(i).padStart(6,'0');tried++;if(keccak256(toUtf8Bytes(c))===target&&!found)found=c}
const s=(Date.now()-start)/1000,rate=tried/s
const years=n=>n/rate/31557600
console.log(JSON.stringify({triedCodes:tried,found:!!found,seconds:+s.toFixed(1),perSecond:Math.round(rate),yearsFor16RandomCharacters:years(62**16).toExponential(1)}))
