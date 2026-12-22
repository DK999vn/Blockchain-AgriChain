// A robusta branch drawn in code: leaf pairs and cherry clusters, ripening from the tip (green) to the base (red).
const ripeness=['#9DB84B','#C9BE3C','#F5B81F','#E98228','#D8432A','#C4161C','#A80F1B']
const leafTones=['#1F7F5E','#17694E','#2B936C','#11573F']
// Deterministic pseudo-random numbers, so server and client draw the same branch.
const noise=(n:number)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}
const r=(n:number)=>Math.round(n*10)/10
const nodes=Array.from({length:7},(_,i)=>{const t=i/6;return {t,x:70+t*600,y:250-Math.sin(t*2.6)*96+t*70}})
const stem='M20 268 '+nodes.map(n=>`L${r(n.x)} ${r(n.y)}`).join(' ')+' L800 300'

function Leaf({x,y,angle,size,tone}:{x:number;y:number;angle:number;size:number;tone:string}){
 const L=size,W=size*.21
 const veins=[.2,.34,.48,.62,.76].flatMap(p=>[1,-1].map(s=>`M${r(L*p)} 0Q${r(L*(p+.04))} ${r(s*W*.4)} ${r(L*(p+.09))} ${r(s*W*(.78-Math.abs(p-.4)*.95))}`))
 return <g transform={`translate(${r(x)} ${r(y)}) rotate(${r(angle)})`}>
  <path fill={tone} d={`M0 0C${r(L*.14)} ${r(-W*.9)} ${r(L*.34)} ${r(-W*1.28)} ${r(L*.55)} ${r(-W)}S${r(L*.86)} ${r(-W*.3)} ${r(L)} 0C${r(L*.86)} ${r(W*.3)} ${r(L*.76)} ${r(W*.75)} ${r(L*.55)} ${r(W)}S${r(L*.14)} ${r(W*.9)} 0 0Z`}/>
  <path fill="#fff" opacity=".09" d={`M0 0C${r(L*.14)} ${r(-W*.9)} ${r(L*.34)} ${r(-W*1.28)} ${r(L*.55)} ${r(-W)}S${r(L*.86)} ${r(-W*.3)} ${r(L)} 0Z`}/>
  <path fill="none" stroke="#8FC7A4" strokeOpacity=".55" strokeWidth="1.3" d={'M0 0L'+r(L*.97)+' 0'+veins.join('')}/>
 </g>
}
function Cluster({x,y,i}:{x:number;y:number;i:number}){
 const count=i<1?4:i<3?7:9
 return <>{Array.from({length:count},(_,k)=>{
  const a=k/count*Math.PI*2+noise(i*9+k)*.7,d=k%3===0?9:21+noise(i+k*3)*7,R=12.5+noise(i*5+k)*3
  const cx=x+Math.cos(a)*d*1.15,cy=y+Math.sin(a)*d*.82+4
  const tone=ripeness[Math.max(0,Math.min(6,Math.round(i+noise(i*17+k*5)*1.6-.8)))]
  return <g key={k}><ellipse cx={r(cx)} cy={r(cy)} rx={r(R)} ry={r(R*1.1)} fill={tone} stroke="#3B1712" strokeWidth="1.4" strokeOpacity=".45"/>
   <ellipse cx={r(cx-R*.35)} cy={r(cy-R*.45)} rx={r(R*.26)} ry={r(R*.18)} fill="#fff" opacity=".55"/>
   <circle cx={r(cx+R*.22)} cy={r(cy+R*.62)} r="1.9" fill="#3B1712" opacity=".55"/></g>
 })}</>
}
export function Branch(){
 return <svg className="branch" viewBox="-10 20 770 480" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
  {nodes.map((n,i)=><g key={'b'+i}><Leaf x={n.x} y={n.y} angle={-128+n.t*30} size={118+n.t*66} tone={leafTones[i%4]}/><Leaf x={n.x} y={n.y} angle={118-n.t*26} size={112+n.t*62} tone={leafTones[(i+2)%4]}/></g>)}
  <path d={stem} fill="none" stroke="#8B5A3C" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round"/>
  <path d={stem} fill="none" stroke="#B07B56" strokeWidth="2.5" strokeLinejoin="round" transform="translate(0 -2)"/>
  <Leaf x={24} y={267} angle={176} size={60} tone={leafTones[2]}/>
  {nodes.map((n,i)=><Cluster key={i} x={n.x} y={n.y} i={i}/>)}
 </svg>
}
