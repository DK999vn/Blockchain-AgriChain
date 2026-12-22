const assert=require('node:assert/strict')
const vm=require('node:vm')
const server=require('./wallet-server.cjs')
async function main(){
 const origin='http://127.0.0.1:3000'
 const get=path=>fetch(origin+path)
 assert.equal((await get('/')).status,200)
 assert.equal((await get('/deployment.json')).status,404)
 assert.equal((await get('/wallet-config.json')).status,200)
 const js=await (await get('/wallet.js')).text()
 const elements={},listeners={},calls=[]
 let reject=true,accounts=[],app=false
 const ethereum={isMetaMask:true,on:(k,v)=>listeners[k]=v,request:async({method})=>{
 calls.push(method)
 if(method==='eth_requestAccounts'){if(reject)throw {code:4001};accounts=['0x'+'1'.repeat(40)]}
 if(method==='eth_chainId')return '0x7a69'
 if(method==='eth_getCode')return '0x1234'
 return accounts
 }}
 vm.runInNewContext(js,{document:{getElementById:k=>elements[k]??={}},window:{ethereum,dispatchEvent(){},addEventListener(){}},Event,fetch:async()=>Response.json({address:app?'0x'+'2'.repeat(40):'',chain:31337,app})})
 await new Promise(ok=>setImmediate(ok))
 await elements.connect.onclick()
 assert.match(elements.status.textContent,/từ chối/)
 reject=false
 await elements.connect.onclick()
 assert.equal(elements.address.textContent,accounts[0])
 assert.equal(elements.contract.textContent,'Chưa triển khai')
 app=true
 await listeners.chainChanged()
 assert.equal(elements.app.hidden,false)
 accounts=[]
 await listeners.accountsChanged()
 assert.equal(elements.address.textContent,'Chưa kết nối')
 assert.ok(calls.every(m=>['eth_requestAccounts','eth_accounts','eth_chainId','eth_getCode'].includes(m)))
 console.log('PASS loopback HTTP, limited file access, mock wallet refusal, connection, missing deployment, code lookup, disconnect')
}
server.once('listening',()=>main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close()))
