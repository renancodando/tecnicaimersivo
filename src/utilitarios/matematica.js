/*! RNCWEB · utilitários numéricos da timeline */
export const limitar = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const misturar = (a, b, t) => a + (b - a) * t;
export const suave = (t) => t * t * (3 - 2 * t);
export const suavissimo = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const passo = (a, b, v) => suave(limitar((v - a) / (b - a)));
export const saidaExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const entradaSaidaCubica = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// mulberry32: mesma semente, mesmo respingo — a intro precisa ser reconstruível pelo scroll
export function aleatorioSemeado(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function interpolarQuadros(quadros, t) {
  if (t <= quadros[0].t) return quadros[0];
  const ultimo = quadros[quadros.length - 1];
  if (t >= ultimo.t) return ultimo;
  let i = 1;
  while (quadros[i].t < t) i++;
  const a = quadros[i - 1], b = quadros[i];
  const k = (b.curva || suave)((t - a.t) / (b.t - a.t));
  const r = {};
  for (const chave in b) {
    if (chave === 't' || chave === 'curva') continue;
    const va = a[chave] ?? b[chave];
    r[chave] = typeof b[chave] === 'number' ? misturar(va, b[chave], k) : k < 0.5 ? va : b[chave];
  }
  return r;
}
