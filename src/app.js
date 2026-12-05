// RNCWEB
import './styles/site.css';
import {iniciarComercio} from './ui/comercio.js';
import {progresso,clamp} from './engine/timeline.js';
iniciarComercio();
const $=s=>document.querySelector(s),chapters=[...document.querySelectorAll('[data-chapter]')],menu=$('#menu'),nav=$('#nav'),canvas=$('#scene'),world=$('.world'),intro=$('.intro');
const pref=matchMedia('(prefers-reduced-motion:reduce)');
function read(k){try{return localStorage.getItem('rncweb:'+k)}catch{return null}}
function save(k,v){try{localStorage.setItem('rncweb:'+k,v)}catch{/* Sem armazenamento disponível. */}}
let reduce=read('efeitos')==='reduzidos'||pref.matches,frame=0,cena=null,start=0,introTime=7,offsets=[],pos=0,active=-1,review=0;
let eligible=!reduce&&!location.hash&&!read('introducao')&&scrollY<4;
function stopIntro(){eligible=false;introTime=7;intro.hidden=true;document.body.classList.remove('introducing');save('introducao','vista');schedule()}
function menuState(v){nav.classList.toggle('open',v);menu.setAttribute('aria-expanded',String(v))}
menu.onclick=()=>menuState(menu.getAttribute('aria-expanded')!=='true');
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){menuState(false);menu.focus()}});
document.addEventListener('click',e=>{if(e.target.closest('a[href^="#"]')){stopIntro();menuState(false)}});
$('#pular').onclick=stopIntro;
function effects(){document.documentElement.classList.toggle('reduced',reduce);$('#efeitos').setAttribute('aria-pressed',String(reduce));if(reduce)stopIntro();schedule()}
$('#efeitos').onclick=()=>{reduce=!reduce;save('efeitos',reduce?'reduzidos':'completos');effects()};pref.onchange=e=>{reduce=e.matches||read('efeitos')==='reduzidos';effects()};
function layout(){offsets=chapters.map(el=>el.getBoundingClientRect().top+scrollY);schedule()}
function schedule(){if(!frame&&!document.hidden)frame=requestAnimationFrame(draw)}
function draw(now){frame=0;pos=progresso(scrollY,offsets);const i=Math.min(chapters.length-1,Math.floor(pos+.13));
 if(i!==active){active=i;const id=['assistencia','assistencia','assistencia','assistencia','catalogo','catalogo','acessorios','sobre','sobre','sobre','contato','contato'][i];nav.querySelectorAll('a').forEach(a=>{if(a.hash==='#'+id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})}
 document.body.classList.toggle('scrolled',scrollY>40);if(introTime<7){introTime=Math.min(7,(now-start)/1000);const n=introTime<2?1:introTime<3.8?2:3;intro.querySelectorAll('[data-intro]').forEach(el=>el.hidden=Number(el.dataset.intro)!==n);if(introTime>=7)stopIntro();else schedule()}
 if(cena){cena.render(pos+(active===9?review*.035:0),introTime,reduce);world.classList.add('ready')}
 canvas.dataset.progress=pos.toFixed(3);canvas.dataset.intro=introTime.toFixed(2);
 for(let j=0;j<chapters.length;j++){const c=chapters[j].querySelector('.copy');if(!c)continue;const delta=pos-j;c.style.transform=reduce?'none':'translateY('+(-clamp(delta)*26)+'px)';c.style.opacity=reduce?'1':String(1-clamp((delta-.12)/.55)*.92)}
 const end=clamp((scrollY+innerHeight-document.querySelector('footer').offsetTop)/Math.max(1,document.querySelector('footer').offsetHeight));document.documentElement.style.setProperty('--end',reduce?'1':end.toFixed(3));}
window.addEventListener('scroll',()=>{if((eligible||introTime<7)&&scrollY>8)stopIntro();schedule()},{passive:true});window.addEventListener('resize',layout);new ResizeObserver(layout).observe(document.body);document.fonts.ready.then(layout);document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()});window.addEventListener('rnc:review',e=>{review=e.detail;schedule()});
async function startRenderer(){try{const {iniciarCena}=await import('./engine/renderer.js');cena=iniciarCena(canvas);if(eligible){await document.fonts.ready;if(eligible){intro.hidden=false;document.body.classList.add('introducing');introTime=0;start=performance.now()}}schedule()}catch{world.classList.remove('ready');stopIntro()}}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();world.classList.remove('ready');cena?.dispose();cena=null;stopIntro();document.querySelector('.markers').replaceChildren()});
canvas.addEventListener('webglcontextrestored',startRenderer);window.addEventListener('pagehide',e=>{if(!e.persisted)cena?.dispose()},{once:true});
layout();effects();startRenderer();

