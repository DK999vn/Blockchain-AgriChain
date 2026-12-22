// A storage reading signed by a sensor (EIP-712 "Reading" of contracts/AgriChain.sol). Units are the contract's: tenths.
// scripts/device-sign.cjs prints this JSON; the holder pastes it into the "Số đo có chữ ký" form. Pure, no ethers import.
export type SignedReading={id:string;temp:number;rh:number;bean:number;signedAt:number;signature:string}
export function parseReading(text:string,id:string):SignedReading{
 let r:any
 try{r=JSON.parse(text)}catch{throw Error('Số đo phải là JSON do cảm biến xuất ra.')}
 if(!r||typeof r!=='object')throw Error('Số đo phải là JSON do cảm biến xuất ra.')
 if(r.id!==id)throw Error('Số đo này thuộc lô '+String(r.id)+', không phải '+id+'.')
 for(const k of ['temp','rh','bean','signedAt'])if(!Number.isInteger(r[k]))throw Error('Số đo thiếu hoặc sai trường '+k+'.')
 if(!/^0x[0-9a-fA-F]{130}$/.test(r.signature))throw Error('Chữ ký của cảm biến không đúng định dạng.')
 return {id:r.id,temp:r.temp,rh:r.rh,bean:r.bean,signedAt:r.signedAt,signature:r.signature}
}
