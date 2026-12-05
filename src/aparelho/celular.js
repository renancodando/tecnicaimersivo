/*! RNCWEB · smartphone modelado no Blender (GLB + meshopt): camadas reais, explosão no eixo do aparelho e retorno exato */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { texturaDeCircuito } from './geometrias.js';
import { dissolucao, aplicarDissolucaoEm } from './materiais.js';
import { RUIDO } from '../glsl/comum.js';
import { limitar, suavissimo } from '../utilitarios/matematica.js';

export const DIM = { l: 1.44, a: 3.0, p: 0.16, r: 0.21 };
const { l, a } = DIM;

// ordem de cima para baixo na vista explodida; a profundidade de cada camada vem do próprio GLB
export const CAMADAS = [
  { nome: 'vidro', rotulo: 'Tela', explode: 1.62, atraso: 0.0, ancora: [-l * 0.36, a * 0.34, 0] },
  { nome: 'moldura', rotulo: 'Estrutura', explode: 1.0, atraso: 0.07, ancora: [l * 0.5, -a * 0.05, 0] },
  { nome: 'cameras', rotulo: 'Câmeras', explode: 0.6, atraso: 0.14, ancora: [l * 0.36, a * 0.42, 0.03] },
  { nome: 'placa', rotulo: 'Placa principal', explode: 0.14, atraso: 0.21, ancora: [-l * 0.38, a * 0.3, 0.01] },
  { nome: 'bateria', rotulo: 'Bateria', explode: -0.42, atraso: 0.28, ancora: [-l * 0.37, -a * 0.2, 0.02] },
  { nome: 'carcaca', rotulo: 'Carcaça', explode: -1.0, atraso: 0.35, ancora: [l * 0.47, -a * 0.38, 0] },
];
const INTERNAS = new Set(['cameras', 'placa', 'bateria']);
// LOD real dos passivos SMD: a ordem das instâncias vem do Blender (anel de desacoplamento primeiro)
const FRACAO_SMD = { LOW: 0.4, MEDIUM: 0.7, HIGH: 1, ULTRA: 1 };

const carregador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const raizAtivos = `${import.meta.env.BASE_URL}modelos/`;
let promessaExterior = null, promessaInterno = null, promessaProtagonista = null;
export const carregarProtagonista = () => (promessaProtagonista ??= carregador.loadAsync(`${raizAtivos}protagonista.glb`));
export const carregarExterior = () => (promessaExterior ??= carregador.loadAsync(`${raizAtivos}celular-exterior.glb`));
export const carregarInterno = () => (promessaInterno ??= Promise.all([
  carregador.loadAsync(`${raizAtivos}celular-interno.glb`),
  new THREE.TextureLoader().loadAsync(`${raizAtivos}placa-ao.webp`),
  new THREE.TextureLoader().loadAsync(`${raizAtivos}chapa-ao.webp`),
]));

export function materialTela(uniformesComuns, unif = dissolucao, protagonista = false) {
  return new THREE.ShaderMaterial({
    name: 'tela',
    defines: protagonista ? { OLED_PRINCIPAL: 1 } : {},
    // a posição chega quantizada (KHR_mesh_quantization): uDequant devolve as coordenadas reais do display
    uniforms: { ...uniformesComuns, ...unif, uLigada: { value: 0.0 }, uDequant: { value: new THREE.Matrix4() } },
    vertexShader: /* glsl */ `
      uniform mat4 uDequant;
      varying vec2 vUv; varying vec3 vMundoD;
      void main() { vUv = (uDequant * vec4(position, 1.0)).xy; vMundoD = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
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
        // OLED em repouso: preto real com um brilho cobre difuso que respira
        float fio = smoothstep(0.55, 1.0, campo) * 0.6 + 0.4 * smoothstep(0.2, 1.0, ruido2(q * 0.9 - t));
        vec3 cor = vec3(0.004, 0.0035, 0.0035) + vec3(0.75, 0.27, 0.07) * fio * fio * 0.09 * uLigada;
        cor += vec3(0.035, 0.02, 0.012) * smoothstep(1.6, -0.6, q.y) * uLigada;
        #ifdef OLED_PRINCIPAL
          // A lâmina escura reflete uma janela de estúdio. O vinco cobre está sob o vidro.
          vec3 n = normalize(cross(dFdx(vMundoD), dFdy(vMundoD)));
          vec3 refl = reflect(normalize(vMundoD - cameraPosition), n);
          float vinco = q.y - 0.76*q.x - 0.17*sin(q.x*4.1+0.6) - 0.20;
          float luz = smoothstep(-0.68,0.83,q.x);
          float fioOled = exp(-abs(vinco)*39.0) * luz;
          float dobra = exp(-abs(vinco-0.05)*8.0)*luz;
          float janela = smoothstep(-0.64,0.62,refl.x*0.76+refl.y*0.45+q.y*0.43-q.x*0.24);
          cor = vec3(0.009,0.007,0.006) + vec3(0.19,0.161,0.14)*janela*janela;
          cor += (vec3(1.05,0.37,0.09)*fioOled + vec3(0.23,0.072,0.021)*dobra) * (0.44+0.56*uLigada);
          cor += vec3(0.058,0.035,0.024)*exp(-abs(vinco+0.96)*10.0);
        #endif
        gl_FragColor = vec4(cor, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// troca os materiais do GLB pelos equivalentes PBR do site, que já carregam a dissolução líquido → sólido
function vestir(raiz, mats, extra = {}) {
  const telas = [];
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    const nome = o.material?.name;
    const m = extra[nome] ?? mats[nome];
    if (m) o.material = m;
    else console.warn('RNCWEB: material sem equivalente', nome);
    if (nome === 'tela') telas.push(o);
  });
  for (const o of telas) { o.updateMatrix(); o.material.uniforms.uDequant.value.copy(o.matrix); }
}

function transplantar(origem, destino) {
  while (origem?.children.length) destino.add(origem.children[0]);
}

export function criarCelular({ materiais, qualidade, uniformesComuns, exterior }) {
  const raiz = new THREE.Group();
  const pivo = new THREE.Group();
  raiz.add(pivo);
  const tela = materialTela(uniformesComuns, dissolucao, true);
  const cena = exterior.scene.clone(true);
  const acabamentos = { ...materiais, tela };
  cena.traverse((o) => {
    if (!o.isMesh || acabamentos[o.material.name]) return;
    acabamentos[o.material.name] = aplicarDissolucaoEm(o.material.clone());
  });
  vestir(cena, acabamentos);

  const camadas = CAMADAS.map((c) => {
    const grupo = new THREE.Group();
    grupo.name = c.nome;
    const no = cena.getObjectByName(c.nome);
    if (no) { grupo.position.z = no.position.z; transplantar(no, grupo); }
    const marcador = new THREE.Object3D();
    marcador.position.set(...c.ancora);
    grupo.add(marcador);
    grupo.visible = !INTERNAS.has(c.nome);
    pivo.add(grupo);
    return { ...c, z: grupo.position.z, grupo, marcador, internos: [] };
  });
  const porNome = Object.fromEntries(camadas.map((c) => [c.nome, c]));
  transplantar(cena.getObjectByName('modulo_prisma'), porNome.carcaca.grupo);

  let interno = false, explosaoAtual = 0;
  const smd = [];
  const aplicarLod = (q) => { for (const m of smd) m.count = Math.max(1, Math.round(m.userData.total * (FRACAO_SMD[q.nome] ?? 1))); };

  return {
    raiz, pivo, camadas, tela,
    get temInterno() { return interno; },
    // os internos chegam depois, sem travar a intro: placa, bateria, câmeras e a chapa usinada da carcaça
    anexarInterno([gltf, aoPlaca, aoChapa]) {
      if (interno) return;
      const circuito = texturaDeCircuito(qualidade.texturaPlaca, qualidade.texturaPlaca);
      aoPlaca.flipY = false;
      aoChapa.flipY = false;
      const pcb = aplicarDissolucaoEm(new THREE.MeshStandardMaterial({ name: 'pcb', map: circuito, aoMap: aoPlaca, metalness: 0.2, roughness: 0.42 }));
      const chapa = materiais.titanio.clone();
      chapa.aoMap = aoChapa;
      chapa.onBeforeCompile = materiais.titanio.onBeforeCompile;
      chapa.customProgramCacheKey = materiais.titanio.customProgramCacheKey;
      circuito.flipY = false;
      const cenaInt = gltf.scene;
      // o otimizador junta as instâncias SMD na raiz da cena, já em coordenadas do aparelho montado: voltam para a placa
      const soltos = cenaInt.children.filter((o) => !o.name || !['cameras', 'placa', 'bateria', 'carcaca_interna'].includes(o.name));
      const placaNo = cenaInt.getObjectByName('placa');
      const lote = new THREE.Group();
      lote.position.z = -placaNo.position.z;
      for (const o of soltos) lote.add(o);
      placaNo.add(lote);
      for (const nome of INTERNAS) {
        const no = cenaInt.getObjectByName(nome);
        vestir(no, materiais, { pcb });
        porNome[nome].grupo.position.z = porNome[nome].z = no.position.z;
        transplantar(no, porNome[nome].grupo);
      }
      const chapaNo = cenaInt.getObjectByName('carcaca_interna');
      vestir(chapaNo, materiais, { titanio: chapa });
      const sub = new THREE.Group();
      sub.position.z = chapaNo.position.z - porNome.carcaca.z;
      transplantar(chapaNo, sub);
      porNome.carcaca.grupo.add(sub);
      porNome.carcaca.internos.push(sub);
      pivo.traverse((o) => { if (o.isInstancedMesh && o.material !== materiais.ouro) { o.userData.total = o.count; smd.push(o); } });
      aplicarLod(qualidade);
      interno = true;
      this.definirExplosao(explosaoAtual);
    },
    definirQualidade(q) { qualidade = q; aplicarLod(q); },
    // explosão 0..1 escalonada por peça; o destaque empurra a peça escolhida um pouco além
    definirExplosao(e, destaque = '', separacao = 1) {
      explosaoAtual = e;
      const aberto = e > 0.001;
      for (const c of camadas) {
        const k = suavissimo(limitar(e * 1.35 - c.atraso));
        const extra = destaque === c.nome ? 0.28 * Math.sign(c.explode || 1) * e : 0;
        c.grupo.position.z = c.z + (c.explode * separacao + extra) * k;
        c.grupo.position.x = c.explode * 0.07 * k;
        // fechado, o interior fica atrás do display: nem chega à GPU
        if (INTERNAS.has(c.nome)) c.grupo.visible = aberto && interno;
        else for (const o of c.internos) o.visible = aberto;
      }
    },
  };
}

// aparelhos da vitrine: o mesmo exterior do Blender, cor própria e o módulo de câmera de cada família
export function criarCelularSimples({ materiais, uniformesComuns, forma, corTraseira, unif = dissolucao, exterior }) {
  const raiz = new THREE.Group();
  const traseira = materiais.vidroTraseiro.clone();
  traseira.color.set(corTraseira);
  traseira.onBeforeCompile = materiais.vidroTraseiro.onBeforeCompile;
  traseira.customProgramCacheKey = materiais.vidroTraseiro.customProgramCacheKey;
  const tela = materialTela(uniformesComuns, unif);
  const cena = exterior.scene.clone(true);
  vestir(cena, materiais, { tela, vidroTraseiro: traseira });
  for (const nome of ['vidro', 'moldura', 'carcaca']) {
    const no = cena.getObjectByName(nome);
    const g = new THREE.Group();
    g.position.z = no.position.z;
    transplantar(no, g);
    if (nome === 'carcaca') transplantar(cena.getObjectByName(`modulo_${forma}`) ?? cena.getObjectByName('modulo_prisma'), g);
    raiz.add(g);
  }
  raiz.scale.set(1, { prisma: 1, coluna: 1.04, placa: 1.06, disco: 1.03 }[forma] || 1, 1);
  return { raiz, tela };
}
