// A burlap sack with the lot code painted on it, for the passport page. Drag to turn it.
import {CanvasTexture,CylinderGeometry,Group,IcosahedronGeometry,Mesh,MeshStandardMaterial,SphereGeometry,SRGBColorSpace,TorusGeometry} from 'three'
import {createStage,noise} from './stage'
import type {Api} from './stage'

function cloth(code:string,stamp:string){
 const c=document.createElement('canvas');c.width=2048;c.height=1024;const g=c.getContext('2d')!
 g.fillStyle='#D0A873';g.fillRect(0,0,2048,1024)
 for(let i=0;i<2048;i+=8){g.fillStyle=`rgba(90,52,24,${.1+noise(i)*.16})`;g.fillRect(i,0,3,1024)}
 for(let i=0;i<1024;i+=8){g.fillStyle=`rgba(255,236,200,${.08+noise(i+7)*.16})`;g.fillRect(0,i,2048,3)}
 const lot='"Big Shoulders Variable",sans-serif'
 for(const x of [512,1536]){ // front and back
  g.textAlign='center';g.fillStyle='#3B1712';g.fillRect(x-270,396,540,8);g.fillRect(x-270,646,540,8)
  g.font=`800 84px ${lot}`;g.fillText('ĐẮK LẮK',x,372);let size=200;do{g.font=`800 ${size}px ${lot}`;size-=8}while(g.measureText(code).width>530&&size>40);g.textBaseline='middle';g.fillText(code,x,520);g.textBaseline='alphabetic'
  g.font=`800 76px ${lot}`;g.fillText('ROBUSTA',x,738)
  if(stamp){g.save();g.translate(x,735);g.rotate(-.12);g.strokeStyle=g.fillStyle='#B3141B';g.lineWidth=16;g.font=`800 104px ${lot}`;const w=g.measureText(stamp).width+70;g.globalAlpha=.92;g.fillStyle='#F6E3CF';g.fillRect(-w/2,-68,w,136);g.fillStyle='#B3141B';g.strokeRect(-w/2,-68,w,136);g.textBaseline='middle';g.fillText(stamp,0,8);g.restore()}
 }
 const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;t.anisotropy=8;return t
}
export function mount(canvas:HTMLCanvasElement,code:string,stamp:string):Api{
 const s=createStage(canvas,{fov:24,sun:[5,8,7],draw}),{world,camera}=s,sack=new Group()
 const body=new SphereGeometry(1,72,48),p=body.attributes.position
 for(let i=0;i<p.count;i++){ // from a ball to a full sack: flat faces, square shoulders, folds near the neck
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,z)||1e-6,a=Math.atan2(z,x),lift=Math.sign(y)*Math.pow(Math.abs(y),.72),side=Math.pow(Math.max(0,1-Math.pow(Math.abs(y),3.4)),.5)
  const fold=y>.45?Math.sin(a*15)*.045*(y-.45)*2:Math.sin(a*5+y*4)*.012,q=1/Math.max(.1,Math.pow(Math.pow(Math.abs(x/r),3)+Math.pow(Math.abs(z/r),3),1/3))
  p.setXYZ(i,x/r*side*q*(1.02+fold),lift*1.28,z/r*side*q*(.62+fold))
 }
 body.computeVertexNormals()
 const skin=new Mesh(body,new MeshStandardMaterial({map:cloth(code,stamp),roughness:.95}));skin.castShadow=true;sack.add(skin)
 const neck=new Mesh(new CylinderGeometry(.42,.2,.34,18,1,true).translate(0,1.4,0),new MeshStandardMaterial({color:'#C39A64',roughness:1,side:2})),rope=new Mesh(new TorusGeometry(.24,.055,8,24).rotateX(Math.PI/2).translate(0,1.25,0),new MeshStandardMaterial({color:stamp?'#B3141B':'#0E5A45'}));sack.add(neck,rope);world.add(sack)
 const beans=Array.from({length:14},(_,i)=>{const m=new Mesh(new IcosahedronGeometry(.13,1),new MeshStandardMaterial({color:['#C4161C','#E98228','#6B2A1A','#F5B81F','#A80F1B'][i%5],roughness:.4}));m.scale.set(1,1.15,1);world.add(m);return m})
 camera.position.set(0,.5,8);camera.lookAt(0,.05,0)
 let drop=0
 function draw(t:number,dt:number,yaw:number,still:boolean){
  drop=still?1:Math.min(1,drop+dt*1.5);const b=1-drop,land=Math.sin(drop*Math.PI*2.5)*b*.16 // falls in, squashes, settles
  sack.position.y=b*b*3-.1;sack.scale.set(1-land,1+land,1-land);sack.rotation.y=yaw+(still?.25:Math.sin(t*.7)*.55);sack.rotation.z=still?0:Math.sin(t*.9)*.03
  beans.forEach((m,i)=>{const a=i/14*Math.PI*2+t*.35,r=1.45+noise(i)*.35;m.position.set(Math.cos(a)*r,-.95+noise(i+30)*2+Math.sin(t*1.2+i)*.14,Math.sin(a)*r*.8);m.rotation.set(t+i,t*.7,0)})
 }
 s.start();return s.api
}
