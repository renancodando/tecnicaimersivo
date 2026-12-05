/*! RNCWEB · smartphone procedural em camadas: vidro, display, moldura, câmeras, placa, bateria e carcaça */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { placaArredondada, anelArredondado, formaArredondada, fitaAoLongo, texturaDeCircuito, memo } from './geometrias.js';
import { dissolucao } from './materiais.js';
import { RUIDO } from '../glsl/comum.js';
import { aleatorioSemeado, limitar, suavissimo } from '../utilitarios/matematica.js';

export const DIM = { l: 1.44, a: 3.0, p: 0.16, r: 0.21 };
const { l, a, p, r } = DIM;

// ordem de cima para baixo na vista explodida — a mesma estrutura volta exatamente para o lugar
export const CAMADAS = [
  { nome: 'vidro', rotulo: 'Tela', z: 0.071, explode: 1.62, atraso: 0.0, ancora: [-l * 0.36, a * 0.34, 0] },
  { nome: 'moldura', rotulo: 'Estrutura', z: 0, explode: 1.0, atraso: 0.07, ancora: [l * 0.5, -a * 0.05, 0] },
  { nome: 'cameras', rotulo: 'Câmeras', z: 0.004, explode: 0.6, atraso: 0.14, ancora: [-l * 0.46, a * 0.34, 0.03] },
  { nome: 'placa', rotulo: 'Placa principal', z: -0.012, explode: 0.14, atraso: 0.21, ancora: [l * 0.43, a * 0.3, 0.01] },
  { nome: 'bateria', rotulo: 'Bateria', z: -0.022, explode: -0.42, atraso: 0.28, ancora: [-l * 0.37, -a * 0.2, 0.02] },
  { nome: 'carcaca', rotulo: 'Carcaça', z: -0.066, explode: -1.0, atraso: 0.35, ancora: [l * 0.47, -a * 0.38, 0] },
];

const caixa = (x, y, z, raio = 0.01, seg = 2) =>
  memo(`rb:${x}:${y}:${z}:${raio}`, () => new RoundedBoxGeometry(x, y, z, seg, Math.min(raio, x / 2.01, y / 2.01, z / 2.01)));
const cilindro = (raio, altura, seg = 32) =>
  memo(`cil:${raio}:${altura}:${seg}`, () => new THREE.CylinderGeometry(raio, raio, altura, seg).rotateX(Math.PI / 2));

function malha(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

export function materialTela(uniformesComuns, unif = dissolucao) {
  return new THREE.ShaderMaterial({
    uniforms: { ...uniformesComuns, ...unif, uLigada: { value: 0.0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vMundoD;
      void main() { vUv = position.xy; vMundoD = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      ${RUIDO}
      uniform float uTempo, uLigada, uSolidez, uYBaixo, uYAlto;
      varying vec2 vUv; varying vec3 vMundoD;
      void main() {
        float alturaD = clamp((vMundoD.y - uYBaixo) / (uYAlto - uYBaixo), 0.0, 1.0);
        if (alturaD * 0.62 + ruido3(vMundoD * 4.2) * 0.38 > uSolidez * 1.25 - 0.12) discard;
        vec2 q = vUv;
        float t = uTempo * 0.22;
        float campo = sin(q.y * 2.3 + sin(q.x * 3.1 + t) * 1.4 + ruido2(q * 1.3 + t) * 2.0 - t * 2.0);
        // tela em repouso: brilho cobre difuso que respira, sem desenho literal
        float fio = smoothstep(0.55, 1.0, campo) * 0.6 + 0.4 * smoothstep(0.2, 1.0, ruido2(q * 0.9 - t));
        vec3 cor = vec3(0.004, 0.0035, 0.0035) + vec3(0.75, 0.27, 0.07) * fio * fio * 0.09 * uLigada;
        cor += vec3(0.035, 0.02, 0.012) * smoothstep(1.6, -0.6, q.y) * uLigada;
        gl_FragColor = vec4(cor, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function camadaVidro(m, tela) {
  const g = new THREE.Group();
  g.add(malha(placaArredondada(l - 0.012, a - 0.012, r - 0.006, 0.014, 0.005), m.vidro));
  const moldura = new THREE.Mesh(memo('borda-tela', () => new THREE.ShapeGeometry(formaArredondada(l - 0.014, a - 0.014, r - 0.008), 16)), m.preto);
  moldura.position.z = -0.0095;
  g.add(moldura);
  const display = new THREE.Mesh(memo('display', () => new THREE.ShapeGeometry(formaArredondada(l - 0.07, a - 0.07, r - 0.035), 16)), tela);
  display.position.z = -0.0085;
  g.add(display);
  g.add(malha(cilindro(0.032, 0.002), m.preto, 0, a / 2 - 0.12, -0.007));
  g.add(malha(memo('furo-anel', () => new THREE.TorusGeometry(0.034, 0.004, 8, 32)), m.titanio, 0, a / 2 - 0.12, -0.007));
  g.add(malha(caixa(0.22, 0.012, 0.004, 0.005), m.titanio, 0, a / 2 - 0.035, -0.006));
  return g;
}

function camadaMoldura(m) {
  const g = new THREE.Group();
  g.add(malha(anelArredondado(l, a, r, 0.034, p - 0.012, 0.014), m.bronze));
  g.add(malha(caixa(0.024, 0.36, 0.062, 0.011), m.bronze, l / 2 + 0.01, a * 0.17, 0));
  g.add(malha(caixa(0.024, 0.2, 0.062, 0.011), m.bronze, -l / 2 - 0.01, a * 0.25, 0));
  g.add(malha(caixa(0.024, 0.2, 0.062, 0.011), m.bronze, -l / 2 - 0.01, a * 0.14, 0));
  g.add(malha(caixa(0.022, 0.1, 0.05, 0.01), m.bronzeEscovado, -l / 2 - 0.009, a * 0.35, 0));
  g.add(malha(caixa(0.2, 0.012, 0.052, 0.006), m.preto, 0, -a / 2 + 0.003, 0));
  const furos = new THREE.InstancedMesh(memo('furo', () => new THREE.CylinderGeometry(0.0115, 0.0115, 0.012, 12)), m.preto, 14);
  const mat4 = new THREE.Matrix4();
  for (let i = 0; i < 14; i++) {
    const lado = i < 7 ? -1 : 1, k = i % 7;
    furos.setMatrixAt(i, mat4.makeTranslation(lado * (0.2 + k * 0.045), -a / 2 + 0.003, 0));
  }
  g.add(furos);
  for (const [x, y, w, h] of [[l * 0.3, a / 2, 0.012, 0.02], [-l * 0.3, -a / 2, 0.012, 0.02], [l / 2, a * 0.38, 0.02, 0.012], [-l / 2, -a * 0.38, 0.02, 0.012]]) {
    g.add(malha(caixa(w, h, p - 0.02, 0.004), m.titanio, x, y, 0));
  }
  return g;
}

function lente(m, raio, x, y) {
  const g = new THREE.Group();
  g.position.set(x, y, 0);
  g.add(malha(cilindro(raio, 0.07), m.bronzeEscovado, 0, 0, 0.035));
  g.add(malha(cilindro(raio * 0.84, 0.012), m.lente, 0, 0, 0.073));
  g.add(malha(memo(`aro:${raio}`, () => new THREE.TorusGeometry(raio * 0.92, raio * 0.07, 10, 40)), m.titanio, 0, 0, 0.072));
  g.add(malha(cilindro(raio * 0.36, 0.004), m.preto, 0, 0, 0.0795));
  return g;
}

function camadaCameras(m) {
  const g = new THREE.Group();
  const cx = -l * 0.2, cy = a * 0.34;
  g.add(malha(caixa(0.56, 0.56, 0.035, 0.08), m.grafite, cx, cy, 0));
  g.add(lente(m, 0.105, cx - 0.12, cy + 0.12));
  g.add(lente(m, 0.105, cx - 0.12, cy - 0.12));
  g.add(lente(m, 0.105, cx + 0.13, cy));
  g.add(malha(cilindro(0.035, 0.03), m.luzFlash, cx + 0.15, cy + 0.17, 0.02));
  g.add(malha(cilindro(0.03, 0.03), m.lente, cx + 0.15, cy - 0.17, 0.02));
  const fita = fitaAoLongo(new THREE.CatmullRomCurve3([
    new THREE.Vector3(cx + 0.29, cy - 0.05, 0), new THREE.Vector3(cx + 0.45, cy - 0.1, 0.02), new THREE.Vector3(cx + 0.62, cy - 0.22, -0.01),
  ]), 0.045, 0.004, 24, 6);
  g.add(new THREE.Mesh(fita, m.flexivel));
  return g;
}

function camadaPlaca(m, qualidade, texturaPlaca) {
  const g = new THREE.Group();
  const bl = l * 0.86, ba = a * 0.4, by = a * 0.26;
  const mat = new THREE.MeshStandardMaterial({ map: texturaPlaca, color: 0xffffff, metalness: 0.25, roughness: 0.48 });
  texturaPlaca.repeat.set(1 / bl, 1 / ba);
  texturaPlaca.offset.set(0.5, 0.5);
  mat.onBeforeCompile = m.componente.onBeforeCompile;
  mat.customProgramCacheKey = m.componente.customProgramCacheKey;
  g.add(malha(placaArredondada(bl, ba, 0.06, 0.022, 0.004), mat, 0, by, 0));
  const topo = 0.011;
  const soc = { x: 0.06, y: by + 0.01 };
  g.add(malha(caixa(0.3, 0.3, 0.036, 0.012), m.grafite, soc.x, soc.y, topo + 0.018));
  g.add(malha(caixa(0.24, 0.24, 0.006, 0.006), m.titanio, soc.x, soc.y, topo + 0.039));
  const pinos = new THREE.InstancedMesh(caixa(0.012, 0.03, 0.006, 0.002), m.ouro, 72);
  const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  let n = 0;
  for (let lado = 0; lado < 4; lado++) for (let i = 0; i < 18; i++) {
    const u = (i - 8.5) * 0.0155;
    const ang = (lado * Math.PI) / 2;
    v.set(Math.cos(ang) * 0.168 - Math.sin(ang) * u, Math.sin(ang) * 0.168 + Math.cos(ang) * u, topo + 0.004);
    q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang + Math.PI / 2);
    pinos.setMatrixAt(n++, mt.compose(v.add(new THREE.Vector3(soc.x, soc.y, 0)), q, e));
  }
  g.add(pinos);
  g.add(malha(caixa(0.34, 0.2, 0.03, 0.01), m.titanio, -0.4 * l, by + 0.06, topo + 0.015));
  g.add(malha(caixa(0.22, 0.3, 0.03, 0.01), m.titanio, 0.34 * l, by + 0.02, topo + 0.015));
  g.add(malha(caixa(0.2, 0.13, 0.026, 0.006), m.preto, soc.x - 0.06, by - 0.17, topo + 0.013));
  for (const [x, y] of [[-0.3 * l, by - 0.13], [0.3 * l, by - 0.15]]) {
    g.add(malha(caixa(0.16, 0.05, 0.026, 0.006), m.preto, x, y, topo + 0.013));
    g.add(malha(caixa(0.13, 0.012, 0.006, 0.002), m.ouro, x, y, topo + 0.028));
  }
  // componentes passivos: amostragem com rejeição longe dos chips
  const rnd = aleatorioSemeado(5);
  const total = qualidade.componentes;
  const peq = new THREE.InstancedMesh(caixa(1, 1, 1, 0.08), m.componente, total);
  const cores = [new THREE.Color(0x1a1714), new THREE.Color(0xb59a7a), new THREE.Color(0x3a332d), new THREE.Color(0x8c7357)];
  let k = 0, tent = 0;
  while (k < total && tent++ < total * 20) {
    const x = (rnd() - 0.5) * bl * 0.9, y = by + (rnd() - 0.5) * ba * 0.86;
    if (Math.abs(x - soc.x) < 0.22 && Math.abs(y - soc.y) < 0.22) continue;
    if (Math.abs(x + 0.4 * l) < 0.2 && Math.abs(y - by - 0.06) < 0.13) continue;
    if (Math.abs(x - 0.34 * l) < 0.13 && Math.abs(y - by - 0.02) < 0.17) continue;
    const s = 0.016 + rnd() * 0.03;
    const h = 0.008 + rnd() * 0.014;
    q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), rnd() < 0.5 ? 0 : Math.PI / 2);
    peq.setMatrixAt(k, mt.compose(v.set(x, y, topo + h / 2), q, e.set(s, s * 0.55, h)));
    peq.setColorAt(k++, cores[(rnd() * cores.length) | 0]);
  }
  peq.count = k;
  g.add(peq);
  e.set(1, 1, 1);
  g.add(parafusos(m, [[-bl / 2 + 0.06, by + ba / 2 - 0.06], [bl / 2 - 0.06, by + ba / 2 - 0.06], [-bl / 2 + 0.06, by - ba / 2 + 0.06], [bl / 2 - 0.06, by - ba / 2 + 0.06], [0.02, by - ba / 2 + 0.05]], topo));
  const fita = fitaAoLongo(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.3 * l, by - 0.15, topo + 0.02), new THREE.Vector3(0.3 * l, by - 0.33, 0.05), new THREE.Vector3(0.22 * l, -a * 0.02, 0.02),
  ]), 0.05, 0.004, 24, 6);
  g.add(new THREE.Mesh(fita, m.flexivel));
  return g;
}

function parafusos(m, posicoes, z) {
  const g = new THREE.Group();
  const cabecas = new THREE.InstancedMesh(cilindro(0.02, 0.012, 16), m.parafuso, posicoes.length);
  const fendas = new THREE.InstancedMesh(caixa(0.026, 0.005, 0.004, 0.001), m.preto, posicoes.length * 2);
  g.userData.parafusos = { cabecas, fendas, posicoes, z };
  definirGiroParafusos(g, 0);
  g.add(cabecas, fendas);
  return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _e = new THREE.Vector3(1, 1, 1), _z = new THREE.Vector3(0, 0, 1);
export function definirGiroParafusos(grupo, giro) {
  const { cabecas, fendas, posicoes, z } = grupo.userData.parafusos;
  posicoes.forEach(([x, y], i) => {
    cabecas.setMatrixAt(i, _m.makeTranslation(x, y, z + 0.006 + giro * 0.02));
    for (let k = 0; k < 2; k++) {
      _q.setFromAxisAngle(_z, giro * Math.PI * 6 + k * Math.PI / 2);
      fendas.setMatrixAt(i * 2 + k, _m.compose(_v.set(x, y, z + 0.013 + giro * 0.02), _q, _e));
    }
  });
  cabecas.instanceMatrix.needsUpdate = true;
  fendas.instanceMatrix.needsUpdate = true;
}

function camadaBateria(m) {
  const g = new THREE.Group();
  const by = -a * 0.2;
  g.add(malha(caixa(l * 0.74, a * 0.44, 0.05, 0.03), m.grafite, 0, by, 0));
  const raio = new THREE.Shape([[0.02, 0.12], [-0.06, -0.01], [-0.005, -0.01], [-0.03, -0.12], [0.06, 0.02], [0.005, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)));
  g.add(malha(memo('raio', () => new THREE.ExtrudeGeometry(raio, { depth: 0.004, bevelEnabled: false })), m.ouro, 0, by + 0.05, 0.025));
  g.add(malha(caixa(l * 0.5, 0.012, 0.002, 0.001), m.titanio, 0, by - 0.22, 0.026));
  g.add(malha(caixa(l * 0.36, 0.012, 0.002, 0.001), m.titanio, 0, by - 0.27, 0.026));
  const fita = fitaAoLongo(new THREE.CatmullRomCurve3([
    new THREE.Vector3(l * 0.28, by + a * 0.22, 0.01), new THREE.Vector3(l * 0.34, by + a * 0.26, 0.06), new THREE.Vector3(l * 0.42, by + a * 0.3, 0.12), new THREE.Vector3(l * 0.3, by + a * 0.36, 0.2),
  ]), 0.055, 0.004, 32, 6);
  g.add(new THREE.Mesh(fita, m.flexivel));
  g.add(malha(caixa(0.1, 0.06, 0.02, 0.005), m.preto, l * 0.3, by + a * 0.37, 0.2));
  return g;
}

function camadaCarcaca(m, materialTraseiro, forma = 'prisma') {
  const g = new THREE.Group();
  g.add(malha(placaArredondada(l - 0.01, a - 0.01, r - 0.004, 0.014, 0.005), materialTraseiro, 0, 0, -0.004));
  g.add(malha(placaArredondada(l - 0.08, a - 0.08, r - 0.04, 0.006, 0.002), m.bronzeEscovado, 0, 0, 0.007));
  g.add(malha(anelArredondado(l - 0.02, a - 0.02, r - 0.01, 0.024, 0.05, 0.008), m.bronze, 0, 0, 0.03));
  g.add(malha(caixa(0.46, 0.16, 0.04, 0.02), m.plastico, -l * 0.18, -a * 0.43, 0.03));
  g.add(malha(caixa(0.22, 0.12, 0.04, 0.03), m.titanio, l * 0.25, -a * 0.43, 0.03));
  g.add(malha(memo('bobina', () => new THREE.RingGeometry(0.16, 0.36, 48, 1)), m.ouro, 0, -a * 0.06, 0.0105));
  g.add(malha(caixa(l * 0.6, 0.03, 0.02, 0.006), m.titanio, 0, a * 0.06, 0.02));
  g.add(parafusos(m, [[-l * 0.4, a * 0.44], [l * 0.4, a * 0.44], [-l * 0.4, -a * 0.36], [l * 0.4, -a * 0.36]], 0.01));
  g.add(moduloTraseiro(m, forma));
  return g;
}

// o desenho do módulo traseiro é a assinatura de cada família da vitrine
export function moduloTraseiro(m, forma) {
  const g = new THREE.Group();
  g.position.z = -p / 2 + 0.004;
  g.rotation.y = Math.PI;
  const anel = (raio, x, y) => {
    const s = new THREE.Group();
    s.position.set(x, y, 0);
    s.add(malha(cilindro(raio, 0.03), m.bronze, 0, 0, 0.015));
    s.add(malha(cilindro(raio * 0.8, 0.006), m.lente, 0, 0, 0.031));
    return s;
  };
  if (forma === 'prisma') {
    g.add(malha(caixa(0.6, 0.6, 0.022, 0.13), m.vidroTraseiro, -l * 0.22, a * 0.34, 0.011));
    g.add(anel(0.1, -l * 0.22 - 0.13, a * 0.34 + 0.13), anel(0.1, -l * 0.22 - 0.13, a * 0.34 - 0.13), anel(0.1, -l * 0.22 + 0.13, a * 0.34));
  } else if (forma === 'coluna') {
    for (let i = 0; i < 3; i++) g.add(anel(0.085, -l * 0.3, a * 0.4 - i * 0.24));
  } else if (forma === 'placa') {
    g.add(malha(caixa(0.78, 0.5, 0.024, 0.12), m.vidroTraseiro, -l * 0.14, a * 0.36, 0.012));
    g.add(anel(0.15, -l * 0.14 - 0.17, a * 0.36), anel(0.11, -l * 0.14 + 0.18, a * 0.36));
  } else {
    g.add(malha(cilindro(0.34, 0.024, 48), m.vidroTraseiro, 0, a * 0.3, 0.012));
    g.add(anel(0.1, -0.12, a * 0.3 + 0.1), anel(0.1, 0.12, a * 0.3 + 0.1), anel(0.1, 0, a * 0.3 - 0.13));
  }
  return g;
}

export function criarCelular({ materiais, qualidade, uniformesComuns }) {
  const raiz = new THREE.Group();
  const pivo = new THREE.Group();
  raiz.add(pivo);
  const tela = materialTela(uniformesComuns);
  const textura = texturaDeCircuito(qualidade.texturaPlaca, Math.round(qualidade.texturaPlaca * 0.625));
  const construtores = {
    vidro: () => camadaVidro(materiais, tela),
    moldura: () => camadaMoldura(materiais),
    cameras: () => camadaCameras(materiais),
    placa: () => camadaPlaca(materiais, qualidade, textura),
    bateria: () => camadaBateria(materiais),
    carcaca: () => camadaCarcaca(materiais, materiais.vidroTraseiro),
  };
  const camadas = CAMADAS.map((c) => {
    const grupo = construtores[c.nome]();
    grupo.position.z = c.z;
    grupo.userData = { ...grupo.userData, ...c };
    const marcador = new THREE.Object3D();
    marcador.position.set(...c.ancora);
    grupo.add(marcador);
    pivo.add(grupo);
    return { ...c, grupo, marcador };
  });
  const gruposParafuso = [];
  pivo.traverse((o) => { if (o.userData.parafusos) gruposParafuso.push(o); });

  return {
    raiz, pivo, camadas, tela,
    // explosao 0..1 com escalonamento por peça; destaque empurra a peça escolhida um pouco além
    definirExplosao(e, destaque = '', separacao = 1) {
      for (const c of camadas) {
        const k = suavissimo(limitar((e * 1.35 - c.atraso)));
        const extra = destaque === c.nome ? 0.28 * Math.sign(c.explode || 1) * e : 0;
        c.grupo.position.z = c.z + (c.explode * separacao + extra) * k;
        c.grupo.position.x = c.explode * 0.07 * k;
      }
      const giro = limitar(e * 2.2);
      for (const g of gruposParafuso) definirGiroParafusos(g, giro);
    },
  };
}

export function criarCelularSimples({ materiais, uniformesComuns, forma, corTraseira, unif = dissolucao }) {
  const raiz = new THREE.Group();
  const traseira = materiais.vidroTraseiro.clone();
  traseira.color.set(corTraseira);
  traseira.onBeforeCompile = materiais.vidroTraseiro.onBeforeCompile;
  traseira.customProgramCacheKey = materiais.vidroTraseiro.customProgramCacheKey;
  const tela = materialTela(uniformesComuns, unif);
  const proporcao = { prisma: 1, coluna: 1.04, placa: 1.06, disco: 1.03 }[forma] || 1;
  const vidro = camadaVidro(materiais, tela);
  vidro.position.z = 0.071;
  const moldura = camadaMoldura(materiais);
  const tras = new THREE.Group();
  tras.add(malha(placaArredondada(l - 0.01, a - 0.01, r - 0.004, 0.014, 0.005), traseira, 0, 0, -0.07));
  tras.add(moduloTraseiro(materiais, forma));
  raiz.add(vidro, moldura, tras);
  raiz.scale.set(1, proporcao, 1);
  return { raiz, tela };
}
