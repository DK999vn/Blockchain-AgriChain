// Text a wallet signs to authorise one document upload. Pure (no Node APIs) so browser and server share it.
export function uploadMessage(m:{chain:number,contract:string,digest:string,nonce:string,expires:number}):string{
 return ['AgriChain document upload','Chain: '+m.chain,'Contract: '+m.contract.toLowerCase(),'Digest: '+m.digest,'Nonce: '+m.nonce,'Expires: '+m.expires].join('\n')
}
