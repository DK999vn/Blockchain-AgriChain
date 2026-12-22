// Shared plumbing for the 3D scenes: renderer, size, frame loop, dragging, adaptive quality and a small low-poly modelling kit.
import {BufferAttribute,BufferGeometry,Color,Euler,Group,HemisphereLight,DirectionalLight,Matrix4,Mesh,MeshStandardMaterial,PCFSoftShadowMap,PerspectiveCamera,Quaternion,Scene,Vector3,WebGLRenderer} from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Api={still:(on:boolean)=>void;show:(on:boolean)=>void;focus?:(i:number)=>void;dispose:()=>void}
type V=[number,number,number]

/* Collects coloured primitives and merges them into one mesh, so a whole village costs one draw call. */
export class Kit{
 private parts:BufferGeometry[]=[]
 put(geo:BufferGeometry,color:string,at:V=[0,0,0],turn:V=[0,0,0],size:V|number=1){
  const g=geo.index?geo.toNonIndexed():geo.clone();g.deleteAttribute('uv');g.deleteAttribute('normal')
  g.applyMatrix4(new Matrix4().compose(new Vector3(...at),new Quaternion().setFromEuler(new Euler(...turn)),typeof size==='number'?new Vector3(size,size,size):new Vector3(...size)))
  const c=new Color(color),n=g.attributes.position.count,colors=new Float32Array(n*3);for(let i=0;i<n;i++)colors.set([c.r,c.g,c.b],i*3)
  g.setAttribute('color',new BufferAttribute(colors,3));this.parts.push(g);return this
 }
 build(roughness=.86){
  const g=mergeGeometries(this.parts);g.computeVertexNormals();this.parts.forEach(p=>p.dispose())
  const m=new Mesh(g,new MeshStandardMaterial({vertexColors:true,flatShading:true,roughness}));m.castShadow=m.receiveShadow=true;return m
 }
}
// Deterministic pseudo-random numbers: the village looks the same on every visit.
export const noise=(n:number)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}
export const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}

export function createStage(canvas:HTMLCanvasElement,{fov,sun,draw}:{fov:number;sun:V;draw:(t:number,dt:number,yaw:number,still:boolean)=>void}){
 if(!document.createElement('canvas').getContext('webgl2'))throw Error('WebGL')
 const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
 const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info'),soft=/swiftshader|llvmpipe|software/i.test(String(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):''))
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=PCFSoftShadowMap
 let ratio=soft?1:Math.min(devicePixelRatio,2)
 const scene=new Scene(),camera=new PerspectiveCamera(fov,1,.1,200),world=new Group();scene.add(world)
 scene.add(new HemisphereLight('#FFE9CF','#5A2A1E',1.7))
 const light=new DirectionalLight('#FFD9A0',3.1);light.position.set(...sun);light.castShadow=true;light.shadow.mapSize.set(soft?512:1536,soft?512:1536);light.shadow.bias=-.0006;light.shadow.normalBias=.04
 Object.assign(light.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:1,far:60});scene.add(light)
 const fill=new DirectionalLight('#7FD0B0',.7);fill.position.set(-sun[0],4,-sun[2]);scene.add(fill)
 let frame=0,last=0,time=0,still=false,visible=true,yaw=0,spin=0,held:number|null=null,slow=0
 const paint=(dt:number)=>{draw(time,dt,yaw,still);renderer.render(scene,camera)}
 const tick=(now:number)=>{
  frame=requestAnimationFrame(tick)
  const gap=now-last;if(soft&&gap<66)return
  last=now;const dt=Math.min(gap/1000,.1);time+=dt
  if(held===null){yaw+=spin;spin*=.94}
  // A computer that cannot keep up gets fewer pixels first, then no shadows.
  if(!soft&&gap>34&&gap<400){if(++slow>40){slow=0;if(ratio>1){ratio=1;size()}else renderer.shadowMap.enabled=false}}else slow=Math.max(0,slow-1)
  paint(dt)
 }
 const run=()=>{cancelAnimationFrame(frame);frame=0;if(visible&&!still){last=performance.now();frame=requestAnimationFrame(tick)}else if(visible)paint(0)}
 const size=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(!frame)paint(0)}
 const watch=new ResizeObserver(size);watch.observe(canvas)
 const down=(e:PointerEvent)=>{held=e.clientX;canvas.setPointerCapture(e.pointerId)}
 const move=(e:PointerEvent)=>{if(held===null)return;spin=(e.clientX-held)*.006;yaw+=spin;held=e.clientX;if(!frame)paint(0)}
 const up=()=>{held=null}
 canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up)
 return {scene,world,camera,renderer,light,start:()=>{size();run()},api:{
  still:(on:boolean)=>{still=on;run()},show:(on:boolean)=>{visible=on;run()},
  dispose:()=>{cancelAnimationFrame(frame);watch.disconnect();canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);scene.traverse(o=>{const m=o as Mesh;m.geometry?.dispose();for(const x of [m.material].flat())x?.dispose()});renderer.dispose()}
 } as Api}
}
