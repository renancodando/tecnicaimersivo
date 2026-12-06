/*! RNCWEB · gotas que chegam ao vidro da câmera: trajetória balística real, planejada para cruzar o vidro num ponto e num instante definidos */
import { G, velocidadeGota } from './simulacao.js';

// vidro à frente da câmera, em unidades de mundo: perto o bastante para a gota crescer na perspectiva antes do toque
export const PROFUNDIDADE_VIDRO = 1.8;
// gotas grandes e rápidas quase não freiam no ar; as miúdas da coroa usam o arrasto padrão
export const ARRASTO_LENTE = 0.12;
export const ORIGEM_LOCAL = [0, 0.12, 0];
// [x, y do toque no vidro (NDC), τ do toque (s depois do impacto), raio local]
// as grandes tocam no alto e as miúdas embaixo (as miúdas escorrem devagar); a 2ª, maior e mais rápida, alcança a 3ª
// na mesma coluna e as duas se fundem
export const GOTAS_LENTE = [
  [-0.5, 0.42, 0.8, 0.06],
  [0.3, 0.66, 0.92, 0.07],
  [0.34, 0.08, 1.02, 0.045],
  [-0.18, -0.04, 1.1, 0.04],
  [0.66, 0.56, 1.2, 0.055],
  [-0.76, 0.3, 1.3, 0.05],
];
export const PRIMEIRO_TOQUE = Math.min(...GOTAS_LENTE.map((g) => g[2]));

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const quantasNaLente = (qualidade) => Math.min(GOTAS_LENTE.length, Math.max(3, Math.round(qualidade.respingos / 7)));

// camera: { pos, frente, direita, cima } (vetores unitários em mundo), tanMeia (tangente da meia abertura vertical), aspecto
// impacto: ponto do piso onde a gota principal toca; escala: escala do aparelho (o respingo inteiro acompanha)
export function planejarLente(n, camera, impacto, escala, saida = []) {
  const { pos, frente, direita, cima, tanMeia, aspecto } = camera;
  const d = PROFUNDIDADE_VIDRO;
  const alturaVidro = 2 * d * tanMeia;
  const k = ARRASTO_LENTE;
  saida.length = n;
  for (let i = 0; i < n; i++) {
    const [sx, sy, tau, raio] = GOTAS_LENTE[i];
    const ax = sx * tanMeia * aspecto, ay = sy * tanMeia;
    const alvo = [0, 1, 2].map((c) => pos[c] + (frente[c] + direita[c] * ax + cima[c] * ay) * d);
    // inverte x(τ) = x0 + v·f(τ) (+ gravidade em y) para que a gota esteja exatamente no vidro em τ
    const f = (1 - Math.exp(-k * tau)) / k;
    const gy = (G / k) * (tau - f);
    const v = [0, 1, 2].map((c) => ((alvo[c] - impacto[c]) / escala - ORIGEM_LOCAL[c] - (c === 1 ? gy : 0)) / f);
    const g = saida[i] ?? {};
    Object.assign(g, { v, arrasto: k, raio, tau, alvo });
    const vel = velocidadeGota(g, tau, [0, 0, 0]).map((x) => x * escala);
    // o toque em coordenadas do vidro: x ∈ [0, aspecto], y ∈ [0, 1], raio e velocidade em alturas de tela
    g.toque = {
      tau, x: (sx * 0.5 + 0.5) * aspecto, y: sy * 0.5 + 0.5,
      raio: (raio * escala) / alturaVidro,
      vx: dot(vel, direita) / alturaVidro, vy: dot(vel, cima) / alturaVidro,
    };
    saida[i] = g;
  }
  return saida;
}

// distância com sinal do ponto ao vidro: positiva enquanto a gota ainda não chegou
export function distanciaAoVidro(p, camera) {
  return dot([p[0] - camera.pos[0], p[1] - camera.pos[1], p[2] - camera.pos[2]], camera.frente) - PROFUNDIDADE_VIDRO;
}
