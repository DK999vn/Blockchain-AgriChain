const fs=require('node:fs')
const name=process.argv[2]
if(!/^[a-z0-9-]+$/.test(name))throw Error('name')
const dest='../checkpoints/'+name
fs.mkdirSync(dest,{recursive:true})
for(const f of fs.readdirSync('.'))if(/^(app|contracts|scripts|lib|test|vendor|public|docs|evidence)$|\.(js|cjs|html|md|cmd|sql)$|^(package(-lock)?|tsconfig|deployment)\.json$|^\.env\.example$/.test(f))fs.cpSync(f,dest+'/'+f,{recursive:true})

