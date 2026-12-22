import {kubo,localIPFS,pinata,pinataReady} from '../../../lib/storage'
import {id} from 'ethers'
import config from '../../../deployment.json'
import {validate} from '../../../lib/profile.cjs'
import {authorize,issueChallenge} from '../../../lib/upload-auth'
import {hit} from '../../../lib/state'
export const runtime='nodejs'
export const dynamic='force-dynamic'
// Requests per minute from one address. Raise it only for test runs that upload many batches quickly.
const IP_LIMIT=Number(process.env.AGRI_LIMIT_IP)||60
// Accepts the local site (localhost/127.0.0.1) and, for a real public deployment, the hosts listed in AGRI_ALLOWED_HOSTS
// (comma separated, e.g. "agrichain.example.com"; served over https). Returns the Host and the Origin values to accept.
function trusted(req:Request){
 const host=req.headers.get('host')
 if(!host)return null
 if(/^(localhost|127\.0\.0\.1):\d+$/.test(host))return {host,origins:['http://'+host]}
 const allowed=(process.env.AGRI_ALLOWED_HOSTS||'').split(',').map(x=>x.trim()).filter(Boolean)
 return allowed.includes(host)?{host,origins:['https://'+host]}:null
}
// Rate-limit key by client address. Behind a trusted proxy set AGRI_TRUST_PROXY=1 to use x-forwarded-for.
function client(req:Request){
 const forwarded=process.env.AGRI_TRUST_PROXY==='1'?req.headers.get('x-forwarded-for')?.split(',')[0].trim():''
 return 'ip:'+(forwarded||'direct')
}
// Step 1: ask for a single-use challenge to sign.
export async function GET(req:Request){
 if(!trusted(req))return new Response(null,{status:403})
 if(!hit(client(req),IP_LIMIT,60000))return new Response(null,{status:429})
 return Response.json(issueChallenge(),{headers:{'Cache-Control':'no-store'}})
}
// Step 2: upload the profile with x-agri-nonce, x-agri-expires and x-agri-signature headers.
export async function POST(req:Request){
 const site=trusted(req)
 if(!site||!site.origins.includes(req.headers.get('origin')||'')||req.headers.get('content-type')!=='application/json')return new Response(null,{status:403})
 if(!hit(client(req),IP_LIMIT,60000))return new Response(null,{status:429})
 if(!req.headers.has('content-length')||Number(req.headers.get('content-length'))>3000000)return new Response(null,{status:413})
 const body=await req.text()
 let name='profile.json'
 try{const profile=JSON.parse(body);validate(profile);name=profile.id+'.json'}catch(e){return Response.json({error:(e as Error).message},{status:422})}
 const digest=id(body)
 const auth=await authorize(req.headers,digest)
 if(!auth.ok)return Response.json({error:auth.error},{status:auth.status})
 if(!localIPFS){
  if(!pinataReady())return Response.json({digest})
  try{return Response.json({cid:await pinata(body,name),digest})}
  catch(e){console.error((e as Error).message);return Response.json({error:'Pinata không nhận hồ sơ. Kiểm tra khóa API và quyền ghi tệp.'},{status:503})}
 }
 if(config.chain!==31337)return new Response(null,{status:403})
 try{
  const cid=(await kubo(['add','-Q','--cid-version=1','--pin=true'],body)).trim()
  return Response.json({cid,digest})
 }catch{return Response.json({error:'Không thể lưu hồ sơ bằng Kubo.'},{status:503})}
}
