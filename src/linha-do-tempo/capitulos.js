/*! RNCWEB · timeline global: posição real da rolagem → tempo narrativo t (0 a 15), determinístico e reversível */
import { limitar, passo } from '../utilitarios/matematica.js';

export const CAPITULOS = [
  'gota', 'explosao', 'forma', 'hero', 'reparo', 'precisao', 'reconstrucao',
  'loja', 'catalogo', 'acessorios', 'diferenciais', 'sobre', 'avaliacoes', 'duvidas', 'contato',
];
export const T_HERO = 3;
export const T_FINAL = CAPITULOS.length;

// âncoras: [{ y, t }] crescentes; entre elas a interpolação é linear (a suavização fica nos estados)
export function tempoPorRolagem(y, ancoras, yMaximo) {
  if (!ancoras.length) return 0;
  if (y <= ancoras[0].y) return ancoras[0].t;
  for (let i = 1; i < ancoras.length; i++) {
    const a = ancoras[i - 1], b = ancoras[i];
    if (y < b.y) return a.t + (b.t - a.t) * ((y - a.y) / Math.max(1, b.y - a.y));
  }
  const u = ancoras[ancoras.length - 1];
  return u.t + limitar((y - u.y) / Math.max(1, yMaximo - u.y));
}

export function rolagemPorTempo(t, ancoras) {
  for (let i = 1; i < ancoras.length; i++) {
    const a = ancoras[i - 1], b = ancoras[i];
    if (t <= b.t) return a.y + (b.y - a.y) * ((t - a.t) / (b.t - a.t));
  }
  return ancoras[ancoras.length - 1].y;
}

export function medirAncoras() {
  const ancoras = [];
  const abertura = document.getElementById('abertura');
  const topoAbertura = abertura.getBoundingClientRect().top + scrollY;
  const passoAbertura = abertura.offsetHeight / 3;
  for (let k = 0; k < 3; k++) ancoras.push({ y: topoAbertura + k * passoAbertura, t: k });
  document.querySelectorAll('.secao[data-capitulo]').forEach((s) => {
    ancoras.push({ y: s.getBoundingClientRect().top + scrollY, t: Number(s.dataset.capitulo) });
  });
  return ancoras.sort((a, b) => a.t - b.t);
}

// visibilidade editorial de cada capítulo em função de t
export const janela = (t, entra, cheio, sai, some) => passo(entra, cheio, t) * (1 - passo(sai, some, t));

// só escreve no DOM quando o valor muda: estilo recalculado a cada quadro custa caro em celular antigo
const ultimos = new WeakMap();
let indicador = null;
function definirVar(el, nome, valor) {
  const v = valor.toFixed(3);
  const mapa = ultimos.get(el) ?? ultimos.set(el, {}).get(el);
  if (mapa[nome] === v) return;
  mapa[nome] = v;
  el.style.setProperty(nome, v);
}
function alternar(el, classe, ligado) {
  if (el.classList.contains(classe) !== ligado) el.classList.toggle(classe, ligado);
}

export function aplicarTextos(t, elementos, chegada = 1) {
  const { caps, colunas, etapas, diferenciais, rotulos } = elementos;
  const vis = [
    janela(t, -1, 0, 0.72, 0.92),
    janela(t, 1.12, 1.32, 1.8, 1.95),
    janela(t, 2.2, 2.45, 2.86, 2.98),
  ];
  caps.forEach((c, i) => {
    definirVar(c, '--vis', vis[i]);
    alternar(c, 'visivel', vis[i] > 0.002);
  });
  for (const el of colunas) {
    const i = Number(el.dataset.capitulo);
    const v = (i === T_HERO ? janela(t, 2.9, 3, 3.62, 3.86) * chegada : janela(t, i - 0.22, i + 0.04, i + 0.74, i + 0.94));
    if (el.coluna) definirVar(el.coluna, '--vis', v);
  }
  etapas.forEach((e, k) => alternar(e, 'ativa', t >= 6.08 + k * 0.13));
  diferenciais.forEach((e, k) => alternar(e, 'ativa', t >= 10.04 + k * 0.1));
  if (rotulos) definirVar(rotulos, '--rotulos', janela(t, 4.3, 4.5, 4.86, 4.98));
  indicador ??= document.querySelector('.indicador');
  if (indicador) definirVar(indicador, '--indicador', 1 - passo(0.4, 0.7, t));
}
