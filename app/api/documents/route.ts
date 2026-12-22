import {kubo,localIPFS} from '../../../lib/storage'
import {id} from 'ethers'
import config from '../../../deployment.json'
import {validate} from '../../../lib/profile.cjs'
export const runtime='nodejs'
let windowStart=0,count=0
export async function POST(req:Request){
 const host=req.headers.get('host')
 if(!host||! /^(localhost|127\.0\.0\.1):\d+$/.test(host)||req.headers.get('origin')!=='http://'+host||req.headers.get('content-type')!=='application/json')return new Response(null,{status:403})
 if(Date.now()-windowStart>60000){windowStart=Date.now();count=0}
 if(++count>30)return new Response(null,{status:429})
 if(!req.headers.has('content-length')||Number(req.headers.get('content-length'))>3000000)return new Response(null,{status:413})
 const body=await req.text()
 try{validate(JSON.parse(body))}catch(e){return Response.json({error:(e as Error).message},{status:422})}
 if(!localIPFS)return Response.json({digest:id(body)})
 if(config.chain!==31337)return new Response(null,{status:403})
 try{
  const cid=(await kubo(['add','-Q','--cid-version=1','--pin=true'],body)).trim()
  return Response.json({cid,digest:id(body)})
 }catch{return Response.json({error:'Không thể lưu hồ sơ bằng Kubo.'},{status:503})}
}
