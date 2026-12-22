// Shows that the document of a batch on IPFS is the one recorded on chain, without using the website.
//   npm run proof -- DAKLAK-2601
import {createRequire} from 'node:module'
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {Contract,JsonRpcProvider,id} from 'ethers'
const require=createRequire(import.meta.url),{kuboBinary}=require('./platform.cjs')
const batch=process.argv[2]
if(!batch){console.error('Usage: npm run proof -- <batch id>');process.exit(1)}
const cfg=JSON.parse(readFileSync(resolve('deployment.json'),'utf8')),local=cfg.chain===31337
const rpc=new JsonRpcProvider(process.env.RPC_URL||(local?'http://127.0.0.1:8545':'https://ethereum-sepolia-rpc.publicnode.com'),cfg.chain,{staticNetwork:true})
const states=['Missing','Pending','Approved','Rejected','Compromised','Sold','Recalled']
const row=(k,v)=>console.log(k.padEnd(20)+v)
const ipfs=(args,input)=>{const r=spawnSync(kuboBinary(),['--offline',...args],{input,maxBuffer:2**24,env:{...process.env,IPFS_PATH:resolve('.agri-ipfs')}});if(r.status!==0)throw Error(String(r.stderr));return r.stdout}
try{
 const b=await new Contract(cfg.address,cfg.abi,rpc).get.staticCall(batch)
 if(!b.cid)throw Error('batch '+batch+' is not registered')
 console.log('[1] Contract');row('address',cfg.address);row('chain / block',cfg.chain+' / '+await rpc.getBlockNumber());row('batch',batch+', '+states[Number(b.state)]);row('CID',b.cid);row('metadataHash',b.metadataHash)
 let body
 if(local)body=ipfs(['cat',b.cid])
 else for(const g of [process.env.IPFS_GATEWAY,'https://gateway.pinata.cloud/ipfs/','https://ipfs.io/ipfs/'].filter(Boolean)){try{const r=await fetch(g+b.cid,{signal:AbortSignal.timeout(20000)});if(r.ok){body=Buffer.from(await r.arrayBuffer());row('gateway',g);break}}catch{}}
 if(!body)throw Error('IPFS content not reachable')
 const m=JSON.parse(body),file=Buffer.from(m.doc.split(',')[1],'base64'),hash=id(body.toString('utf8'))
 console.log('\n[2] Content read from IPFS'+(local?' (Kubo)':''));row('size',body.length+' bytes');row('profile',[m.id,m.variety,m.weight+' kg',m.area,m.date].join(', '));row('certificate',m.kind+', '+m.mime+', '+file.length+' bytes');row('certificate SHA-256',createHash('sha256').update(file).digest('hex'))
 console.log('\n[3] Comparison');row('Keccak-256',hash)
 const same=hash===b.metadataHash;row('hash on chain',same?'MATCH':'MISMATCH')
 let cidOk=true
 if(local){const cid=String(ipfs(['add','--only-hash','--quieter','--cid-version=1','--raw-leaves'],body)).trim();cidOk=cid===b.cid;row('CID from content',cid);row('CID on chain',cidOk?'MATCH':'MISMATCH')}
 process.exitCode=same&&cidOk?0:1
}catch(e){console.error('FAIL',e.shortMessage||e.message);process.exitCode=1}finally{rpc.destroy()}
