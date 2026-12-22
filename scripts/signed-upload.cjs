// Test helper: performs the wallet-signed upload handshake of /api/documents (see lib/upload-auth.ts).
// The message text must stay identical to lib/upload-message.ts; scripts/upload-auth-check.mjs compares both.
const {id}=require('ethers')
const cfg=require('../deployment.json')
const message=m=>['AgriChain document upload','Chain: '+m.chain,'Contract: '+m.contract.toLowerCase(),'Digest: '+m.digest,'Nonce: '+m.nonce,'Expires: '+m.expires].join('\n')
async function authHeaders(url,signer,body,origin=url,config=cfg){
 const res=await fetch(url+'/api/documents',{headers:{Origin:origin}})
 if(!res.ok)throw Error('challenge '+res.status)
 const c=await res.json()
 const signature=await signer.signMessage(message({chain:config.chain,contract:config.address,digest:id(body),nonce:c.nonce,expires:c.expires}))
 return {'x-agri-nonce':c.nonce,'x-agri-expires':String(c.expires),'x-agri-signature':signature}
}
async function signedPost(url,signer,body,{origin=url,headers={},config=cfg}={}){
 const auth=await authHeaders(url,signer,body,origin,config)
 return fetch(url+'/api/documents',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...auth,...headers},body})
}
module.exports={signedPost,authHeaders,message}
