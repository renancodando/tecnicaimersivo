/*! RNCWEB · diretor: interface primeiro, cena 3D carregada em paralelo, uma única timeline para tudo */
import { iniciarNavegacao, rolarPara } from './interface/navegacao.js';
import { iniciarCatalogo } from './interface/catalogo.js';
import { iniciarOrcamento } from './interface/orcamento.js';
import { iniciarDialogo } from './interface/dialogo.js';
import { iniciarServicos, iniciarAcessorios, iniciarDepoimentos, iniciarPerguntas, iniciarPreferenciaEfeitos } from './interface/secoes.js';
import { medirAncoras, tempoPorRolagem, aplicarTextos } from './linha-do-tempo/capitulos.js';
import { criarIntro, deveTocarIntro } from './linha-do-tempo/introducao.js';
import { barramento } from './nucleo/eventos.js';
import { suportaWebGL2 } from './nucleo/capacidades.js';

const corpo = document.body;
const hero = document.getElementById('inicio');
let experiencia = null;
let ancoras = [];
let alturaMaxima = 1;
let chegada = 1;

iniciarDialogo();
iniciarNavegacao();
iniciarCatalogo();
iniciarOrcamento();
iniciarServicos();
iniciarAcessorios();
iniciarDepoimentos();
iniciarPerguntas();
const reduzidoInicial = iniciarPreferenciaEfeitos((r) => experiencia?.definirReduzido(r));

const elementos = {
  caps: [...document.querySelectorAll('.cap')],
  colunas: [...document.querySelectorAll('.secao-narrativa, .secao-hero')].map((s) => Object.assign(s, { coluna: s.querySelector('.coluna-texto') })),
  etapas: [...document.querySelectorAll('.etapa')],
  diferenciais: [...document.querySelectorAll('.diferenciais li')],
  rotulos: document.getElementById('rotulos'),
};

function medir() {
  ancoras = medirAncoras();
  alturaMaxima = document.documentElement.scrollHeight - innerHeight;
}

const tocarIntro = deveTocarIntro() && !reduzidoInicial && suportaWebGL2();
const intro = criarIntro({ aoTerminar: terminarIntro });

function terminarIntro() {
  corpo.classList.remove('intro-ativa');
  experiencia?.fimDaIntro();
  rolarPara(hero, true, false);
  chegada = 0;
}

if (!tocarIntro) corpo.classList.remove('intro-ativa');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

barramento.ouvir('navegar', ({ destino }) => {
  if (intro.ativa) { intro.pular(); setTimeout(() => rolarPara(destino), 760); return; }
  rolarPara(destino);
});
document.getElementById('pular-intro').addEventListener('click', () => intro.pular());
const pularPorGesto = (e) => {
  if (!intro.ativa) return;
  if (e.type === 'keydown' && !['ArrowDown', 'PageDown', ' ', 'End', 'Enter'].includes(e.key)) return;
  intro.pular();
};
addEventListener('wheel', pularPorGesto, { passive: true });
addEventListener('touchmove', pularPorGesto, { passive: true });
addEventListener('keydown', pularPorGesto);

// leitura do tempo para testes automatizados; ?t= congela um quadro só no servidor de desenvolvimento
const estado = { t: 0, qualidade: () => experiencia?.qualidade() ?? 'SVG' };
Object.defineProperty(window, 'rncweb', { value: Object.freeze({ get t() { return estado.t; }, get qualidade() { return estado.qualidade(); } }) });
const tFixo = import.meta.env.DEV ? parseFloat(new URLSearchParams(location.search).get('t')) : NaN;

let ultimo = performance.now();
function quadro(agora) {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.1, (agora - ultimo) / 1000);
  ultimo = agora;
  if (document.hidden) return;
  const tIntro = intro.tempo(agora, dt);
  const t = Number.isFinite(tFixo) ? tFixo : tIntro ?? tempoPorRolagem(scrollY, ancoras, alturaMaxima);
  estado.t = t;
  if (chegada < 1) chegada = Math.min(1, chegada + dt / 0.9);
  aplicarTextos(t, elementos, chegada);
  experiencia?.quadro(t, dt, agora);
}

// o 3D só entra depois do primeiro conteúdo pintado e de uma janela ociosa: o texto nunca espera o WebGL
const ocioso = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 900 }) : setTimeout(r, 120)));

async function carregarCena() {
  if (!suportaWebGL2()) return ativarReserva();
  await ocioso();
  try {
    const { criarExperiencia } = await import('./motor/experiencia.js');
    experiencia = await criarExperiencia({
      canvas: document.getElementById('cena'),
      respingos: document.getElementById('respingos'),
      reduzido: reduzidoInicial,
      aoFalhar: ativarReserva,
    });
  } catch (erro) {
    console.warn('RNCWEB: cena 3D indisponível, usando a arte em SVG.', erro);
    ativarReserva();
  }
}

async function ativarReserva() {
  experiencia = null;
  document.documentElement.classList.add('sem-3d');
  const { desenharArteReserva } = await import('./interface/reserva.js');
  desenharArteReserva(document.getElementById('arte-reserva'));
  if (intro.ativa) intro.pular();
}

async function iniciar() {
  medir();
  if (tocarIntro) scrollTo(0, 0);
  else if (!location.hash || location.hash === '#inicio') rolarPara(hero, true, false);
  else { const alvo = document.querySelector(location.hash); if (alvo) rolarPara(alvo, true, false); }
  requestAnimationFrame(quadro);
  await carregarCena();
  if (tocarIntro && experiencia) intro.comecar(performance.now());
  else if (tocarIntro) terminarIntro();
}

addEventListener('resize', () => { medir(); experiencia?.redimensionar(); });
document.fonts?.ready.then(medir);
addEventListener('load', medir);
new ResizeObserver(medir).observe(document.getElementById('conteudo'));
iniciar();
