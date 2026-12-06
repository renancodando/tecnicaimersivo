/*! RNCWEB · película no vidro: a gota nasce no toque planejado, espalha, segura, escorre (gravidade × ancoragem), deixa rastro que drena e se funde ao tocar outra; tudo sai pela base */
import { aleatorioSemeado } from '../utilitarios/matematica.js';

export const PASSO = 1 / 120;
export const AMOSTRA = 1 / 60;
// τ em que o vidro precisa estar limpo: t = 3 na régua da página, fim da intro
export const FIM = 3.6;
export const CAMPOS = 8;

// velocidade terminal = V_REF·((r/r_ref)² − ANCORA): o peso cresce com o volume, a ancoragem da linha de contato
// (histerese do ângulo) com o perímetro; r_ref é o raio espalhado médio, para o escoamento não depender do tamanho da tela
const V_REF = 0.9;
const ANCORA = 0.12;
const VISIVEL = 0.727; // raio do contorno ÷ raio do campo, com o peso que o shader usa
export const PESO = 1.6;
const RASTRO = 0.15; // volume do rastro por comprimento: λ·L·(0,3·r)²
const ESPESSURA_RASTRO = 0.3;

const capa = (idade) => {
  // κ do volume da calota (V = κ·r³): esfera no toque, achata até 0,25 em 70 ms e recua um pouco para 0,29
  if (idade < 0.07) return 1 - 0.75 * Math.sin((Math.PI / 2) * (idade / 0.07));
  return 0.29 - 0.04 * Math.exp(-(idade - 0.07) / 0.05);
};

// eventos: [{ tau, x, y, raio, vx, vy }] em coordenadas do vidro (x ∈ [0, aspecto], y ∈ [0, 1], base em y = 0)
export function simularVidro(eventos, { fim = FIM, semente = 11 } = {}) {
  const rnd = aleatorioSemeado(semente);
  const n = eventos.length;
  const inicio = n ? Math.min(...eventos.map((e) => e.tau)) : 0;
  const s = eventos.map((e, i) => ({
    e, i, nasceu: false, vivo: false, saiu: false, dono: i, tauSaida: 0,
    x: e.x, y: e.y, vx: 0, vy: 0, vol: 0, volRastro: 0, topoX: e.x, topoY: e.y, idade: 0,
    segura: 0.1 + 0.16 * rnd(), fase: rnd() * 6.283, giro: 0.6 + rnd() * 0.8,
  }));
  const total = Math.max(1, Math.ceil((fim - inicio) / AMOSTRA) + 1);
  const quadros = new Float32Array(total * n * CAMPOS);
  const balanco = new Float64Array(total * 3); // nascido, presente (gota + rastro), drenado
  let drenado = 0, nascido = 0;
  const raio = (g) => Math.cbrt(g.vol / capa(g.idade));
  const rRef = n ? (eventos.reduce((a, e) => a + e.raio, 0) / n) * Math.cbrt(1 / 0.29) : 1;
  const cabeca = (g) => { let d = s[g.dono]; while (d.dono !== d.i) d = s[d.dono]; return d; };

  function passo(tau) {
    for (const g of s) {
      if (!g.nasceu && tau >= g.e.tau) {
        g.nasceu = g.vivo = true;
        g.vol = g.e.raio ** 3;
        nascido += g.vol;
        // o toque herda só um resto do deslizamento que a gota trazia no ar
        g.vx = g.e.vx * 0.012; g.vy = g.e.vy * 0.012;
      }
    }
    for (const g of s) {
      if (!g.vivo) continue;
      // abaixo da borda a gota já se juntou à piscina: segue em queda só para o rastro ter para onde drenar
      if (g.saiu) { g.y += g.vy * PASSO; continue; }
      g.idade += PASSO;
      const r = raio(g);
      const livre = g.idade > g.segura;
      const terminal = livre ? V_REF * Math.max(0, (r / rRef) ** 2 - ANCORA) : 0;
      // relaxa para a velocidade terminal (a gota "solta" em vez de teleportar a velocidade)
      const a = Math.min(1, PASSO / 0.22);
      g.vy += (-terminal - g.vy) * a;
      const lateral = 0.14 * terminal * Math.sin(g.fase + g.y * 9 * g.giro);
      g.vx += (lateral - g.vx) * a;
      g.x += g.vx * PASSO; g.y += g.vy * PASSO;
      if (!g.saiu && g.y + r < -0.02) { g.saiu = true; g.tauSaida = tau; drenado += g.vol; g.vol = 0; }
    }
    // coalescência: contornos que se tocam viram uma gota só, com volume e quantidade de movimento somados
    for (let i = 0; i < n; i++) {
      const a = s[i];
      if (!a.vivo || a.saiu) continue;
      for (let j = i + 1; j < n; j++) {
        const b = s[j];
        if (!b.vivo || b.saiu) continue;
        const ra = raio(a), rb = raio(b);
        if (Math.hypot(a.x - b.x, a.y - b.y) > 0.85 * (ra + rb)) continue;
        const [m, p] = a.vol >= b.vol ? [a, b] : [b, a];
        const v = m.vol + p.vol;
        m.x = (m.x * m.vol + p.x * p.vol) / v; m.y = (m.y * m.vol + p.y * p.vol) / v;
        m.vx = (m.vx * m.vol + p.vx * p.vol) / v; m.vy = (m.vy * m.vol + p.vy * p.vol) / v;
        m.idade = Math.max(m.idade, p.idade);
        m.vol = v; p.vol = 0; p.vivo = false; p.dono = m.i;
      }
    }
    // rastros: o fundo acompanha a gota dona; o topo drena mais devagar e devolve o filme a ela
    for (const g of s) {
      if (!g.nasceu || (g.volRastro <= 0 && !g.vivo && g.dono === g.i && g.saiu)) continue;
      const d = cabeca(g);
      if (!d.nasceu) continue;
      const rd = d.vol > 0 ? raio(d) : ESPESSURA_RASTRO * 0.05;
      const vDesce = Math.max(0, -d.vy);
      let vTopo = 0.3 * vDesce;
      if (d.saiu) vTopo = Math.max(vTopo, 0.4 + 2.5 * (tau - d.tauSaida));
      g.topoY -= vTopo * PASSO;
      g.topoX += (d.x - g.topoX) * Math.min(1, PASSO * 0.6);
      if (g.topoY < d.y) g.topoY = d.y;
      const secao = RASTRO * (ESPESSURA_RASTRO * Math.max(rd, 0.012)) ** 2;
      let comp = Math.max(0, g.topoY - d.y);
      let desejado = secao * comp;
      // o rastro nunca leva mais que 25% do que ainda está na gota: acima disso o topo acompanha a gota
      const teto = d.saiu ? g.volRastro : 0.25 * (d.vol + g.volRastro);
      if (desejado > teto) { desejado = teto; comp = teto / secao; g.topoY = d.y + comp; }
      if (g.topoY < -0.02) desejado = 0;
      const dv = desejado - g.volRastro;
      if (d.saiu || d.vol <= 0) drenado -= dv; else d.vol -= dv;
      g.volRastro += dv;
    }
  }

  let tau = inicio, k = 0;
  const gravar = () => {
    const base = k * n * CAMPOS;
    let presente = 0;
    for (const g of s) {
      const o = base + g.i * CAMPOS;
      presente += g.vol + g.volRastro;
      const d = cabeca(g);
      const temRastro = g.volRastro > 1e-12 && g.topoY > -0.02;
      if (!g.nasceu || (!g.vivo && !temRastro) || (g.saiu && !temRastro)) continue;
      const rd = d.vol > 0 ? raio(d) / VISIVEL : 0.012;
      const fim = g.vivo ? raio(g) / VISIVEL : ESPESSURA_RASTRO * rd;
      quadros[o] = d.x; quadros[o + 1] = d.y; quadros[o + 2] = fim; quadros[o + 3] = PESO;
      quadros[o + 4] = temRastro ? g.topoX : d.x; quadros[o + 5] = temRastro ? g.topoY : d.y;
      quadros[o + 6] = g.vivo ? 0.22 : 0.6; quadros[o + 7] = 1;
    }
    balanco.set([nascido, presente, drenado], k * 3);
    k++;
  };
  gravar();
  let proximo = inicio + AMOSTRA;
  while (k < total) {
    tau += PASSO;
    passo(tau);
    if (tau + 1e-9 >= proximo) { gravar(); proximo += AMOSTRA; }
  }
  return { inicio, fim, n, total, quadros, balanco };
}

// estado do vidro em qualquer τ (ida e volta do scroll): interpolação entre amostras vizinhas, sem integrar nada
export function amostrarVidro(linha, tau, saidaS, saidaT) {
  const { inicio, n, total, quadros } = linha;
  saidaS.fill(0); saidaT.fill(0);
  if (!n || tau < inicio) return 0;
  const u = (tau - inicio) / AMOSTRA;
  if (u >= total - 1) return 0;
  const k = Math.floor(u), f = u - k;
  let ativas = 0;
  for (let i = 0; i < n; i++) {
    const a = (k * n + i) * CAMPOS, b = ((k + 1) * n + i) * CAMPOS;
    const va = quadros[a + 7], vb = quadros[b + 7];
    if (!va && !vb) continue;
    // nascimento e saída entre duas amostras: usa a amostra que existe em vez de interpolar a partir do vazio
    const A = va ? a : b, B = vb ? b : a, ff = va && vb ? f : 0;
    for (let c = 0; c < 4; c++) {
      saidaS[i * 4 + c] = quadros[A + c] + (quadros[B + c] - quadros[A + c]) * ff;
      saidaT[i * 4 + c] = quadros[A + 4 + c] + (quadros[B + 4 + c] - quadros[A + 4 + c]) * ff;
    }
    if (!va && f < 0.5) { saidaS[i * 4 + 2] = 0; continue; }
    if (!vb && f >= 0.5) { saidaS[i * 4 + 2] = 0; continue; }
    ativas++;
  }
  return ativas;
}
