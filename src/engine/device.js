// RNCWEB
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const mat=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness});
const bronze=mat(0xc08e70,.96,.19),titanio=mat(0xbcb4a7,.93,.28),carbono=mat(0x151310,.52,.27),resina=mat(0x231e19,.24,.54),ouro=mat(0xc3944e,.88,.29),lente=mat(0x0a1116,.65,.12);
const dim={w:2.18,h:4.52,r:.237};
const cache=new Map();
function geom(key,make){if(!cache.has(key))cache.set(key,make());return cache.get(key)}
function box(w,h,d,r=.04){return geom([w,h,d,r].join('/'),()=>new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/2,h/2,d/2)))}
function rec(w,h,r){const s=new T.Shape(),a=w/2,b=h/2;s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);return s}
function slab(w,h,d,r,ring=false){return geom(['slab',w,h,d,r,ring].join('/'),()=>{const s=rec(w,h,r);if(ring)s.holes.push(new T.Path(rec(w-.115,h-.115,r-.045).getPoints(12).reverse()));return new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSegments:3,bevelSize:.014,bevelThickness:.013,curveSegments:12})})}
function put(parent,g,m,x=0,y=0,z=0){const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);parent.add(mesh);return mesh}
function cylinder(r,h,m,parent,x,y,z){const o=put(parent,geom('c'+r+'/'+h,()=>new T.CylinderGeometry(r,r,h,32)),m,x,y,z);o.rotation.x=Math.PI/2;return o}
function batch(parent,geometry,material,items){const mesh=new T.InstancedMesh(geometry,material,items.length),temp=new T.Object3D();items.forEach(([x,y,z,rz=0],i)=>{temp.position.set(x,y,z);temp.rotation.z=rz;temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix)});parent.add(mesh)}
const {w,h,r}=dim;
export function criarAparelho(){
 const root=new T.Group(),parts={};for(const k of ['shell','battery','board','camera','frame','display']){parts[k]=new T.Group();root.add(parts[k])}
 const {shell,battery,board,camera,frame,display}=parts;
 put(shell,slab(w,h,.075,r),bronze);
 put(shell,slab(w-.10,h-.1,.035,r-.035),carbono,0,0,.08);
 put(shell,slab(w,h,.12,r,true),bronze,0,0,.075);
 put(shell,box(.59,.15,.085),resina,.35,-1.87,.14);
 put(shell,box(.48,.21,.08),titanio,-.43,-1.83,.14);
 put(frame,slab(w,h,.075,r,true),bronze);
 put(frame,box(.065,.47,.085),titanio,w/2,.76,.005);
 put(frame,box(.055,.29,.085),bronze,-w/2,.63,.005);
 put(shell,box(.35,.026,.062),carbono,0,-h/2-.005,.098);
 for(let i=0;i<9;i++)put(shell,box(.036,.025,.04),carbono,(i-4)*.115+(i<4?-.22:.23),-h/2-.008,.096);
 put(battery,slab(1.77,2.13,.095,.083),carbono,0,-.40);
 put(battery,box(.16,.35,.037),ouro,.62,.78,.09);
 put(board,slab(1.82,.99,.044,.105),resina,0,1.22);
 const trace=[];for(let i=0;i<31;i++){let x=-.83+i*.053;trace.push(x,.80,.052,x,.91,.052,x,.91,.052,x+.065,1.02,.052,x+.065,1.02,.052,x+.065,1.19,.052)}
 const traces=new T.BufferGeometry();traces.setAttribute('position',new T.Float32BufferAttribute(trace,3));board.add(new T.LineSegments(traces,new T.LineBasicMaterial({color:0xbc8649})));
 put(board,box(.57,.47,.072),carbono,.19,1.23,.085);put(board,box(.41,.28,.07),titanio,-.44,1.13,.09);
 const caps=[],pins=[],screws=[];for(let i=0;i<105;i++){const x=-.84+((i*37)%100)*.0167,y=.79+((i*67)%103)*.0083;if(Math.abs(x-.19)>.32||Math.abs(y-1.23)>.27)caps.push([x,y,.09,i%2*Math.PI/2])}
 for(let i=0;i<17;i++){pins.push([-.07+i*.033,.973,.08],[-.07+i*.033,1.483,.08])}
 for(const x of [-.91,.91])for(const y of [-1.99,-.95,.96,1.99])screws.push([x,y,.15]);
 batch(board,box(.061,.034,.027,.005),titanio,caps);batch(board,box(.014,.046,.02,.003),ouro,pins);batch(shell,geom('screws',()=>new T.CylinderGeometry(.038,.038,.023,8).rotateX(Math.PI/2)),titanio,screws);
 for(const [x,y] of [[-.64,1.69],[-.21,1.69],[-.43,1.33]]){cylinder(.197,.095,bronze,camera,x,y,.105);cylinder(.157,.10,carbono,camera,x,y,.125);cylinder(.095,.018,lente,camera,x,y,.19)}
 put(display,slab(w-.026,h-.026,.036,r),carbono);
 const glass=new T.MeshPhysicalMaterial({color:0x171311,metalness:.68,roughness:.12,clearcoat:1,clearcoatRoughness:.09});
 put(display,slab(w-.065,h-.065,.012,r-.02),glass,0,0,.04);
 const face=new T.ShapeGeometry(rec(w-.105,h-.105,r-.043),24);
 const screen=new T.ShaderMaterial({uniforms:{uMorph:{value:1}},vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 p;uniform float uMorph;
 void main(){float k=p.y-.67*p.x-.22*sin(2.6*p.x+.8*p.y);
 float band=exp(-abs(k-.46)*27.)*(.3+.7*smoothstep(-.9,1.,p.x));
 float soft=exp(-abs(k-.55)*3.);
 vec3 c=vec3(.069,.056,.052)+vec3(.14,.083,.051)*soft+vec3(.79,.36,.12)*band;
 c+=vec3(.34,.29,.26)*smoothstep(.8,2.85,p.y-p.x*.92);
 c+=vec3(.28,.20,.16)*exp(-abs(k+1.28)*17.)*smoothstep(-.8,1.,p.x);
 c+=vec3(.12,.066,.033)*(1.-uMorph)*sin(p.y*7.+uMorph*5.);
 gl_FragColor=vec4(c,1.);}`});
 put(display,face,screen,0,0,.07);cylinder(.051,.01,lente,display,0,1.99,.078);
 return {root,parts,screen,dim};
}
export function criarVitrine(marca,cor){
 const g=new T.Group(),sizes={Apple:[2.12,4.25,.27],Samsung:[2.10,4.38,.16],Motorola:[2.04,4.5,.3],Xiaomi:[2.19,4.42,.17]};
 const [a,b,c]=sizes[marca];put(g,slab(a,b,.14,c),mat(cor,.72,.34));
 const layout={Apple:[[-.56,1.55],[-.16,1.18]],Samsung:[[-.7,1.62],[-.7,1.21],[-.7,.8]],Motorola:[[-.55,1.56],[-.55,1.09]],Xiaomi:[[-.62,1.52],[-.17,1.52],[-.62,1.1]]};
 for(const [x,y] of layout[marca]){cylinder(.18,.09,bronze,g,x,y,.16);cylinder(.145,.1,lente,g,x,y,.18)}return g;
}
export function criarFerramenta(){const g=new T.Group();for(const [r1,r2,h,y,m] of [[.016,.10,.67,0,titanio],[.10,.19,.38,-.51,bronze],[.19,.24,.28,-.84,titanio],[.24,.26,1.5,-1.72,carbono]])put(g,new T.CylinderGeometry(r1,r2,h,24),m,0,y);return g}
export function criarAcessorios(){const g=new T.Group();const capa=put(g,slab(w+.09,h+.09,.14,r+.03,true),resina);const pelicula=put(g,slab(w-.025,h-.025,.012,r),new T.MeshPhysicalMaterial({color:0xe2c9ae,roughness:.13,metalness:.2,transparent:true,opacity:.17,depthWrite:false}));const plug=put(g,box(.6,.78,.62,.12),titanio);const cabo=put(g,new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0,-2.3,0),new T.Vector3(-.1,-2.84,.15),new T.Vector3(.63,-3.2,.38),new T.Vector3(.86,-2.66,.18)]),32,.035,8,false),carbono);return {g,capa,pelicula,plug,cabo}}

