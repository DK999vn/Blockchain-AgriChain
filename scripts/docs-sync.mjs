// Fills the results block of TESTING.md from the files in evidence/, so the numbers in the documents are never typed by hand.
//   node scripts/docs-sync.mjs          rewrite the block
//   node scripts/docs-sync.mjs --check  fail when the block is out of date (used by CI)
import {readFileSync,writeFileSync} from 'node:fs'
const file='TESTING.md',begin='<!-- results:begin -->',end='<!-- results:end -->'
const log=name=>readFileSync(`evidence/${name}.log`,'utf8'),json=name=>JSON.parse(readFileSync(`evidence/${name}.json`,'utf8'))
const find=(text,re,what)=>{const m=text.match(re);if(!m)throw Error('Not found in evidence: '+what);return m.slice(1)}
const run=json('run'),gas=json('gas'),stack=log('full-stack'),qa=log('qa')
const seconds=name=>{const s=run.steps.find(s=>s.name===name);if(!s)throw Error('Step missing in run.json: '+name);return s}
const [tests]=find(log('contract-tests'),/(\d+) passing/,'contract tests')
if(/\d+ failing/.test(log('contract-tests')))throw Error('Contract tests are failing')
const [stmts,branches,funcs,lines]=find(log('coverage'),/AgriChain\.sol \|\s+([\d.]+) \|\s+([\d.]+) \|\s+([\d.]+) \|\s+([\d.]+)/,'coverage')
const [http]=find(qa,/TOTAL (\d+) HTTP\/demo/,'qa')
const count=(text,re,what)=>find(text,re,what)[0]
const rows=[
 ['Hợp đồng: đơn vị, biên, fuzz, bất biến','`npm test`',`${tests} bài`,'contract-tests'],
 ['Độ phủ hợp đồng','`npm run coverage`',`câu lệnh ${stmts} %, nhánh ${branches} %, hàm ${funcs} %, dòng ${lines} %`,'coverage'],
 ['Kiểu dữ liệu và lint','`npm run typecheck`, `npm run lint`','0 lỗi, 0 cảnh báo','typecheck'],
 ['API và Demo Mode, tích hợp mô phỏng','`npm run qa`',`${http} khẳng định HTTP + 5 bộ kiểm tra`,'qa'],
 ['Bàn phím','`npm run keyboard`',`${json('keyboard-check').results.length} kiểm tra`,'keyboard'],
 ['Phụ thuộc khi chạy thật','`npm audit --omit=dev`',count(log('npm-audit'),/found (\d+) vulnerabilities/,'audit')+' lỗ hổng','npm-audit'],
 ['Lỗi thật trên Hardhat, Next.js, Kubo','`npm run live`',`${json('live-failures').results.length} ca`,'full-stack'],
 ['Giao diện với ví (shim EIP-1193)','`npm run live`',`${json('ui-e2e').results.length} kiểm tra`,'full-stack'],
 ['Vòng đời đầy đủ qua giao diện','`npm run live`',`${json('ui-lifecycle').steps.length} giao dịch có receipt`,'full-stack'],
 ['Chuyển quản trị và cảm biến ký số','`npm run ui-admin`',`${json('ui-admin').results.length} kiểm tra`,'full-stack'],
 ['Bảo mật web và API','`npm run security`',count(stack,/security-check: (\d+) checks/,'security')+' kiểm tra','full-stack'],
 ['Trợ năng WCAG 2.1 A/AA (axe-core)','`npm run a11y`',count(stack,/a11y-check: (\d+) page views, 0 /,'a11y')+' lượt xem, 0 vi phạm','full-stack'],
 ['Tách Demo Mode và Web3 Mode','`node scripts/mode-check.mjs`',`${json('mode-check').results.length} kiểm tra`,'full-stack'],
 ['MetaMask thật '+json('metamask-e2e').metamask.replace(/\.0$/,''),'`npm run metamask`',count(stack,/metamask-e2e: (\d+) checks/,'metamask')+' kiểm tra','full-stack'],
 ['Diễn tập cấu hình Sepolia (chain cục bộ)','`npm run rehearse-public`',((log('public-rehearsal').match(/^PASS /gm)||[]).length-(/PASS temp copy/.test(log('public-rehearsal'))?1:0))+' kiểm tra','public-rehearsal'],
 ['Diễn tập `npm run sepolia` (ví và Pinata giả lập)','`npm run rehearse-sepolia`',count(log('sepolia-rehearsal'),/rehearse-sepolia: (\d+) checks/,'sepolia rehearsal')+' kiểm tra','sepolia-rehearsal']
]
const failed=run.steps.filter(s=>!s.ok).map(s=>s.name)
if(run.status!=='passed'||failed.length)throw Error('evidence/run.json is not a passing run: '+failed.join(', '))
const block=[begin,'',`Lần chạy ${run.finished.slice(0,16).replace('T',' ')} UTC, Node ${run.node}, ${run.platform}. Kết quả chung: **đạt**.`,'',
 '| Nhóm kiểm thử | Lệnh | Kết quả | Nhật ký |','|---|---|---|---|',
 ...rows.map(([a,b,c,d])=>{seconds(d);return `| ${a} | ${b} | ${c} | [${d}.log](evidence/${d}.log) |`}),'',
 'Gas đo bằng `npm run gas`:','','| Thao tác | Gas |','|---|---:|',
 ...Object.entries(gas).filter(([k])=>k!=='listPage10').map(([k,v])=>`| ${k==='deploy'?'triển khai hợp đồng':'`'+k+'`'} | ${v.toLocaleString('de-DE')} |`),'',end].join('\n')
const text=readFileSync(file,'utf8').replace(/\r\n/g,'\n'),a=text.indexOf(begin),b=text.indexOf(end)
if(a<0||b<0)throw Error('Markers missing in '+file)
const next=text.slice(0,a)+block+text.slice(b+end.length)
if(process.argv.includes('--check')){
 if(next!==text){console.error('TESTING.md does not match evidence/. Run: npm run docs');process.exit(1)}
 console.log('PASS docs match evidence')
}else{writeFileSync(file,next);console.log('TESTING.md updated')}
