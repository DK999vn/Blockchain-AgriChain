// The home page scene: a slice of Đắk Lắk with the road a lot of coffee takes. A truck carries sacks from the Ê Đê longhouse
// past the laboratory to the café, and every stop it passes lights up one more block of the chain above.
import {BoxGeometry,CatmullRomCurve3,Color,ConeGeometry,CylinderGeometry,ExtrudeGeometry,Group,IcosahedronGeometry,InstancedMesh,LatheGeometry,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,Shape,TorusGeometry,TubeGeometry,Vector2,Vector3} from 'three'
import {createStage,Kit,noise,smooth} from './stage'
import type {Api} from './stage'

const box=new BoxGeometry(1,1,1),ball=new IcosahedronGeometry(1,1),bead=new IcosahedronGeometry(1,0),rod=new CylinderGeometry(1,1,1,10),cone=new ConeGeometry(1,1,7)
const slab=(w:number,d:number,h:number,r:number)=>{
 const s=new Shape(),x=w/2,y=d/2;s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y)
 return new ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:6}).rotateX(-Math.PI/2)
}
const gable=(w:number,h:number,d:number,over=0)=>{ // roof prism; `over` leans the two ends outwards like a longhouse roof
 const g=new ExtrudeGeometry(new Shape([new Vector2(-d/2,0),new Vector2(d/2,0),new Vector2(0,h)]),{depth:w,bevelEnabled:false}).translate(0,0,-w/2).rotateY(Math.PI/2),p=g.attributes.position
 if(over)for(let i=0;i<p.count;i++)if(p.getY(i)>h*.5)p.setX(i,p.getX(i)+Math.sign(p.getX(i))*over)
 return g
}
const path=new CatmullRomCurve3([[-7.1,3.5],[-4.7,3.3],[-2.6,2.2],[-.9,.7],[1,.9],[2.7,2.5],[4.8,3],[7,2.2]].map(([x,z])=>new Vector3(x,.03,z)))
const STOPS=[.05,.4,.62,.8,.95]
const spots=[[-5.6,1.4],[-1,-2],[1.7,1.6],[4.6,.2],[6.7,1]].map(([x,z],i)=>new Vector3(x,[4.7,5.3,5.5,5.3,4.7][i],z))

function land(){
 const k=new Kit()
 k.put(slab(16.4,10.4,.5,1.6),'#4E9A54',[0,-.5,0]).put(slab(16.3,10.3,.55,1.6),'#A2492B',[0,-1.05,0]).put(slab(15.6,9.7,.7,1.6),'#7C321F',[0,-1.75,0]).put(slab(13.8,8.2,.8,1.8),'#5B2318',[0,-2.55,0]).put(slab(10,5.4,.7,1.8),'#431912',[0,-3.25,0])
 for(let i=0;i<16;i++)k.put(bead,['#5B2318','#7C321F','#431912'][i%3],[(noise(i)-.5)*11,-3.4-noise(i+40)*.9,(noise(i+80)-.5)*5.6],[i,i*2,0],.35+noise(i+9)*.5)
 // terraces of coffee behind the longhouse
 for(let s=0;s<3;s++)k.put(slab(7.2-s*1.5,3.6-s*1.05,.5,.7),['#5BA85C','#4E9A54','#64B163'][s],[-4.3-s*.65,s*.5,-3-s*.45])
 // road with a worn centre line
 for(const [w,c,y] of [[.62,'#C98A5E',.012],[.1,'#E8BE93',.03]] as const){const g=new TubeGeometry(path,90,w,6,false).scale(1,.045,1);k.put(g,c,[0,y,0])}
 // drying yard with cherries
 k.put(slab(2.3,1.3,.06,.15),'#E5CFA9',[-3.1,0,3.9]);for(let i=0;i<70;i++)k.put(bead,['#B3141B','#8F0F15','#D8432A','#6B2A1A'][i%4],[-3.1+(noise(i)-.5)*2,.1,3.9+(noise(i+200)-.5)*1],[0,i,0],.06)
 // meadow, stones, trees
 for(let i=0;i<80;i++){const x=(noise(i*3)-.5)*15.4,z=(noise(i*3+1)-.5)*9.4;if(z<-1&&x<-1)continue;k.put(cone,i%2?'#6FBF6A':'#3F8748',[x,.07,z],[0,i,0],[.05,.2,.05])}
 for(const [x,z,h] of [[1.6,-3.9,1.5],[2.7,-4.3,1.9],[3.8,-3.6,1.4],[7.2,-3.6,1.7],[6.4,-4.2,1.3],[-7.4,.2,1.3],[7.5,3.9,1.1],[-.2,4.4,1]]){
  k.put(rod,'#6B3A25',[x,h*.2,z],[0,0,0],[.09,h*.4,.09]);for(let i=0;i<3;i++)k.put(cone,['#1F7F5E','#17694E','#2B936C'][i],[x,h*(.45+i*.28),z],[0,i,0],[h*(.4-i*.09),h*.5,h*(.4-i*.09)])
 }
 return k
}
function bushes(k:Kit){
 let n=0
 const bush=(x:number,y:number,z:number)=>{
  n++;const s=.8+noise(n)*.35
  k.put(ball,'#17694E',[x,y+.2*s,z],[0,n,0],[.3*s,.26*s,.3*s]).put(ball,n%2?'#1F7F5E':'#2B936C',[x,y+.44*s,z],[0,n*2,0],[.21*s,.2*s,.21*s])
  for(let i=0;i<7;i++){const a=i*.9+n;k.put(bead,['#C4161C','#E98228','#C4161C','#F5B81F','#A80F1B'][(i+n)%5],[x+Math.cos(a)*.27*s,y+(.16+.09*(i%4))*s,z+Math.sin(a)*.27*s],[0,0,0],.055)}
 }
 for(let i=0;i<8;i++)bush(-7.3+i*.88,.5,-1.6)
 for(let i=0;i<6;i++)bush(-7.2+i*.86,1,-2.45)
 for(let i=0;i<7;i++)bush(-7.2+i*.62,1.5,-3.6)
 for(let i=0;i<5;i++)bush(-7.1+i*.62,1.5,-4.25)
}
function longhouse(k:Kit){
 const x=-5.5,z=1.15
 for(let i=0;i<6;i++)for(const s of [-.42,.42])k.put(rod,'#5B3322',[x-1.55+i*.62,.27,z+s],[0,0,0],[.045,.55,.045])
 k.put(box,'#8A5534',[x,.58,z],[0,0,0],[3.5,.08,1.1]).put(box,'#B97C4B',[x,.9,z],[0,0,0],[3.2,.56,.86])
 for(let i=0;i<12;i++)k.put(box,'#9A6239',[x-1.5+i*.272,.9,z+.44],[0,0,0],[.03,.56,.02])
 for(const d of [-.9,.1,1])k.put(box,'#3B1712',[x+d,.92,z+.445],[0,0,0],[.26,.3,.03])
 k.put(gable(3.7,.86,1.4,.34),'#D9A860',[x,1.16,z]).put(box,'#9C6B35',[x,2,z],[0,0,0],[4.3,.07,.09])
 for(let i=0;i<3;i++)k.put(box,'#8A5534',[x+1.85+i*.13,.44-i*.16,z],[0,0,0],[.14,.06,.44])
}
function laboratory(k:Kit){
 const x=-.8,z=-2
 k.put(box,'#EAF0EE',[x,.62,z],[0,0,0],[2.1,1.24,1.5]).put(box,'#0E5A45',[x,1.3,z],[0,0,0],[2.3,.14,1.7]).put(box,'#DCE6E2',[x+.35,1.62,z-.2],[0,0,0],[1.1,.55,.9]).put(box,'#0E5A45',[x+.35,1.93,z-.2],[0,0,0],[1.25,.1,1.05])
 for(const d of [-.68,0])k.put(box,'#7EC3DB',[x+d,.72,z+.76],[0,0,0],[.5,.44,.03])
 k.put(box,'#0E5A45',[x+.68,.42,z+.76],[0,0,0],[.42,.84,.04]).put(box,'#F5B81F',[x+.68,.95,z+.85],[0,0,0],[.62,.06,.3])
}
function cafe(k:Kit){
 const x=4.7,z=.2
 k.put(box,'#F3D9B1',[x,.65,z],[0,0,0],[2.3,1.3,1.5]).put(box,'#B3141B',[x,1.36,z],[0,0,0],[2.5,.14,1.7]).put(box,'#7EC3DB',[x-.42,.7,z+.76],[0,0,0],[1.05,.6,.03]).put(box,'#54251C',[x+.7,.46,z+.76],[0,0,0],[.46,.9,.04])
 for(let i=0;i<8;i++)k.put(box,i%2?'#FFF6E6':'#B3141B',[x-1.05+i*.3,1.12,z+1],[.55,0,0],[.3,.05,.62])
 for(const [a,b] of [[3.2,1.45],[6.3,.1]]){k.put(rod,'#8A5534',[a,.34,b],[0,0,0],[.3,.05,.3]).put(rod,'#54251C',[a,.17,b],[0,0,0],[.04,.34,.04]).put(rod,'#54251C',[a+.42,.12,b],[0,0,0],[.11,.24,.11]).put(rod,'#FFF6E6',[a,.42,b],[0,0,0],[.07,.1,.07])}
 // customer reading the code on a sack
 k.put(rod,'#1F5F8B',[6.75,.3,1.05],[0,0,0],[.12,.6,.1]).put(ball,'#E8B48A',[6.75,.76,1.05],[0,0,0],.15).put(ball,'#2B1511',[6.75,.82,1],[0,0,0],[.16,.13,.15]).put(box,'#2B1511',[6.6,.55,1.24],[-.5,.4,0],[.12,.2,.03]).put(ball,'#C9A06B',[6.35,.22,1.35],[0,.4,0],[.24,.28,.16])
}
function truck(){
 const g=new Group(),k=new Kit()
 k.put(box,'#0E5A45',[.5,.42,0],[0,0,0],[.44,.46,.56]).put(box,'#A6DCEB',[.6,.52,0],[0,0,0],[.28,.2,.585]).put(box,'#A6DCEB',[.715,.52,0],[0,0,0],[.03,.2,.46]).put(box,'#54251C',[-.18,.24,0],[0,0,0],[.95,.09,.6]).put(box,'#F5B81F',[.74,.24,0],[0,0,0],[.05,.09,.56])
 for(const s of [-.3,.3])k.put(box,'#8A5534',[-.18,.36,s],[0,0,0],[.95,.16,.03]).put(bead,'#FFF3C4',[.735,.34,s*.66],[0,0,0],.045)
 for(let i=0;i<7;i++)k.put(ball,i%2?'#D8B47C':'#C9A06B',[-.5+(i%4)*.22,.42+(i>3?.18:0),(i%2?.13:-.13)],[0,i,0],[.16,.12,.15])
 g.add(k.build());const wheels:Object3D[]=[]
 for(const x of [.46,-.42])for(const z of [-.3,.3]){const w=new Kit().put(rod,'#2B1511',[0,0,0],[Math.PI/2,0,0],[.15,.1,.15]).put(box,'#EBD9D2',[0,0,0],[0,0,.6],[.13,.05,.115]).build();w.position.set(x,.15,z);g.add(w);wheels.push(w)}
 return {g,wheels}
}
function elephant(){
 const g=new Group(),grey='#8C8790',dark='#77727C',body=new Kit().put(ball,grey,[0,.62,0],[0,0,0],[.52,.38,.34]).put(ball,grey,[.55,.76,0],[0,0,0],[.25,.26,.23]).put(bead,'#2B1511',[.72,.83,.15],[0,0,0],.03).put(bead,'#2B1511',[.72,.83,-.15],[0,0,0],.03).put(cone,'#FFF6E6',[.78,.58,.1],[0,0,-2.3],[.035,.22,.035]).put(cone,'#FFF6E6',[.78,.58,-.1],[0,0,-2.3],[.035,.22,.035])
 body.put(box,'#B3141B',[-.02,.97,0],[0,0,0],[.44,.05,.42]).put(box,'#F5B81F',[-.02,.99,0],[0,0,0],[.3,.05,.32]);g.add(body.build())
 const legs=[[.28,.18],[.28,-.18],[-.3,.18],[-.3,-.18]].map(([x,z])=>{const l=new Group(),m=new Kit().put(rod,dark,[0,-.2,0],[0,0,0],[.1,.42,.1]).build();l.position.set(x,.42,z);l.add(m);g.add(l);return l})
 const ears=[1,-1].map(s=>{const e=new Group(),m=new Kit().put(ball,dark,[-.05,-.03,s*.13],[0,0,0],[.05,.22,.19]).build();e.position.set(.48,.82,s*.2);e.add(m);g.add(e);return e})
 const trunk=new Group();trunk.position.set(.76,.7,0);let at:Object3D=trunk;for(let i=0;i<5;i++){const j=new Group();j.add(new Kit().put(rod,grey,[0,-.07,0],[0,0,0],[.075-i*.009,.16,.075-i*.009]).build());if(i)j.position.y=-.13;at.add(j);at=j}
 g.add(trunk);return {g,legs,ears,trunk}
}

export function mount(canvas:HTMLCanvasElement):Api{
 const look=new Vector3(0,.6,0),aim=look.clone();let zoom=1,near=1,focus=-1,mx=0,my=0,px=0,py=0
 const s=createStage(canvas,{fov:26,sun:[9,13,7],draw}),{world,camera}=s
 const k=land();bushes(k);longhouse(k);laboratory(k);cafe(k);world.add(k.build())
 const car=truck(),animal=elephant();world.add(car.g,animal.g);animal.g.scale.setScalar(.95)
 // magnifier turning over the laboratory
 const glass=new Group();glass.add(new Mesh(new TorusGeometry(.36,.07,8,28),new MeshStandardMaterial({color:'#F5B81F',roughness:.4})),new Mesh(new CylinderGeometry(.055,.075,.52,8).translate(0,-.62,0),new MeshStandardMaterial({color:'#54251C'})))
 const lens=new Mesh(new CylinderGeometry(.35,.35,.03,24).rotateX(Math.PI/2),new MeshStandardMaterial({color:'#BFE9F5',transparent:true,opacity:.55,roughness:.1}));glass.add(lens);glass.position.set(-.45,2.95,-2.2);world.add(glass)
 // cup on the café roof
 const cup=new Group(),pot=new Mesh(new LatheGeometry([[0,0],[.3,0],[.42,.2],[.5,.62],[.44,.62],[.36,.22],[0,.12]].map(([a,b])=>new Vector2(a,b)),22),new MeshStandardMaterial({color:'#FFF6E6',roughness:.5}));pot.castShadow=true
 const brew=new Mesh(new CylinderGeometry(.44,.44,.02,22).translate(0,.52,0),new MeshStandardMaterial({color:'#4A2113',roughness:.25})),ear=new Mesh(new TorusGeometry(.17,.045,8,18).translate(.56,.36,0),new MeshStandardMaterial({color:'#FFF6E6'}))
 cup.add(pot,brew,ear);cup.position.set(4.5,1.45,0);world.add(cup)
 const steam=new InstancedMesh(ball,new MeshBasicMaterial({color:'#FFF6E6',transparent:true,opacity:.5,depthWrite:false}),12);world.add(steam)
 const clouds=[0,1,2,3].map(i=>{const c=new Kit();for(let j=0;j<5;j++)c.put(ball,'#FFF3E2',[(j-2)*.42,Math.sin(j*1.3+i)*.12,(j%2)*.2],[0,j,0],[.45-Math.abs(j-2)*.09,.28-Math.abs(j-2)*.05,.32]);const m=c.build(1);m.castShadow=false;m.receiveShadow=false;m.position.set(-7+i*4.6,3.6+noise(i+3)*1.4,-4.6+noise(i)*1.2);world.add(m);return m})
 const birds=[0,1,2].map(i=>{const b=new Group();for(const side of [1,-1]){const w=new Kit().put(box,'#FFF6E6',[0,0,side*.13],[0,0,0],[.09,.015,.26]).build();w.castShadow=false;b.add(w)}b.userData.i=i;world.add(b);return b})
 // the chain
 const dim=new Color('#8C5546'),lit=new Color('#F5B81F'),off=new Color('#000000')
 const blocks=spots.map(p=>{
  const g=new Group(),m=new Mesh(new BoxGeometry(.72,.72,.72),new MeshStandardMaterial({color:dim,roughness:.35,emissive:off}));m.castShadow=false;g.add(m)
  for(const a of [-1,1])for(const b of [-1,1]){const bar=new MeshStandardMaterial({color:'#FFF0C9'});for(const [sx,sy,sz,x,y,z] of [[.8,.07,.07,0,a*.36,b*.36],[.07,.8,.07,a*.36,0,b*.36],[.07,.07,.8,a*.36,b*.36,0]]){const e=new Mesh(box,bar);e.scale.set(sx,sy,sz);e.position.set(x,y,z);g.add(e)}}
  g.position.copy(p);world.add(g)
  const beam=new Mesh(new CylinderGeometry(.05,.34,p.y-.5,12,1,true).translate(0,-p.y/2,0),new MeshBasicMaterial({color:'#FFD45E',transparent:true,opacity:0,depthWrite:false}));beam.position.copy(p);world.add(beam)
  return {g,m:m.material,beam:beam.material,level:0}
 })
 const links=spots.slice(1).map((p,i)=>{const a=spots[i],n=6;return Array.from({length:n},(_,j)=>{const f=(j+1)/(n+1),m=new Mesh(new TorusGeometry(.12,.035,6,12),new MeshStandardMaterial({color:dim,emissive:off,roughness:.4}));m.position.lerpVectors(a,p,f);m.position.y-=Math.sin(f*Math.PI)*.35;m.lookAt(p);m.rotateY(j%2?Math.PI/2:0);m.rotateX(j%2?0:Math.PI/2);world.add(m);return m.material})})
 const dummy=new Object3D(),point=new Vector3(),dir=new Vector3()
 const LAP=19
 function draw(t:number,dt:number,yaw:number,still:boolean){
  const lap=still?.66:(t/LAP)%1,go=smooth(lap/.84)*.35+Math.min(1,lap/.84)*.65,out=still?0:smooth((lap-.93)/.07)
  path.getPointAt(Math.min(.999,go),point);path.getTangentAt(Math.min(.999,go),dir)
  car.g.position.copy(point).y+=.05+(still?0:Math.abs(Math.sin(t*13))*.012);car.g.rotation.y=Math.atan2(-dir.z,dir.x);car.g.scale.setScalar(.001+.98*smooth(lap/.03)*(1-smooth((lap-.88)/.05)))
  for(const w of car.wheels)w.rotation.z=-go*110
  blocks.forEach((b,i)=>{
   const want=go>=STOPS[i]?1-out:0;b.level=still?(i<4?1:0):b.level+(want-b.level)*Math.min(1,dt*5)
   b.m.color.lerpColors(dim,lit,b.level);b.m.emissive.lerpColors(off,lit,b.level*.45);b.beam.opacity=b.level*(.13+(focus===i?.2:0))
   b.g.position.y=spots[i].y+Math.sin(t*1.4+i*1.1)*.13+b.level*.18;b.g.rotation.y=t*.35+i+b.level*2.4;b.g.scale.setScalar(1+Math.sin(b.level*Math.PI)*.35+(focus===i?.22:0))
   if(i)links[i-1].forEach((m,j)=>{const on=smooth(b.level*1.6-j*.1);m.color.lerpColors(dim,lit,on);m.emissive.lerpColors(off,lit,on*.4)})
  })
  glass.rotation.y=Math.sin(t*.9)*.9;glass.position.x=-.45+Math.sin(t*.9)*.35;glass.position.y=2.95+Math.sin(t*1.8)*.07;cup.rotation.y=t*.4
  for(let i=0;i<12;i++){const f=(t*.22+i/12)%1;dummy.position.set(4.5+Math.sin(f*7+i)*.16,2+f*1.7,Math.cos(f*5+i)*.12);dummy.scale.setScalar((.05+f*.17)*(1-smooth((f-.6)/.4)));dummy.updateMatrix();steam.setMatrixAt(i,dummy.matrix)}steam.instanceMatrix.needsUpdate=true
  const walk=t*.17,ex=2+Math.cos(walk)*1.05,ez=-1.35+Math.sin(walk)*.75;animal.g.position.set(ex,0,ez);animal.g.rotation.y=Math.atan2(-Math.cos(walk)*.75,-Math.sin(walk)*1.05)
  animal.legs.forEach((l,i)=>{l.rotation.z=Math.sin(t*3.2+(i===0||i===3?0:Math.PI))*.3});animal.ears.forEach((e,i)=>{e.rotation.y=(i?1:-1)*(.25+Math.sin(t*2.6)*.35)});animal.trunk.traverse(o=>{if(o.type==='Group')o.rotation.z=.1+Math.sin(t*1.3)*.13})
  clouds.forEach((c,i)=>{c.position.x=((-9+i*4.8+t*.16+9)%19)-9.5});birds.forEach((b,i)=>{const a=t*.32+i*.55;b.position.set(Math.cos(a)*6.4,5.9+i*.3+Math.sin(t+i)*.2,Math.sin(a)*3.4);b.rotation.y=-a-Math.PI/2;b.children.forEach((w,j)=>{w.rotation.x=(j?-1:1)*Math.sin(t*9+i)*.6})})
  // camera: slow sway, follows the pointer a little, moves in on a chosen stop
  const ease=still?1:Math.min(1,dt*3.2);px+=(mx-px)*ease;py+=(my-py)*ease;zoom+=(near-zoom)*ease;aim.lerp(focus<0?look:point.set(spots[focus].x*.8,1.3,spots[focus].z),ease)
  world.rotation.y=-.3+yaw+(still?0:Math.sin(t*.22)*.13)+px*.16
  const fit=Math.max(1,1.36/camera.aspect),d=37*zoom*fit,tilt=.44+py*.07;camera.position.set(0,Math.sin(tilt)*d,Math.cos(tilt)*d);dir.copy(aim).applyAxisAngle(dummy.up,world.rotation.y);camera.position.add(dir);camera.lookAt(dir)
 }
 const hover=(e:PointerEvent)=>{mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1};addEventListener('pointermove',hover,{passive:true})
 s.start()
 return {...s.api,focus:i=>{focus=i;near=i<0?1:.74;s.api.show(true)},dispose:()=>{removeEventListener('pointermove',hover);s.api.dispose()}}
}
