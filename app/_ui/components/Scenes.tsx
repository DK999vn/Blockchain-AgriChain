// Flat animated pictures, one per page. Everything moves with CSS (app/motion.css), so the motion switch stops all of them.
const Leaf=({x,y,r,c='#2B936C',s=1}:{x:number;y:number;r:number;c?:string;s?:number})=><path transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} fill={c} d="M0 0C8 -14 26 -18 44 0C26 16 8 13 0 0ZM2 0L38 0"/>
const Bean=({x,y,r=0,s=1,c='#7A3B20',className}:{x:number;y:number;r?:number;s?:number;c?:string;className?:string})=><g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><g className={className}><ellipse rx="9" ry="12.5" fill={c}/><path d="M1 -12C-6 -4 6 4 -1 12" fill="none" stroke="#3B1712" strokeWidth="2.4"/></g></g>
const Hills=({a='#2B936C',b='#1F7F5E'}:{a?:string;b?:string})=><><path fill={a} d="M0 170Q60 112 130 146T270 128T420 150V220H0Z"/><path fill={b} d="M0 190Q90 150 190 176T420 172V220H0Z"/></>
const Block=({x,y,i,label}:{x:number;y:number;i:number;label?:string})=><g transform={`translate(${x} ${y})`}><g className="s-block" style={{animationDelay:i*.35+'s'}}><path fill="#F5B81F" d="M0 -30L28 -15V17L0 32L-28 17V-15Z"/><path fill="#FFD566" d="M0 -30L28 -15L0 1L-28 -15Z"/><path fill="#DDA20E" d="M0 1L28 -15V17L0 32Z"/>{label&&<text x="-14" y="17" fontSize="12" fontWeight="700" fill="#6B4700" textAnchor="middle" transform="skewY(27) translate(0 6)">{label}</text>}</g></g>

function Farm(){return <>
 <circle className="s-sun" cx="318" cy="70" r="34" fill="#F5B81F"/><g className="s-rays" style={{transformOrigin:'318px 70px'}}>{Array.from({length:10},(_,i)=><rect key={i} x="315" y="16" width="6" height="13" rx="3" fill="#F5B81F" transform={`rotate(${i*36} 318 70)`}/>)}</g>
 <Hills/><g fill="#0E5A45">{[0,1,2].map(r=>Array.from({length:9},(_,i)=><ellipse key={r+'-'+i} cx={18+i*48+r*16} cy={178+r*15} rx="17" ry="9"/>))}</g>
 {[96,196].map((x,k)=><g key={x} className="s-plant" style={{transformOrigin:x+'px 206px',animationDelay:k*-1.3+'s'}}><path d={`M${x} 206C${x+4} 160 ${x-6} 120 ${x+2} 62`} stroke="#8B5A3C" strokeWidth="6" fill="none" strokeLinecap="round"/>
  {[[150,-28],[150,208],[116,-32],[116,212],[84,-40],[84,220]].map(([y,r],i)=><Leaf key={i} x={x} y={y} r={r} s={1.05-i*.07} c={i%4<2?'#2B936C':'#46B083'}/>)}
  {[150,116,84].map((y,i)=><g key={y}>{[[-8,2],[7,4],[0,-6]].map(([a,b],j)=><circle key={j} cx={x+a} cy={y+b} r="7" fill={['#C4161C','#D8432A','#E98228'][(i+j)%3]}/>)}</g>)}</g>)}
 {[250,284].map((x,i)=><circle key={x} className="s-drop" style={{animationDelay:i*.9+'s'}} cx={x} cy="120" r="6" fill="#C4161C"/>)}
 <path d="M236 176h64l-9 32h-46Z" fill="#C9965E"/><path d="M236 176h64v7h-64Z" fill="#E0B47F"/></>}
function Lab(){return <>
 <rect x="24" y="186" width="372" height="12" rx="6" fill="#54251C"/>{Array.from({length:18},(_,i)=><Bean key={i} x={66+(i%9)*31} y={i>8?160:178} r={i*47} s={.95} c={['#7A3B20','#94502D','#66301A'][i%3]}/>)}
 <g className="s-scan"><path d="M168 138L206 184" stroke="#A9735A" strokeWidth="14" strokeLinecap="round"/><circle cx="132" cy="96" r="54" fill="#DDF3FA" fillOpacity=".5" stroke="#F5B81F" strokeWidth="11"/><path d="M100 82Q112 60 134 58" stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none"/></g>
 {[290,340].map((x,i)=><g key={x}><path d={`M${x-12} 96V136L${x-24} 178Q${x-26} 186 ${x-17} 186H${x+17}Q${x+26} 186 ${x+24} 178L${x+12} 136V96Z`} fill="#EAF0EE" fillOpacity=".92"/><path d={`M${x-17} 154L${x-24} 178Q${x-26} 186 ${x-17} 186H${x+17}Q${x+26} 186 ${x+24} 178L${x+17} 154Z`} fill={i?'#F5B81F':'#2B936C'}/>{[0,1,2].map(j=><circle key={j} className="s-bubble" style={{animationDelay:j*.7+i*.4+'s'}} cx={x-7+j*7} cy="172" r="4" fill="#fff"/>)}</g>)}
 <g className="s-pop" style={{transformOrigin:'238px 52px'}}><circle cx="238" cy="52" r="24" fill="#2B936C"/><path className="s-check" d="M226 52l9 9 16-18" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/></g></>}
function Van(){return <>
 <circle cx="80" cy="58" r="26" fill="#F5B81F"/><g className="s-far">{[0,420].map(x=><g key={x} transform={`translate(${x} 0)`}><path fill="#7A3A2C" d="M0 150L70 88L128 140L206 74L290 142L350 104L420 150V200H0Z"/></g>)}</g>
 <g className="s-near">{[0,420].map(x=><g key={x} transform={`translate(${x} 0)`}><path fill="#1F7F5E" d="M0 168Q60 138 120 160T240 156T420 168V200H0Z"/>{[40,150,300,370].map(t=><path key={t} fill="#2B936C" d={`M${t} 120l20 46h-40Z`}/>)}</g>)}</g>
 <rect y="180" width="420" height="40" fill="#2B1511"/><g className="s-road">{Array.from({length:12},(_,i)=><rect key={i} x={i*70} y="198" width="36" height="5" rx="2.5" fill="#F5B81F"/>)}</g>
 <g className="s-truck"><rect x="118" y="86" width="132" height="86" rx="7" fill="#EAF0EE"/><path d="M118 108h132v12H118Z" fill="#0E5A45"/>{[150,184,218].map((x,i)=><Bean key={x} x={x} y={144} r={i*30+15}/>)}<path d="M254 108h36q8 0 12 7l16 26v31h-64Z" fill="#0E5A45"/><path d="M264 118h23l14 23h-37Z" fill="#A6DCEB"/><rect x="108" y="168" width="214" height="10" rx="5" fill="#54251C"/><rect x="310" y="152" width="9" height="10" rx="3" fill="#FFD566"/>
  {[158,284].map(x=><g key={x}><circle cx={x} cy="180" r="19" fill="#120705"/><g className="s-wheel" style={{transformOrigin:x+'px 180px'}}><circle cx={x} cy="180" r="9" fill="#EBD9D2"/><path d={`M${x-14} 180h28M${x} 166v28`} stroke="#EBD9D2" strokeWidth="3"/></g></g>)}</g>
 {[0,1,2].map(i=><circle key={i} className="s-smoke" style={{animationDelay:i*.45+'s'}} cx="104" cy="170" r="8" fill="#EBD9D2"/>)}</>}
function Cafe(){return <>
 <path d="M60 30h300v12H60Z" fill="#8B5A3C"/>{Array.from({length:10},(_,i)=><path key={i} className="s-flap" style={{animationDelay:i*-.13+'s'}} d={`M${60+i*30} 42h30v28a15 15 0 0 1-30 0Z`} fill={i%2?'#FFF6E6':'#C4161C'}/>)}
 <rect x="30" y="196" width="360" height="12" rx="6" fill="#8B5A3C"/>
 {[186,210,234].map((x,i)=><path key={x} className="s-steam" style={{animationDelay:i*.6+'s'}} d={`M${x} 122q-10 -12 0 -22t0 -22`} fill="none" stroke="#EBD9D2" strokeWidth="6" strokeLinecap="round"/>)}
 <path d="M150 130h120q0 62-34 66h-52q-34-4-34-66Z" fill="#FFF6E6"/><path d="M268 142h12a20 20 0 0 1 0 40h-22" fill="none" stroke="#FFF6E6" strokeWidth="10"/><ellipse cx="210" cy="131" rx="60" ry="9" fill="#4A2113"/><Leaf x={192} y={162} r={0} s={.85} c="#2B936C"/>
 {[84,108,330,352].map((x,i)=><Bean key={x} x={x} y={184} r={i*50+20} className="s-hop"/>)}</>}
function Keys(){
 const at=[[96,60],[330,60],[70,160],[352,160]]
 return <>{at.map(([x,y],i)=><path key={i} className="s-dash" style={{animationDelay:i*-.4+'s'}} d={`M210 112L${x} ${y}`} stroke="#F5B81F" strokeWidth="4" strokeDasharray="3 11" strokeLinecap="round"/>)}
 {at.map(([x,y],i)=><g key={i} className="s-float" style={{animationDelay:i*-.8+'s'}}><circle cx={x} cy={y} r="31" fill={['#2B936C','#7EC3DB','#E98228','#C4161C'][i]}/>
  {[<Leaf key="l" x={x-20} y={y+2} r={-14} s={.9} c="#EAF0EE"/>,<g key="m" stroke="#2B1511" strokeWidth="5" fill="none"><circle cx={x-3} cy={y-3} r="11"/><path d={`M${x+6} ${y+6}l9 9`} strokeLinecap="round"/></g>,<path key="t" d={`M${x-17} ${y-9}h19v18h-19zM${x+4} ${y-3}h8l5 6v6h-13z`} fill="#2B1511"/>,<path key="c" d={`M${x-13} ${y-8}h22q0 20-7 21h-8q-7-1-7-21ZM${x+9} ${y-4}h5v9h-6`} fill="#FFF6E6"/>][i]}</g>)}
 <g className="s-turn" style={{transformOrigin:'210px 112px'}}><path d="M210 58L257 85V139L210 166L163 139V85Z" fill="#F5B81F"/><path d="M210 58L257 85L210 112L163 85Z" fill="#FFD566"/></g><g fill="#3B1712"><circle cx="210" cy="106" r="11"/><path d="M205 110h10l4 24h-18Z"/></g></>}
function Chain(){return <><path className="s-dash" d="M40 116H400" stroke="#EBD9D2" strokeWidth="5" strokeDasharray="4 12" strokeLinecap="round"/>{[64,142,220,298].map((x,i)=><Block key={x} x={x} y={116+(i%2?-12:10)} i={i}/>)}<g className="s-fall"><Block x={372} y={112} i={0}/></g>{[100,180,262].map((x,i)=><Bean key={x} x={x} y={190} r={i*60} s={.9} className="s-hop"/>)}</>}
function Scan(){
 const cells=Array.from({length:49},(_,i)=>i).filter(i=>{const x=i%7,y=(i-x)/7;const eye=(a:number,b:number)=>x>=a&&x<a+2&&y>=b&&y<b+2;return eye(0,0)||eye(5,0)||eye(0,5)||((i*37+11)%5<2)})
 return <><g className="s-sway" style={{transformOrigin:'120px 200px'}}><path d="M58 96Q48 60 84 62H156Q192 60 182 96Q206 150 186 196Q180 208 160 208H80Q60 208 54 196Q34 150 58 96Z" fill="#C9965E"/><path d="M80 62Q90 40 120 42T160 62Z" fill="#B07F48"/><path d="M78 62h84" stroke="#0E5A45" strokeWidth="8" strokeLinecap="round"/><rect x="76" y="92" width="88" height="88" rx="6" fill="#fff"/>{cells.map(i=><rect key={i} x={82+(i%7)*11} y={98+Math.floor(i/7)*11} width="10" height="10" fill="#2B1511"/>)}</g>
 <g className="s-phone"><rect x="236" y="42" width="104" height="172" rx="16" fill="#120705"/><rect x="244" y="54" width="88" height="148" rx="7" fill="#EAF0EE"/><path d="M256 78v-10h12M320 78v-10h-12M256 138v10h12M320 138v10h-12" fill="none" stroke="#0E5A45" strokeWidth="5" strokeLinecap="round"/>{cells.slice(0,22).map(i=><rect key={i} x={266+(i%7)*7} y={80+Math.floor(i/7)*12} width="6" height="10" fill="#2B1511"/>)}<rect className="s-laser" x="254" y="72" width="68" height="4" rx="2" fill="#C4161C"/><g className="s-pop" style={{transformOrigin:'288px 176px'}}><circle cx="288" cy="176" r="15" fill="#2B936C"/><path className="s-check" d="M280 176l6 6 10-12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/></g></g></>}

const pictures:Record<string,()=>React.ReactNode>={producer:Farm,inspector:Lab,carrier:Van,retailer:Cafe,admin:Keys,explorer:Chain,verify:Scan}
export function Picture({name}:{name:string}){
 const Draw=pictures[name]
 return Draw?<svg className={'picture'+(name==='producer'||name==='carrier'?' wide':'')} viewBox="0 0 420 220" aria-hidden="true"><Draw/></svg>:null
}
// Title band of every page except the home page.
const bands:Record<string,string>={inspector:'p-inspector',verify:'p-verify',retailer:'p-retailer',admin:'p-dark',explorer:'p-dark'} // spelled out so Tailwind keeps them
export function PageHead({name,title,text}:{name:string;title:string;text:string}){
 return <div className={'page-head '+(bands[name]||'')}><div><h1>{title}</h1><p>{text}</p></div><Picture name={name}/></div>
}
// Leaves and cherries drifting through a dark band.
export function Drift({n=14}:{n?:number}){
 return <div className="drift" aria-hidden="true">{Array.from({length:n},(_,i)=><svg key={i} viewBox="-24 -20 72 40" style={{left:42+(i*61+7)%56+'%',width:16+(i*7)%22,animationDuration:11+(i*5)%9+'s',animationDelay:-(i*3.7)%17+'s'}}>{i%3===2?<circle cx="10" r="13" fill={['#C4161C','#E98228','#F5B81F'][i%9/3|0]}/>:<Leaf x={-8} y={0} r={0} c={i%2?'#2B936C':'#D9A860'}/>}</svg>)}</div>
}
// Beans and leaves thrown once when a transaction is confirmed.
export function Burst(){
 return <div className="burst" aria-hidden="true">{Array.from({length:34},(_,i)=>{const a=i*2.4,d=150+(i*53)%260;return <svg key={i} viewBox="-24 -20 72 40" style={{'--x':Math.cos(a)*d*1.7+'px','--y':Math.sin(a)*d*.6-140+'px','--r':i*97+'deg',animationDelay:(i%6)*.03+'s'} as React.CSSProperties}>{i%3?<Bean x={6} y={0} r={70} c={['#7A3B20','#C4161C','#F5B81F','#E98228'][i%4]}/>:<Leaf x={-8} y={0} r={0}/>}</svg>})}</div>
}
