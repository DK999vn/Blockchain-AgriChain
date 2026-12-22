// Wallet-signature authentication for POST /api/documents.
// Flow: GET /api/documents -> {nonce, expires}; the wallet signs uploadMessage(...) (EIP-191 personal_sign) over the
// nonce, its expiry, the contract, the chain and the Keccak-256 of the exact body; the server checks the signature,
// spends the nonce once, and requires the signer to be an enabled Producer on chain.
import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto'
import {Contract,JsonRpcProvider,verifyMessage} from 'ethers'
import config from '../deployment.json'
import {hit,secret,spend} from './state'
import {uploadMessage} from './upload-message'

export const CHALLENGE_SECONDS=300
const PRODUCER=2
// Uploads per minute from one wallet.
const WALLET_LIMIT=Number(process.env.AGRI_LIMIT_WALLET)||20

export type Auth={ok:true,wallet:string}|{ok:false,status:number,error:string}

const tag=(text:string)=>createHmac('sha256',secret()).update(text).digest('hex')

export function issueChallenge(now=Date.now()){
 const expires=Math.floor(now/1000)+CHALLENGE_SECONDS,body=randomBytes(16).toString('hex')+'.'+expires
 return {nonce:body+'.'+tag(body),expires,chain:config.chain,contract:config.address}
}

async function producerOnChain(wallet:string):Promise<boolean>{
 const provider=new JsonRpcProvider(process.env.RPC_URL||'http://127.0.0.1:8545')
 try{
  if(Number((await provider.getNetwork()).chainId)!==config.chain)throw Error('network')
  return Number(await new Contract(config.address,config.abi,provider).role(wallet))===PRODUCER
 }finally{provider.destroy()}
}

/** Checks the three x-agri-* headers against the exact request body (already hashed to `digest`). */
export async function authorize(headers:Headers,digest:string,roleCheck:(wallet:string)=>Promise<boolean>=producerOnChain,now=Date.now()):Promise<Auth>{
 const nonce=headers.get('x-agri-nonce')||'',signature=headers.get('x-agri-signature')||'',expires=Number(headers.get('x-agri-expires'))
 const deny=(status:number,error:string):Auth=>({ok:false,status,error})
 if(!nonce||!signature||!Number.isInteger(expires))return deny(401,'Thiếu chữ ký ví. Hãy ký thông điệp tải lên.')
 if(expires*1000<now||expires*1000>now+(CHALLENGE_SECONDS+30)*1000)return deny(401,'Thử thách đã hết hạn hoặc không hợp lệ.')
 const parts=nonce.split('.')
 if(parts.length!==3||!/^[0-9a-f]{32}$/.test(parts[0])||Number(parts[1])!==expires||!/^[0-9a-f]{64}$/.test(parts[2]))return deny(401,'Thử thách không hợp lệ.')
 const expected=Buffer.from(tag(parts[0]+'.'+parts[1]),'hex'),given=Buffer.from(parts[2],'hex')
 if(expected.length!==given.length||!timingSafeEqual(expected,given))return deny(401,'Thử thách không do máy chủ cấp.')
 let wallet:string
 try{wallet=verifyMessage(uploadMessage({chain:config.chain,contract:config.address,digest,nonce,expires}),signature)}
 catch{return deny(401,'Chữ ký không hợp lệ.')}
 if(!hit('wallet:'+wallet.toLowerCase(),WALLET_LIMIT,60000,now))return deny(429,'Quá nhiều lần tải lên từ ví này.')
 if(!spend(nonce,expires,now))return deny(401,'Thử thách đã được dùng.')
 let allowed:boolean
 try{allowed=await roleCheck(wallet)}catch{return deny(503,'Không đọc được vai trò trên chuỗi.')}
 return allowed?{ok:true,wallet}:deny(403,'Ví không phải Producer đang hoạt động.')
}
