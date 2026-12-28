import * as T from './three.js';
import {OrbitControls} from './OrbitControls.js';
const el=id=>document.getElementById(id);
export async function init(){
 const stage=el('display');let renderer;
 const compat=new URLSearchParams(location.search).get('compat')==='1';
 if(!compat)try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'default'})}catch{}
 if(!renderer){const {SoftRenderer}=await import('./soft.js');renderer=new SoftRenderer()}
 const lost=()=>{if(!compat)location.replace('?compat=1');else window.failure()};
 renderer.domElement.addEventListener('webglcontextlost',lost);if(renderer.debug)renderer.debug.onShaderError=lost;
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0xedf2f6);
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-7,7,7,-7,.05,80);cam.up.set(0,0,1);
 const desc=[["fixed", 239867], ["west", 4161], ["east", 32774], ["south", 6648], ["north", 5283], ["northglass", 24], ["southglass", 216], ["fixedglass", 1676], ["eastglass", 378], ["bots", 63123]];
 const buffer=(await window.roomData)||await fetch('./room.bin').then(r=>r.arrayBuffer());
 window.roomData=null;
 let raw=buffer;
 if(new Uint8Array(buffer)[0]===31 && new Uint8Array(buffer)[1]===139){
  try{
   raw=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }catch{
   const {gunzipSync}=await import('./fflate.js');raw=gunzipSync(new Uint8Array(buffer)).buffer;
  }
 }
 if(raw.byteLength!==22*desc.reduce((t,v)=>t+v[1],0))throw new Error('Model size mismatch');
 let offset=0;const meshes={};
 const lut=Array.from({length:256},(_,i)=>T.ColorManagement.toWorkingColorSpace(new T.Color(i/255,0,0),T.SRGBColorSpace).r);
 for(const [k,n]of desc){
  const points=new Uint16Array(raw,offset,9*n);offset+=18*n;
  const colors=new Uint8Array(raw,offset,4*n);offset+=4*n;
  const g=new T.BufferGeometry(),p=new Float32Array(n*9),c=new Float32Array(n*9);
  for(let i=0;i<n*3;i++){let j=i*3,u=4*Math.floor(i/3);
   p[j]=(points[j]/6-500)/1000;p[j+1]=(points[j+1]/6-500)/1000;p[j+2]=(points[j+2]/16-200)/1000;
   for(let ch=0;ch<3;ch++)c[j+ch]=lut[colors[u+ch]];
  }
  g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));g.computeVertexNormals();
  const gl=k.endsWith('glass'),m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,transparent:gl,opacity:gl?.3:1,depthWrite:!gl}));
  meshes[k]=m;scene.add(m);m.castShadow=['bots','fixed'].includes(k);m.receiveShadow=!gl
 }
 const sky=new T.HemisphereLight(0xf7fbff,0xd2dce7,2.05);sky.position.set(0,0,8);scene.add(sky);
 const sun=new T.DirectionalLight(0xfff9ed,1.13);sun.position.set(-2,1,14);sun.target.position.set(3.55,4.47,0);scene.add(sun,sun.target);
 const fill=new T.DirectionalLight(0xf0f6ff,.98);fill.position.set(5,8,5);scene.add(fill);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.00028;sun.shadow.normalBias=.002;
 Object.assign(sun.shadow.camera,{top:7,bottom:-7,right:7,left:-7,near:1,far:32});sun.shadow.camera.updateProjectionMatrix();
 const views=[['全室',3.55,4.47,1.33,-7,12,13,13.5],['俯视',3.55,4.47,0,0,-.001,20,10.2],['调试区',2.95,7,.5,10,2,8,5.3],['绑扎机',1.3,7.47,.3,8,-6,8,3.8],['演示区',3.35,4.92,.24,3,8,8,4.5],['拼装台',6.7,4.17,1,-8,-3,5,2.75],['展示台',6.7,6.21,1,-8,2,5,2.75],['工位',3.14,1.7,.57,-1,-4,9,7.6]];
 stage.append(renderer.domElement);
 const controls=new OrbitControls(cam,renderer.domElement);controls.maxPolarAngle=Math.PI*.489;controls.minZoom=.2;controls.maxZoom=13;controls.zoomSpeed=1.2;
 let id=0,frame=0,ready=false;
 function draw(){if(frame||!ready)return;frame=requestAnimationFrame(()=>{frame=0;if(!el('three').hasAttribute('open'))return;
  let d=cam.position.clone().sub(controls.target).normalize();
  for(const [key,x]of Object.entries({north:d.y,south:-d.y,east:d.x,west:-d.x})){
    meshes[key].visible=x<-.055;if(meshes[key+'glass'])meshes[key+'glass'].visible=meshes[key].visible;
  }
  try{ renderer.render(scene,cam);el('cover').hidden=true;el('status').hidden=true;el('zooms').hidden=false; }
  catch{lost()}
 })}
 function resize(){const w=stage.clientWidth,h=stage.clientHeight;if(w<1||h<1)return;
  renderer.setSize(w,h);let s=views[id][7]/2/Math.min(w,h);if(id===1)s=Math.max(8.1/w,10.4/h)/2;
  Object.assign(cam,{left:-w*s,right:w*s,bottom:-h*s,top:h*s});cam.updateProjectionMatrix();draw()
 }
 function pick(i){id=i;let [n,x,y,z,dx,dy,dz]=views[i];controls.target.set(x,y,z);cam.position.set(dx,dy,dz).normalize().multiplyScalar(24).add(controls.target);cam.zoom=1;cam.lookAt(controls.target);controls.update();
 Array.from(el('presets').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));resize()}
 controls.addEventListener('change',draw);
 views.forEach(([n],i)=>{const b=document.createElement('button');b.textContent=n;b.onclick=()=>{pick(i);b.scrollIntoView({block:'nearest',inline:'nearest'})};el('presets').append(b)});
 el('bots').onclick=()=>{const m=meshes.bots;m.visible=!m.visible;el('bots').textContent=m.visible?'清空演示区':'恢复样机';renderer.shadowMap.needsUpdate=true;draw()};
 el('reset').onclick=()=>{pick(0);el('presets').scrollLeft=0};
 for(let n of ['bots','presets','reset'])el(n).hidden=false;
 for(const [btn,f] of [['zin',1.36],['zout',1/1.36]])el(btn).onclick=()=>{
  cam.zoom=T.MathUtils.clamp(cam.zoom*f,controls.minZoom,controls.maxZoom);cam.updateProjectionMatrix();controls.update();draw()
 };
 ready=true;pick(0);if(window.ResizeObserver)new ResizeObserver(resize).observe(stage);window.addEventListener('resize',resize);return resize
}
