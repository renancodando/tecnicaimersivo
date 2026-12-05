// RNCWEB
import * as T from 'three';
export function surface(){
 const uniforms={uIntro:{value:7},uStory:{value:0},uAspect:{value:1},uDetail:{value:1},uMobile:{value:0}};
 const material=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,vertexShader:`
 varying vec2 uvv;
 void main(){uvv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 precision highp float;
 uniform float uIntro,uStory,uAspect,uDetail,uMobile;
 varying vec2 uvv;
 float wave(vec2 p){return sin(p.x*3.9+p.y*2.7)*.036+sin(p.x*8.4-p.y*3.4)*.012+sin(p.x*2.-p.y*7.)*.015;}
 float heightAt(vec2 p,float t){
 float ripple=length((p-vec2(.23,0.))*vec2(1.,1.9));
 return wave(p+vec2(t*.11,t*.07))+.022*sin(ripple*43.-t*1.7)*exp(-ripple*2.6)+.013*sin(p.x*11.+sin(p.y*12.)+t*.3);
 }
 vec3 gloss(vec3 n,float phase){
 vec3 r=reflect(vec3(0.,0.,-1.),normalize(n));
 float a=atan(r.y,r.x)+phase;
 float v=r.z+.29*sin(a*2.)+.13*sin(a*3.+1.);
 vec3 c=vec3(.055,.039,.031)+vec3(.13,.106,.09)*smoothstep(-.5,.6,v);
 c+=vec3(.54,.46,.40)*exp(-pow((v-.55)*4.,2.));
 c+=vec3(.85,.40,.16)*exp(-pow((v+.23)*10.,2.))*smoothstep(-.7,.6,sin(a+1.2));
 c+=vec3(.56,.49,.40)*exp(-pow((v+.20)*28.,2.));
 return c;}
 float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
 float liquid(vec2 p,float t){
 float growth=smoothstep(0.,1.95,t);
 float rad=.023+.11*growth;
 vec2 q=p-vec2(0.,.92-.18*growth);
 q.x*=1.+.15*sin(t*5.+q.y*12.);q.y*=.9;
 float d=length(q)-rad;
 float neck=abs(p.x)-(.010+.011*growth+.018*smoothstep(.85,1.1,p.y));
 d=smin(d,max(neck,.86-.08*growth-p.y),.079);
 if(t<2.)return d;
 float blast=clamp((t-2.)/.48,0.,1.);
 float fall=max(0.,t-2.45);
 d=1.;
 for(int i=0;i<52;i++){
 if(i>31&&uDetail<.6)break;
 float f=float(i),angle=f*2.399963+sin(f*9.)*.13;
 vec2 dir=vec2(cos(angle),sin(angle));
 float speed=.42+fract(sin(f*23.7)*313.9)*.94;
 vec2 center=vec2(0.,.73)+dir*speed*blast*vec2(max(uAspect,1.),.9);
 center.y-=fall*fall*(.60+speed*.36);
 vec2 z=p-center;float stretch=1.+fall*2.2;
 z.y/=stretch;z.x*=sqrt(stretch);
 float radius=(.033+.11*fract(f*1.618))*(1.-.26*blast);
 float drip=length(z)-radius*(1.+.12*sin(z.y*34.+angle)+.09*cos(z.x*46.+f));
 d=smin(d,drip,.036);
 }
 return d;}
 void main(){vec2 uv=uvv;vec2 p=vec2((uv.x-.5)*uAspect,uv.y);
 float t=uIntro;float s=uStory;
 float vignette=length((uv-vec2(.53,.62))*vec2(.86,.71));
 float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.54)-.5;
 vec3 col=mix(vec3(.978,.925,.873),vec3(.939,.859,.800),clamp(vignette*1.31,0.,1.))+grain*.009;
 float phase=min(t,6.)*.7+s*.95;
 float impact=smoothstep(1.95,2.45,t)*(1.-smoothstep(3.0,4.1,t));
 float lip=.115+.034*cos(uv.x*7.+phase*.33)+.027*sin(uv.x*12.-phase*.32)+(.067+impact*.75)*pow(abs(uv.x-.51)*2.,1.9);
 lip-=.052*uMobile;
 float retreat=smoothstep(8.7,10.,s);
 lip-=retreat*.14;
 float depth=max(lip-uv.y,0.);
 vec2 coord=vec2(p.x*1.3,log(1.+depth*10.)*.99);
 float h=heightAt(coord,phase);
 vec3 n=normalize(vec3((heightAt(coord+vec2(.003,0.),phase)-h)*-1450.,(heightAt(coord+vec2(0.,.003),phase)-h)*-1500.+.3,.67));
 vec3 pool=gloss(n,.3);
 float edge=smoothstep(-.002,.003,lip-uv.y);
 col=mix(col,pool,edge);
 if(t<4.45){
 float d=liquid(p,t);
 if(d<.001){
 float e=.0015;
 vec2 grad=vec2(liquid(p+vec2(e,0.),t)-d,liquid(p+vec2(0.,e),t)-d)/e;
 float rim=exp(min(0.,d)*12.);
 vec3 blob=gloss(vec3(grad*rim,.30+max(0.,-d)*4.),1.);
 col=mix(col,blob,1.-smoothstep(-.001,.001,d));
 }}
 gl_FragColor=vec4(col,1.);}`});
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material);mesh.frustumCulled=false;mesh.renderOrder=-10000;return {mesh,uniforms};
}

