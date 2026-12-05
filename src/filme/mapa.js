/*! RNCWEB · régua do filme: tempo narrativo t ↔ quadro renderizado, e a escolha dos quadros vizinhos */

// mapa: [[t, quadro], ...] crescente nos dois eixos, exportado pelo Blender junto com os quadros
export function quadroPorTempo(t, mapa) {
  if (t <= mapa[0][0]) return mapa[0][1];
  for (let i = 1; i < mapa.length; i++) {
    const [t1, q1] = mapa[i];
    if (t <= t1) {
      const [t0, q0] = mapa[i - 1];
      return q0 + (q1 - q0) * ((t - t0) / (t1 - t0));
    }
  }
  return mapa[mapa.length - 1][1];
}

export function tempoPorQuadro(q, mapa) {
  if (q <= mapa[0][1]) return mapa[0][0];
  for (let i = 1; i < mapa.length; i++) {
    const [t1, q1] = mapa[i];
    if (q <= q1) {
      const [t0, q0] = mapa[i - 1];
      return t0 + (t1 - t0) * ((q - q0) / (q1 - q0));
    }
  }
  return mapa[mapa.length - 1][0];
}

// índice do maior quadro renderizado ≤ q (busca binária: a lista vem ordenada)
export function indiceAntes(lista, q) {
  let a = 0, b = lista.length - 1;
  if (q <= lista[0]) return 0;
  if (q >= lista[b]) return b;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (lista[m] <= q) a = m; else b = m;
  }
  return a;
}

// nível de cada índice na ordem grosso → fino: 0, 16, 32… primeiro; depois 8, 24…; e assim por diante
export function nivelGrosso(i, teto = 5) {
  if (i === 0) return teto;
  let n = 0;
  while (n < teto && (i & 1) === 0) { i >>= 1; n++; }
  return n;
}

// mola criticamente amortecida, solução exata: não oscila, não estoura com quadro longo
export function mola(x, v, alvo, w, dt) {
  const y = x - alvo;
  const j = v + w * y;
  const e = Math.exp(-w * dt);
  return [alvo + (y + j * dt) * e, (v - w * j * dt) * e];
}
