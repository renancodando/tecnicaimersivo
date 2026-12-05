/*! RNCWEB · primitivas procedurais: retângulos arredondados, anéis, fitas flexíveis e a placa de circuito */
import * as THREE from 'three';
import { aleatorioSemeado } from '../utilitarios/matematica.js';

const cache = new Map();
export const memo = (chave, criar) => (cache.has(chave) ? cache.get(chave) : cache.set(chave, criar()).get(chave));

export function formaArredondada(l, a, r, furo = null) {
  const s = new THREE.Shape();
  const x = -l / 2, y = -a / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + l - r, y); s.absarc(x + l - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + l, y + a - r); s.absarc(x + l - r, y + a - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + a); s.absarc(x + r, y + a - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  if (furo) s.holes.push(furo);
  return s;
}

export function caminhoArredondado(l, a, r) {
  const f = formaArredondada(l, a, r);
  const p = new THREE.Path(f.getPoints(12).reverse());
  return p;
}

// placa extrudada com chanfro: centrada em z (espessura total = p)
export function placaArredondada(l, a, r, p, chanfro = 0.006, segmentos = 3) {
  return memo(`placa:${l}:${a}:${r}:${p}:${chanfro}`, () => {
    const g = new THREE.ExtrudeGeometry(formaArredondada(l, a, r), {
      depth: Math.max(0.0005, p - chanfro * 2), bevelEnabled: chanfro > 0, bevelThickness: chanfro, bevelSize: chanfro, bevelSegments: segmentos, curveSegments: 14,
    });
    g.translate(0, 0, -(p - chanfro * 2) / 2);
    return g;
  });
}

export function anelArredondado(l, a, r, parede, p, chanfro = 0.01) {
  return memo(`anel:${l}:${a}:${r}:${parede}:${p}`, () => {
    const furo = caminhoArredondado(l - parede * 2, a - parede * 2, Math.max(0.01, r - parede));
    const g = new THREE.ExtrudeGeometry(formaArredondada(l, a, r, furo), {
      depth: p - chanfro * 2, bevelEnabled: true, bevelThickness: chanfro, bevelSize: chanfro * 0.8, bevelSegments: 4, curveSegments: 18,
    });
    g.translate(0, 0, -(p - chanfro * 2) / 2);
    return g;
  });
}

// fita achatada ao longo de uma curva: cabos flexíveis e laços de líquido
export function fitaAoLongo(curva, largura, espessura, segmentos = 64, lados = 8, perfil = null, fechada = false) {
  const quadros = curva.computeFrenetFrames(segmentos, fechada);
  const pos = [], nor = [], idx = [], prog = [];
  for (let i = 0; i <= segmentos; i++) {
    const u = i / segmentos;
    const p = curva.getPointAt(u);
    const k = perfil ? perfil(u) : 1;
    const N = quadros.normals[i], B = quadros.binormals[i];
    for (let j = 0; j <= lados; j++) {
      const a = (j / lados) * Math.PI * 2;
      const c = Math.cos(a) * k, s = Math.sin(a) * k;
      const n = new THREE.Vector3().addScaledVector(N, Math.cos(a) / largura).addScaledVector(B, Math.sin(a) / espessura).normalize();
      pos.push(p.x + N.x * c * largura + B.x * s * espessura, p.y + N.y * c * largura + B.y * s * espessura, p.z + N.z * c * largura + B.z * s * espessura);
      nor.push(n.x, n.y, n.z);
      prog.push(u);
    }
  }
  for (let i = 0; i < segmentos; i++) for (let j = 0; j < lados; j++) {
    const a = i * (lados + 1) + j, b = a + lados + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('progresso', new THREE.Float32BufferAttribute(prog, 1));
  g.setIndex(idx);
  return g;
}

// trilhas de cobre a 45°, vias e serigrafia — desenhadas uma vez num canvas, nada de foto
// máscara de solda da placa modelada no Blender: o UV é a vista de cima, com o processador em `soc`
// as trilhas saem em leque dos terminais e dobram a 45°, como num layout de verdade
export function texturaDeCircuito(largura = 1024, altura = 1024, { soc = [0.548, 0.508], meio = [0.135, 0.14], semente = 11 } = {}) {
  const c = document.createElement('canvas');
  c.width = largura; c.height = altura;
  const g = c.getContext('2d');
  const rnd = aleatorioSemeado(semente);
  const X = (u) => u * largura, Y = (v) => (1 - v) * altura;
  g.fillStyle = '#120d0a';
  g.fillRect(0, 0, largura, altura);
  for (let k = 0; k < 40; k++) {
    const gr = g.createRadialGradient(X(rnd()), Y(rnd()), 0, X(rnd()), Y(rnd()), largura * (0.1 + rnd() * 0.25));
    gr.addColorStop(0, `rgba(${40 + rnd() * 25 | 0},${24 + rnd() * 12 | 0},${14 + rnd() * 8 | 0},.25)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, largura, altura);
  }
  const cobre = (a) => `rgba(${196 + rnd() * 30 | 0},${104 + rnd() * 34 | 0},${46 + rnd() * 18 | 0},${a})`;
  g.lineCap = 'round'; g.lineJoin = 'round';
  // leque: 18 terminais por lado, cada trilha anda reto, dobra 45° e segue até a borda de um componente imaginário
  for (let lado = 0; lado < 4; lado++) {
    const ang = (lado * Math.PI) / 2, dx = Math.cos(ang), dy = Math.sin(ang), tx = -dy, ty = dx;
    for (let i = 0; i < 18; i++) {
      const u = (i - 8.5) / 8.5;
      const p0 = [soc[0] + dx * meio[0] * 1.04 + tx * u * meio[0] * 0.82, soc[1] + dy * meio[1] * 1.04 + ty * u * meio[1] * 0.82];
      const reto = 0.02 + Math.abs(u) * 0.012, diag = 0.03 + rnd() * 0.05, fim = 0.03 + rnd() * 0.12;
      const s = Math.sign(u) || 1;
      const p1 = [p0[0] + dx * reto, p0[1] + dy * reto];
      const p2 = [p1[0] + (dx + tx * s) * diag * 0.7, p1[1] + (dy + ty * s) * diag * 0.7];
      const p3 = [p2[0] + dx * fim, p2[1] + dy * fim];
      g.strokeStyle = cobre(0.75 + rnd() * 0.2);
      g.lineWidth = largura * 0.0028;
      g.beginPath(); g.moveTo(X(p0[0]), Y(p0[1])); g.lineTo(X(p1[0]), Y(p1[1])); g.lineTo(X(p2[0]), Y(p2[1])); g.lineTo(X(p3[0]), Y(p3[1])); g.stroke();
      g.fillStyle = cobre(0.95);
      g.beginPath(); g.arc(X(p3[0]), Y(p3[1]), largura * 0.0042, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#120d0a';
      g.beginPath(); g.arc(X(p3[0]), Y(p3[1]), largura * 0.0017, 0, Math.PI * 2); g.fill();
      g.fillStyle = cobre(0.95);
      g.fillRect(X(p0[0]) - largura * 0.004, Y(p0[1]) - altura * 0.004, largura * 0.008, altura * 0.008);
    }
  }
  // barramentos e trilhas de roteamento no resto da placa
  const passo = largura / 128;
  for (let k = 0; k < 260; k++) {
    let x = Math.round((rnd() * largura) / passo) * passo, y = Math.round((rnd() * altura) / passo) * passo;
    if (Math.abs(x / largura - soc[0]) < meio[0] * 1.6 && Math.abs(1 - y / altura - soc[1]) < meio[1] * 1.6) continue;
    const feixe = rnd() < 0.25 ? 3 + (rnd() * 4 | 0) : 1;
    const largTrilha = rnd() < 0.12 ? largura * 0.004 : largura * 0.0018;
    let dir = (rnd() * 8) | 0;
    const pontos = [[x, y]];
    for (let s = 0; s < 2 + rnd() * 6; s++) {
      const comp = (3 + rnd() * 16) * passo, a = (dir * Math.PI) / 4;
      x += Math.round(Math.cos(a)) * comp; y += Math.round(Math.sin(a)) * comp;
      pontos.push([x, y]);
      dir = (dir + (rnd() < 0.5 ? 1 : 7)) % 8;
    }
    for (let f = 0; f < feixe; f++) {
      g.strokeStyle = cobre(0.45 + rnd() * 0.4);
      g.lineWidth = largTrilha;
      g.beginPath();
      pontos.forEach(([px, py], i) => (i ? g.lineTo : g.moveTo).call(g, px + f * passo * 0.9, py + f * passo * 0.9));
      g.stroke();
    }
  }
  g.fillStyle = 'rgba(232,222,206,.6)';
  g.font = `500 ${Math.round(largura * 0.016)}px sans-serif`;
  g.fillText('RNCWEB · RW-01 · REV 3.0', X(0.05), Y(0.04));
  g.fillText('U1', X(soc[0] - meio[0]), Y(soc[1] + meio[1] * 1.5));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
