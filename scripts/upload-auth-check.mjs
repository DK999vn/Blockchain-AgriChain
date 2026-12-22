// Exercises the REAL lib/upload-auth.ts + lib/state.ts (compiled with the TypeScript compiler) with real ethers
// signatures. Only the on-chain role lookup is replaced by a function, so no node is needed.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import ts from 'typescript'
import {Wallet,id} from 'ethers'
const root=resolve(import.meta.dirname,'..')
const cache=join(root,'node_modules','.cache');mkdirSync(cache,{recursive:true})
const work=mkdtempSync(join(cache,'agri-auth-'))
const out=join(work,'lib');mkdirSync(out,{recursive:true})
for(const f of ['state','upload-message','upload-auth']){
 const src=readFileSync(join(root,'lib',f+'.ts'),'utf8').replace("'../deployment.json'","'./deployment.json'")
 writeFileSync(join(out,f+'.js'),ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)
}
const real=JSON.parse(readFileSync(join(root,'deployment.json'),'utf8'))
writeFileSync(join(out,'deployment.json'),JSON.stringify({chain:real.chain,address:real.address||'0x5FbDB2315678afecb367f032d93F642f64180aa3',abi:[]}))
process.env.AGRI_STATE_DIR=join(work,'state')
const require=createRequire(import.meta.url)
const load=()=>{for(const k of Object.keys(require.cache))if(k.startsWith(out))delete require.cache[k];return {auth:require(join(out,'upload-auth.js')),msg:require(join(out,'upload-message.js')),state:require(join(out,'state.js'))}}
let {auth,msg,state}=load()
const config=JSON.parse(readFileSync(join(out,'deployment.json'),'utf8'))
const producer=Wallet.createRandom(),other=Wallet.createRandom()
const roleOf=async w=>w.toLowerCase()===producer.address.toLowerCase()
const body=JSON.stringify({id:'AUTH-1'}),digest=id(body)
const now=Date.now()
const sign=async(w,{b=digest,challenge}={})=>{
 const c=challenge||auth.issueChallenge(now)
 const signature=await w.signMessage(msg.uploadMessage({chain:config.chain,contract:config.address,digest:b,nonce:c.nonce,expires:c.expires}))
 return {challenge:c,headers:new Headers({'x-agri-nonce':c.nonce,'x-agri-expires':String(c.expires),'x-agri-signature':signature})}
}
let n=0;const pass=m=>console.log('PASS',++n,m)

{const {headers}=await sign(producer);const r=await auth.authorize(headers,digest,roleOf,now);assert.equal(r.ok,true);assert.equal(r.wallet,producer.address);pass('valid producer signature is accepted')}
{const {headers}=await sign(producer);const r1=await auth.authorize(headers,digest,roleOf,now),r2=await auth.authorize(headers,digest,roleOf,now)
 assert.equal(r1.ok,true);assert.equal(r2.ok,false);assert.equal(r2.status,401);assert.match(r2.error,/đã được dùng/);pass('the same nonce cannot be used twice')}
{const {headers}=await sign(producer,{b:id('another body')});const r=await auth.authorize(headers,digest,roleOf,now)
 assert.equal(r.ok,false);assert.equal(r.status,403);pass('a signature over a different body does not authorise this body (recovers to a stranger)')}
{const {headers}=await sign(other);const r=await auth.authorize(headers,digest,roleOf,now);assert.equal(r.ok,false);assert.equal(r.status,403);pass('a valid signature from a wallet without the Producer role is refused (403)')}
{const {headers}=await sign(producer);headers.set('x-agri-signature','0x'+'12'.repeat(65));const r=await auth.authorize(headers,digest,roleOf,now);assert.equal(r.ok,false);assert.equal(r.status,401);pass('malformed signature is refused (401)')}
{const {headers}=await sign(producer);headers.delete('x-agri-signature');assert.equal((await auth.authorize(headers,digest,roleOf,now)).status,401);assert.equal((await auth.authorize(new Headers(),digest,roleOf,now)).status,401);pass('missing headers are refused (401)')}
{const c=auth.issueChallenge(now),late=now+(auth.CHALLENGE_SECONDS+5)*1000
 const {headers}=await sign(producer,{challenge:c});const r=await auth.authorize(headers,digest,roleOf,late);assert.equal(r.ok,false);assert.equal(r.status,401);assert.match(r.error,/hết hạn/);pass('an expired challenge is refused')}
{const c=auth.issueChallenge(now),parts=c.nonce.split('.'),forged={nonce:parts[0]+'.'+parts[1]+'.'+'0'.repeat(64),expires:c.expires}
 const {headers}=await sign(producer,{challenge:forged});const r=await auth.authorize(headers,digest,roleOf,now);assert.equal(r.ok,false);assert.equal(r.status,401);assert.match(r.error,/không do máy chủ cấp/);pass('a nonce that the server did not issue (bad HMAC) is refused')}
{const c=auth.issueChallenge(now),stretched={nonce:c.nonce,expires:c.expires+100000}
 const {headers}=await sign(producer,{challenge:stretched});assert.equal((await auth.authorize(headers,digest,roleOf,now)).ok,false);pass('changing the expiry of an issued challenge is refused')}
{const {headers}=await sign(producer);const r=await auth.authorize(headers,digest,async()=>{throw Error('rpc down')},now);assert.equal(r.ok,false);assert.equal(r.status,503);pass('role lookup failure gives 503, not an accidental allow')}
// durability: a new process (module reload) still remembers spent nonces and rate buckets
{const {headers}=await sign(producer);assert.equal((await auth.authorize(headers,digest,roleOf,now)).ok,true)
 ;({auth,msg,state}=load())
 assert.equal((await auth.authorize(headers,digest,roleOf,now)).status,401);pass('spent nonces survive a restart (state is on disk)')}
{const k='ip:test';let allowed=0;for(let i=0;i<5;i++)if(state.hit(k,3,60000,now))allowed++
 assert.equal(allowed,3);({auth,msg,state}=load());assert.equal(state.hit(k,3,60000,now+1000),false,'bucket survives reload');assert.equal(state.hit(k,3,60000,now+61000),true)
 pass('rate limit buckets are shared through disk and slide with time')}
{let ok=0,limited=0;for(let i=0;i<25;i++){const {headers}=await sign(producer);const r=await auth.authorize(headers,digest,roleOf,now+120000);r.ok?ok++:r.status===429&&limited++}
 assert.ok(ok>0&&limited>0);pass('per-wallet limit returns 429 after the quota ('+ok+' allowed, '+limited+' limited)')}
assert.ok(existsSync(join(work,'state','nonces.json')))
{const helper=require('./signed-upload.cjs'),sample={chain:31337,contract:'0xAbC',digest:'0x12',nonce:'n.1.t',expires:1}
 assert.equal(helper.message(sample),msg.uploadMessage(sample));n++;console.log('PASS',n,'test helper message equals lib/upload-message.ts (no drift)')}
rmSync(work,{recursive:true,force:true})
console.log('TOTAL',n,'upload-auth checks passed')
