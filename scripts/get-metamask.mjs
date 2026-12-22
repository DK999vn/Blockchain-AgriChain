// Downloads the MetaMask release used by metamask-e2e.mjs from MetaMask's own GitHub releases, checks its SHA-256 and unpacks it
// into .metamask/ext. A file with any other checksum is deleted, never unpacked.
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,rmSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
const VERSION='13.61.1',SHA='8ca334c5d086f2b269c7f7f820b90ce631282d1074780127b0a06c673f3b3d1c'
if(existsSync('.metamask/ext/manifest.json')){console.log('MetaMask is already in .metamask/ext');process.exit(0)}
const res=await fetch(`https://github.com/MetaMask/metamask-extension/releases/download/v${VERSION}/metamask-chrome-${VERSION}.zip`)
if(!res.ok)throw Error('download failed: HTTP '+res.status)
const data=Buffer.from(await res.arrayBuffer()),got=createHash('sha256').update(data).digest('hex')
if(got!==SHA)throw Error('checksum mismatch, nothing was unpacked: '+got)
mkdirSync('.metamask/ext',{recursive:true});writeFileSync('.metamask/mm.zip',data)
const r=process.platform==='win32'?spawnSync('tar',['-xf','.metamask/mm.zip','-C','.metamask/ext'],{stdio:'inherit'}):spawnSync('unzip',['-q','.metamask/mm.zip','-d','.metamask/ext'],{stdio:'inherit'})
rmSync('.metamask/mm.zip')
if(r.status!==0)throw Error('could not unpack the archive')
console.log('MetaMask '+VERSION+' checked (SHA-256) and unpacked to .metamask/ext')
