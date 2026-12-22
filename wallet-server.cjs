const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const port=Number(process.env.AGRI_PORT||3000)
const files={'/wallet.html':'text/html','/wallet.js':'text/javascript'}
const server=http.createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
 if(req.headers.host!=='127.0.0.1:'+port||req.method!=='GET'){res.writeHead(403);return res.end()}
 const name=req.url==='/'?'/wallet.html':req.url
 if(name==='/wallet-config.json'){
  const {address,chain}=JSON.parse(fs.readFileSync(path.join(__dirname,'deployment.json'),'utf8'))
  res.writeHead(200,{'Content-Type':'application/json'})
  return res.end(JSON.stringify({address,chain,app:false}))
 }
 if(!Object.hasOwn(files,name)){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':files[name]+'; charset=utf-8'})
 res.end(fs.readFileSync(path.join(__dirname,'public',name)))
})
server.on('error',err=>{console.error(err.code==='EADDRINUSE'?'Port '+port+' is occupied. Close the demo first or set AGRI_PORT.':err.message);process.exitCode=1})
server.listen(port,'127.0.0.1',()=>{
 console.log('http://127.0.0.1:'+port+'/wallet.html  |  Ctrl+C to stop')
 if(process.argv.includes('--open')&&process.platform==='win32'){
  const edge=['ProgramFiles(x86)','ProgramFiles','LOCALAPPDATA'].map(k=>path.join(process.env[k]||'','Microsoft/Edge/Application/msedge.exe')).find(f=>fs.existsSync(f))
  if(edge)require('node:child_process').spawn(edge,['http://127.0.0.1:'+port+'/wallet.html'],{stdio:'ignore',detached:true}).unref()
 }
})
module.exports=server
