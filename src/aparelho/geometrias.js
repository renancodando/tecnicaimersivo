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
export function texturaDeCircuito(largura = 1024, altura = 640, semente = 11) {
  const c = document.createElement('canvas');
  c.width = largura; c.height = altura;
  const g = c.getContext('2d');
  const rnd = aleatorioSemeado(semente);
  g.fillStyle = '#16110e';
  g.fillRect(0, 0, largura, altura);
  const grad = g.createRadialGradient(largura * 0.5, altura * 0.45, 10, largura * 0.5, altura * 0.5, largura * 0.7);
  grad.addColorStop(0, 'rgba(60,38,24,.55)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, largura, altura);
  const passo = 8;
  for (let k = 0; k < 230; k++) {
    let x = Math.round((rnd() * largura) / passo) * passo, y = Math.round((rnd() * altura) / passo) * passo;
    const brilho = 0.35 + rnd() * 0.5;
    g.strokeStyle = `rgba(${200 + rnd() * 30 | 0},${110 + rnd() * 40 | 0},${50 + rnd() * 20 | 0},${brilho})`;
    g.lineWidth = rnd() < 0.15 ? 3 : rnd() < 0.5 ? 1.6 : 1;
    g.beginPath(); g.moveTo(x, y);
    let dir = (rnd() * 8) | 0;
    for (let s = 0; s < 3 + rnd() * 9; s++) {
      const comp = (2 + rnd() * 14) * passo;
      const a = (dir * Math.PI) / 4;
      x += Math.round(Math.cos(a)) * comp; y += Math.round(Math.sin(a)) * comp;
      g.lineTo(x, y);
      dir = (dir + (rnd() < 0.5 ? 1 : 7)) % 8;
    }
    g.stroke();
    g.fillStyle = 'rgba(214,150,90,.9)';
    g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill();
  }
  // malha de pads em volta do processador
  g.fillStyle = 'rgba(205,140,80,.85)';
  for (let i = 0; i < 26; i++) for (const lado of [0, 1, 2, 3]) {
    const u = 0.5 + (i - 12.5) * 0.009;
    const cx = lado < 2 ? largura * u : largura * (0.5 + (lado === 2 ? -0.13 : 0.13));
    const cy = lado < 2 ? altura * (0.5 + (lado === 0 ? -0.2 : 0.2)) : altura * (0.5 + (i - 12.5) * 0.0145);
    g.fillRect(cx - 2, cy - 2, 4, 4);
  }
  g.fillStyle = 'rgba(230,220,205,.55)';
  g.font = '500 13px sans-serif';
  g.fillText('RNCWEB · RW-01 · REV 2.6', largura * 0.06, altura * 0.92);
  g.fillText('U1', largura * 0.4, altura * 0.24);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
