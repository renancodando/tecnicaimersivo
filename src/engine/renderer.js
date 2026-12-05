// RNCWEB
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {surface} from './surface.js';
import {criarAparelho,criarVitrine,criarFerramenta,criarAcessorios} from './device.js';
import {estado,abertura,clamp,smooth} from './timeline.js';
const tiers=[['LOW',.72,44,7],['MEDIUM',1,68,9],['HIGH',1.4,92,12],['ULTRA',1.85,128,14]];
function cord(segments,sides){
 const pos=new Float32Array((segments+1)*(sides+1)*3),indices=[];
 for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){const a=i*(sides+1)+j,b=a+sides+1;indices.push(a,a+1,b,b,a+1,b+1)}
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));geom.setIndex(indices);
 return {geom,update(p,amount,formation){
 let n=0;for(let i=0;i<=segments;i++){const t=i/segments,theta=t*8.25-.88+p*.31,radius=(1.35+.44*Math.sin(t*3.3))*(.57+.43*formation);
 const x=Math.cos(theta)*radius+Math.sin(t*9+p)*.12,y=-3.05+5.15*t,z=Math.sin(theta)*radius*.75;
 const r=(.07+.12*Math.pow(Math.sin(t*Math.PI),.6)+.042*Math.sin(theta*2.))*Math.pow(Math.max(.0001,Math.sin(t*Math.PI)),.47)*amount;
 for(let j=0;j<=sides;j++){const angle=j/sides*Math.PI*2,side=r*Math.cos(angle);pos[n++]=x+side*Math.cos(theta);pos[n++]=y+r*Math.sin(angle)*.75;pos[n++]=z+side*Math.sin(theta)}
 }geom.attributes.position.needsUpdate=true;geom.computeVertexNormals();}};
}
export function iniciarCena(canvas){
 const r=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.06;
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-5,5,3.45,-3.45,.1,140);camera.position.set(0,0,25);
 const env=new RoomEnvironment(),pm=new T.PMREMGenerator(r);const lightbox=new T.Mesh(new T.PlaneGeometry(14,10),new T.MeshBasicMaterial({color:new T.Color(2.8,1.14,.45),side:T.DoubleSide}));lightbox.position.set(-3,1,-6);env.add(lightbox);
 const environment=pm.fromScene(env,.035);scene.environment=environment.texture;env.dispose();pm.dispose();
 scene.add(new T.HemisphereLight(0xfff1de,0x674632,1.05));const key=new T.DirectionalLight(0xffdfbd,2.8);key.position.set(-3,4,5);scene.add(key);
 const pool=surface();scene.add(pool.mesh);
 const phone=criarAparelho(),stage=new T.Group();stage.add(phone.root);scene.add(stage);
 const morph={value:1};phone.root.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(m.userData.morph)return;m.userData.morph=true;
 m.onBeforeCompile=shader=>{shader.uniforms.uFormation=morph;shader.vertexShader='uniform float uFormation;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x += (1.-uFormation)*(.13*sin(position.y*7.+uFormation*9.)+.075*cos(position.y*11.)); transformed.z += (1.-uFormation)*.11*sin(position.y*5.+position.x*4.);')};
 });
 const tool=criarFerramenta();scene.add(tool);const extras=criarAcessorios();stage.add(extras.g);
 const store=['Apple','Samsung','Motorola','Xiaomi'].map((m,i)=>{const g=criarVitrine(m,[0xbdac99,0x76716d,0x748d85,0x8a8177][i]);scene.add(g);return g});
 const gl=r.getContext(),max=gl.getParameter(gl.MAX_TEXTURE_SIZE);
 let tier=max>=16384?2:max>=8192?1:0,slow=0,fast=0,lastSize='',rope,mesh,width=0,height=0;
 const ink=new T.MeshPhysicalMaterial({color:0x2c211a,metalness:.94,roughness:.14,clearcoat:1,side:T.DoubleSide,envMapIntensity:1.65});
 function quality(i){tier=i;r.setPixelRatio(Math.min(devicePixelRatio,tiers[i][1]));if(mesh){stage.remove(mesh);rope.geom.dispose()}rope=cord(tiers[i][2],tiers[i][3]);mesh=new T.Mesh(rope.geom,ink);mesh.frustumCulled=false;stage.add(mesh);canvas.dataset.quality=tiers[i][0];lastSize=''}
 quality(tier);
 const vec=new T.Vector3(),markerRoot=document.querySelector('.markers');
 const labels=[['display','Tela',0],['frame','Estrutura',7],['board','Placa',2],['battery','Bateria',1],['camera','Câmeras',4]];
 const markers=labels.map(([part,text,index])=>{const b=document.createElement('button');b.textContent=text;b.onclick=()=>{const el=document.querySelector('#servico');el.selectedIndex=index;el.dispatchEvent(new Event('change'));el.focus({preventScroll:true})};markerRoot.append(b);return {b,part}});
 const offsets={shell:0,battery:.16,board:.21,camera:.21,frame:.20,display:.305},spread={shell:-1.28,battery:-.62,board:.08,camera:.67,frame:1.25,display:1.99};
 let lastTick=0;
 function render(story,intro,reduced){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 if(w+'x'+h!==lastSize){width=w;height=h;r.setSize(w,h,false);lastSize=w+'x'+h}
 const aspect=width/height,mobile=aspect<.94||width<670,half=mobile?5.45:3.45;
 camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
 const p=reduced?Math.round(story):story;
 const formation=smooth(clamp((intro-3.75)/2.33));morph.value=formation;phone.screen.uniforms.uMorph.value=formation;
 const open=abertura(p),macro=estado(p,[0,0,1,0,0]);
 const scale=(mobile?.70:1)*estado(p,[1,.90,2.63,.96,.87,.76,.85,.89,.76,.64,.6,.6]);
 const sx=mobile?0:half*aspect*estado(p,[.42,.43,.58,.44,.44,.58,.46,.45,.55,.58,.66,.6]);
 const sy=(mobile?-1.98:.04)-macro*1.39+(formation-1)*3.40;
 stage.position.set(sx,sy,0);stage.scale.setScalar(scale);
 phone.root.rotation.set(estado(p,[-.18,-1.06,-.73,-.2,-.18,-.20,-.22,-.15,-.18,-.24]),estado(p,[-.49,-.21,-.29,-.5,-.32,-.31,-.33,-.45,.35,.65]),estado(p,[-.30,-.38,-.37,-.23,-.2,-.1,-.22,-.15,-.25,-.29]),'ZXY');
 phone.root.scale.set(.20+.80*formation,.14+.86*formation,.7+.3*formation);phone.root.visible=intro>=3.75;
 for(const [name,part] of Object.entries(phone.parts))part.position.z=offsets[name]+spread[name]*open;
 // La plaque reste dans le même repère pendant le travelling.
 const detailLevel=tier>0||macro>.35;phone.parts.board.children.forEach(o=>{if(o.isInstancedMesh)o.visible=detailLevel});
 pool.uniforms.uAspect.value=aspect;pool.uniforms.uIntro.value=intro;pool.uniforms.uStory.value=p;pool.uniforms.uDetail.value=tier/3;pool.uniforms.uMobile.value=mobile?1:0;
 const ribbon=estado(p,[1,.53,.44,.77,.47,0,.45,.31,1.5,.94,0,0]);mesh.visible=ribbon>.015&&intro>3.7;
 if(mesh.visible){rope.update(p,ribbon*formation+(.95-formation*.95),formation);mesh.rotation.z=-.17;mesh.scale.y=.42+.58*formation}
 tool.visible=macro>.005;tool.rotation.set(0,0,2.48);tool.position.set(sx+.64+(1-macro)*6,sy+1.43+(1-macro)*5,2);
 const reveal=estado(p,[0,0,0,0,1,.87,0,0]);store.forEach((g,i)=>{g.visible=reveal>.01;g.scale.setScalar((mobile?.42:.57)*reveal);g.position.set(sx+(i-1.5)*(mobile?.65:.95),sy-.33+i*.14,-1.3-i*.10);g.rotation.set(-.15,-.4+i*.21,-.31+i*.16)});phone.root.position.x=-reveal*1.20;
 const access=estado(p,[0,0,0,0,0,0,1,.37,0,0]);extras.g.visible=access>.015;extras.g.rotation.copy(phone.root.rotation);extras.g.scale.setScalar(Math.max(.001,access));extras.capa.position.z=-.62*(1-access)-.15;extras.pelicula.position.z=.47+(1-access)*1.4;extras.plug.position.set(.86,-2.64,.18);extras.cabo.visible=access>.3;
 key.intensity=2.5+macro*1.25;scene.updateMatrixWorld();camera.updateMatrixWorld();
 markers.forEach(({part,b},i)=>{b.hidden=mobile||p<.76||p>1.26||intro<7;if(b.hidden)return;vec.set(i%2?1.0:-.91,part==='board'?1.2:part==='camera'?1.53:0,.12);phone.parts[part].localToWorld(vec);vec.project(camera);b.style.left=((vec.x+1)*50)+'%';b.style.top=((1-vec.y)*50)+'%';b.classList.toggle('left',i%2===0)});
 r.render(scene,camera);
 const now=performance.now(),dt=now-lastTick;lastTick=now;
 if(dt>0&&dt<170){slow=dt>45?slow+1:Math.max(0,slow-1);fast=dt<19?fast+1:0;if(slow>12&&tier>0){quality(tier-1);slow=0;fast=0}else if(fast>210&&tier<3){quality(tier+1);fast=0}}
 }
 function dispose(){markers.forEach(m=>m.b.remove());const geos=new Set(),mats=new Set();scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)mats.add(o.material)});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());environment.dispose();r.dispose()}
 r.compile(scene,camera);return {render,dispose};
}
