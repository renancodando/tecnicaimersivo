/*! RNCWEB · balística determinística da explosão: mesma semente, mesmo estado em qualquer t (ida e volta do scroll) */
import { aleatorioSemeado } from '../utilitarios/matematica.js';

export const G = -9.2;
export const ARRASTO = 1.6;

export function criarGotas(quantidade, semente = 7) {
  const rnd = aleatorioSemeado(semente);
  return Array.from({ length: quantidade }, (_, i) => {
    const ang = rnd() * Math.PI * 2;
    const elev = -0.15 + rnd() * 1.0;
    const vel = 2.0 + rnd() * 3.0;
    const lateral = i < 4 ? 1.35 : 1;
    return {
      raio: i < 3 ? 0.26 + rnd() * 0.08 : 0.07 + rnd() * 0.17,
      v: [Math.cos(ang) * Math.cos(elev) * vel * 1.25 * lateral, Math.sin(elev) * vel * 0.8 + 1.1, Math.sin(ang) * Math.cos(elev) * vel * 0.7 + 0.9],
      impacto: -1,
    };
  });
}

// posição analítica com arrasto linear: x(τ) = x0 + v(1 - e^{-kτ})/k ; y ganha a gravidade com a mesma resposta
// cada gota pode ter o próprio arrasto (as grandes e rápidas que chegam ao vidro quase não freiam)
export function posicaoGota(g, origem, tau, saida) {
  const k = g.arrasto ?? ARRASTO;
  const f = (1 - Math.exp(-k * tau)) / k;
  const gy = (G / k) * (tau - f);
  saida[0] = origem[0] + g.v[0] * f;
  saida[1] = origem[1] + g.v[1] * f + gy;
  saida[2] = origem[2] + g.v[2] * f;
  return saida;
}

export function velocidadeGota(g, tau, saida) {
  const k = g.arrasto ?? ARRASTO;
  const e = Math.exp(-k * tau);
  saida[0] = g.v[0] * e;
  saida[1] = g.v[1] * e + (G / k) * (1 - e);
  saida[2] = g.v[2] * e;
  return saida;
}

// instante de impacto no piso calculado uma vez por bisseção (a função é monotônica depois do ápice)
export function calcularImpactos(gotas, origem, yPiso) {
  const p = [0, 0, 0];
  for (const g of gotas) {
    let a = 0, b = 4;
    for (let i = 0; i < 40; i++) {
      const m = (a + b) / 2;
      posicaoGota(g, origem, m, p);
      const apice = g.v[1] / Math.abs(G) * 1.2;
      if (p[1] > yPiso || m < apice) a = m; else b = m;
    }
    g.impacto = (a + b) / 2;
    posicaoGota(g, origem, g.impacto, p);
    g.pontoImpacto = [p[0], p[2]];
  }
  return gotas;
}
