import * as THREE from 'three';

// transformada de distância exata (Felzenszwalb) sobre o texto desenhado em canvas: o logo vira SDF sem nenhum arquivo externo
const INF = 1e20;

function dt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}

function dt2d(grade, w, h) {
  const n = Math.max(w, h);
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grade[y * w + x];
    dt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) grade[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grade[y * w + x];
    dt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) grade[y * w + x] = d[x];
  }
  return grade;
}

export async function criarTexturaLogo() {
  const fonte = '500 132px "Jost RNCWEB", sans-serif';
  await document.fonts?.load(fonte).catch(() => {});
  const largura = 768, altura = 192;
  const c = document.createElement('canvas');
  c.width = largura; c.height = altura;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = fonte;
  if ('letterSpacing' in g) g.letterSpacing = '10px';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#fff';
  g.fillText('RNCWEB', largura / 2 + 5, altura * 0.8);
  const px = g.getImageData(0, 0, largura, altura).data;
  const dentro = new Float64Array(largura * altura), fora = new Float64Array(largura * altura);
  for (let i = 0; i < largura * altura; i++) {
    const cheio = px[i * 4 + 3] > 127;
    fora[i] = cheio ? 0 : INF;
    dentro[i] = cheio ? INF : 0;
  }
  dt2d(fora, largura, altura); dt2d(dentro, largura, altura);
  const dados = new Uint16Array(largura * altura);
  for (let i = 0; i < dados.length; i++) dados[i] = THREE.DataUtils.toHalfFloat(Math.sqrt(fora[i]) - Math.sqrt(dentro[i]));
  const textura = new THREE.DataTexture(dados, largura, altura, THREE.RedFormat, THREE.HalfFloatType);
  textura.magFilter = textura.minFilter = THREE.LinearFilter;
  textura.wrapS = textura.wrapT = THREE.ClampToEdgeWrapping;
  textura.needsUpdate = true;
  return { textura, largura, proporcao: largura / altura };
}
// RNCWEB · logo líquido final
