/*! RNCWEB · matéria em raymarch SDF: gota, coroa, jato, gotas balísticas, monte que vira aparelho, escultura e logo */
import * as THREE from 'three';
import { AMBIENTE, RUIDO, LIQUIDO, PISO } from '../glsl/comum.js';
import { Y_PISO } from './piso.js';
import { criarGotas, posicaoGota, calcularImpactos } from './simulacao.js';
import { planejarLente, quantasNaLente, ORIGEM_LOCAL } from './lente.js';
import { criarTexturaLogo } from './logo.js';
import { passo, limitar, suave } from '../utilitarios/matematica.js';

const MAX = 22;

// segundos reais desde o impacto, derivados de t (a intro e o scroll compartilham a mesma régua)
export const tauDaExplosao = (t) => (t < 1.3 ? (t - 1) / 0.3 * 0.5 : 0.5 + (t - 1.3) / 0.7 * 1.3);

const FRAG = /* glsl */ `
${AMBIENTE}
${RUIDO}
${LIQUIDO}
${PISO}
uniform float uYPiso, uFillet;
uniform int uPassos, uNumBlobs;
uniform vec3 uCaixaMin, uCaixaMax;
uniform vec4 uGota, uGotaForma, uPescoco, uJato, uCoroaSdf;
uniform vec4 uBlobs[${MAX}], uRastros[${MAX}];
uniform mat4 uCelInv;
uniform vec4 uCaixa;
uniform float uCelEscala;
uniform vec4 uEscultura;
uniform vec4 uLogo;
uniform vec3 uLogoTam;
uniform sampler2D uLogoSdf;
uniform mat4 uInvVP, uVP;
varying vec2 vNdc;

float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float capsula(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0); return length(pa - ba * h) - r; }
float coneRedondo(vec3 p, vec3 a, vec3 b, float r1, float r2) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0); return (length(pa - ba * h) - mix(r1, r2, h)) * 0.8; }
float retanguloArredondado(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float extrusao(float d2, float z, float h, float e) { vec2 w = vec2(d2 + e, abs(z) - h + e); return length(max(w, 0.0)) + min(max(w.x, w.y), 0.0) - e; }

float aparelho(vec3 p) {
  vec3 q = (uCelInv * vec4(p, 1.0)).xyz;
  q.y += uCaixa.z;
  float caixa = extrusao(retanguloArredondado(q.xy, vec2(0.72, 1.5), 0.21), q.z, 0.08, 0.05);
  float monte = capsula(q, vec3(0.0, -2.2, 0.0), vec3(0.0, 0.3, 0.0), 0.58);
  float d = mix(monte, caixa, uCaixa.y);
  d += (ruido3(q * 2.6 + uTempo * 0.5) - 0.5) * 0.22 * (1.0 - uCaixa.y);
  return d * uCelEscala + uCaixa.w + (1.0 - uCaixa.x) * 3.0;
}

float escultura(vec3 p) {
  vec3 q = p - uEscultura.xyz;
  float s = uCelEscala, k = uEscultura.w;
  float altura = 2.3 * s * k;
  q.y += 0.4 * s * (1.0 - k);
  float ang = q.y / s * 1.35 + uTempo * 0.25;
  float c = cos(ang), sn = sin(ang);
  vec3 r = vec3(c * q.x - sn * q.z, q.y, sn * q.x + c * q.z);
  float coluna = extrusao(retanguloArredondado(vec2(r.x, r.y - altura * 0.5), vec2(0.34 * s, altura * 0.5), 0.16 * s), r.z, 0.075 * s, 0.05 * s) * 0.55;
  vec3 a = q - vec3(0.0, altura * 0.62, 0.0);
  float ca = cos(0.9), sa = sin(0.9);
  a = vec3(a.x, ca * a.y - sa * a.z, sa * a.y + ca * a.z);
  float anel = length(vec2(length(a.xz) - 0.62 * s * k, a.y)) - 0.06 * s;
  return smin(coluna, anel, 0.18 * s);
}

float logo(vec3 p) {
  vec3 q = p - uLogo.xyz;
  vec2 uv = vec2(q.x / uLogoTam.x + 0.5, q.y / uLogoTam.y);
  vec2 fora = max(abs(uv - 0.5) - 0.5, 0.0) * uLogoTam.xy;
  float d2 = texture2D(uLogoSdf, clamp(vec2(uv.x, 1.0 - uv.y), 0.0, 1.0)).r * uLogoTam.z + length(fora);
  // começa como massa disforme e se resolve nas letras
  d2 += (ruido3(q * 2.5 / uLogoTam.y + uTempo * 0.35) - 0.45) * uLogoTam.y * 0.55 * (1.0 - uLogo.w);
  d2 -= uLogoTam.y * 0.08 * (1.0 - uLogo.w);
  return extrusao(d2, q.z, uLogoTam.y * 0.08, uLogoTam.y * 0.035);
}

float materia(vec3 p) {
  float d = 1e5;
  if (uGota.w > 0.0) {
    vec3 q = p - uGota.xyz;
    q.y /= uGotaForma.x;
    float dg = (length(q) - uGota.w) * min(uGotaForma.x, 1.0);
    dg += (ruido3(p * 2.4 + vec3(0.0, uTempo * 0.7, 0.0)) - 0.5) * uGotaForma.w;
    if (uPescoco.w > 0.0) dg = smin(dg, coneRedondo(p, uPescoco.xyz, uGota.xyz + vec3(0.0, uGota.w * 0.55, 0.0), uPescoco.w, uPescoco.w * 2.4), uGota.w * 0.7);
    d = dg;
  }
  for (int i = 0; i < ${MAX}; i++) {
    if (i >= uNumBlobs) break;
    vec4 b = uBlobs[i];
    if (b.w > 0.0) d = smin(d, capsula(p, uRastros[i].xyz, b.xyz, b.w), 0.14 * uCelEscala);
  }
  if (uCoroaSdf.w > 0.0) {
    // coroa de leite: parede fina que sobe do impacto com borda recortada em dedos
    vec2 q = p.xz - uCoroaSdf.xy;
    float ang = atan(q.y, q.x);
    float altura = uCoroaSdf.w * (0.72 + 0.28 * sin(ang * 11.0 + 0.7) * sin(ang * 4.0 - 1.1));
    float parede = abs(length(q) - uCoroaSdf.z) - 0.035 * uCelEscala - max(p.y - uYPiso, 0.0) * 0.05;
    float dc = max(parede, p.y - uYPiso - altura) * 0.8;
    d = smin(d, dc, 0.06 * uCelEscala);
  }
  if (uJato.w > 0.0) d = smin(d, coneRedondo(p, vec3(uJato.x, uYPiso - 0.3, uJato.y), vec3(uJato.x, uYPiso + uJato.z, uJato.y), uJato.w * 1.6, uJato.w), 0.25);
  if (uCaixa.x > 0.0) d = smin(d, aparelho(p), 0.3 * uCelEscala);
  if (uEscultura.w > 0.0) d = min(d, escultura(p));
  if (uLogo.w > 0.0) d = min(d, logo(p));
  return d;
}

float mapa(vec3 p) {
  float m = materia(p);
  if (p.y > uYPiso + 1.7) return m;
  // piso do SDF um pouco abaixo da malha: só a curva de transição aparece por cima dela
  return smin(m, (p.y - uYPiso - alturaPiso(p.xz) + 0.012) * 0.55, uFillet);
}

vec3 normal(vec3 p, float e) {
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * mapa(p + k.xyy * e) + k.yyx * mapa(p + k.yyx * e) + k.yxy * mapa(p + k.yxy * e) + k.xxx * mapa(p + k.xxx * e));
}

void main() {
  vec4 longe = uInvVP * vec4(vNdc, 1.0, 1.0);
  vec3 ro = cameraPosition;
  vec3 rd = normalize(longe.xyz / longe.w - ro);
  vec3 inv = 1.0 / rd;
  vec3 t0 = (uCaixaMin - ro) * inv, t1 = (uCaixaMax - ro) * inv;
  vec3 tmin = min(t0, t1), tmax = max(t0, t1);
  float entra = max(max(tmin.x, tmin.y), max(tmin.z, 0.0));
  float sai = min(min(tmax.x, tmax.y), tmax.z);
  if (sai <= entra) discard;
  float t = entra, d = 1.0;
  bool acertou = false;
  for (int i = 0; i < 128; i++) {
    if (i >= uPassos) break;
    vec3 p = ro + rd * t;
    d = mapa(p);
    if (i == 0 && d < 0.0) discard;
    if (d < 0.0015 * t) { acertou = true; break; }
    t += d * 0.85;
    if (t > sai) break;
  }
  if (!acertou) discard;
  vec3 p = ro + rd * t;
  float m = materia(p);
  // o que é só piso fica com a malha do piso; aqui entra apenas a matéria e a curva de transição
  if (m > uFillet * 0.9) discard;
  vec3 n = normal(p, 0.0025 * t);
  vec3 v = -rd;
  float ao = mix(1.0, clamp(mapa(p + n * 0.12) / 0.12, 0.4, 1.0), smoothstep(uFillet, 0.0, m));
  float base = exp(-max(p.y - uYPiso, 0.0) * 2.2);
  vec3 cor = sombrearLiquido(n, v, 0.012 + 0.035 * base) * (0.6 + 0.4 * ao);
  gl_FragColor = vec4(cor, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec4 clip = uVP * vec4(p, 1.0);
  gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0);
}`;

export function criarMateria(qualidade, uniformesComuns, uniformesPiso, { rig, elementoLogo } = {}) {
  const vec4s = (n) => Array.from({ length: n }, () => new THREE.Vector4());
  const u = {
    ...uniformesPiso, ...uniformesComuns,
    uYPiso: { value: Y_PISO }, uFillet: { value: 0.32 },
    uPassos: { value: qualidade.passos }, uNumBlobs: { value: 0 },
    uCaixaMin: { value: new THREE.Vector3() }, uCaixaMax: { value: new THREE.Vector3() },
    uGota: { value: new THREE.Vector4() }, uGotaForma: { value: new THREE.Vector4(1, 0, 0, 0) },
    uPescoco: { value: new THREE.Vector4() }, uJato: { value: new THREE.Vector4() }, uCoroaSdf: { value: new THREE.Vector4() },
    uBlobs: { value: vec4s(MAX) }, uRastros: { value: vec4s(MAX) },
    uCelInv: { value: new THREE.Matrix4() }, uCaixa: { value: new THREE.Vector4() }, uCelEscala: { value: 1 },
    uEscultura: { value: new THREE.Vector4() },
    uLogo: { value: new THREE.Vector4() }, uLogoTam: { value: new THREE.Vector3(4, 1, 0.01) }, uLogoSdf: { value: null },
    uInvVP: { value: new THREE.Matrix4() }, uVP: { value: new THREE.Matrix4() }, uRetangulo: { value: new THREE.Vector4(-1, -1, 1, 1) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `
      uniform vec4 uRetangulo; varying vec2 vNdc;
      void main() { vNdc = mix(uRetangulo.xy, uRetangulo.zw, position.xy * 0.5 + 0.5); gl_Position = vec4(vNdc, 0.0, 1.0); }`,
    fragmentShader: FRAG,
    depthTest: true, depthWrite: true,
  });
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  malha.frustumCulled = false;
  malha.renderOrder = 2;

  // as gotas que vão até o vidro da câmera ocupam as últimas vagas; a película no vidro nasce do toque delas
  let nLente = quantasNaLente(qualidade);
  let numGotas = Math.min(MAX - nLente, qualidade.gotas);
  const plano = [];
  let versaoLente = 0, chaveLente = '';
  const cam = { pos: [0, 0, 0], frente: [0, 0, 0], direita: [0, 0, 0], cima: [0, 0, 0], tanMeia: 1, aspecto: 1 };
  let gotas = calcularImpactos(criarGotas(numGotas), [0, 0.12, 0], 0);
  const impactosOrdenados = () => gotas.map((g, i) => [g.raio, i]).sort((a, b) => b[0] - a[0]).slice(0, 5).map((x) => x[1]);
  let maiores = impactosOrdenados();

  const caixaMin = new THREE.Vector3(), caixaMax = new THREE.Vector3();
  const tmp = [0, 0, 0], tmp2 = [0, 0, 0];
  const pivoInv = new THREE.Matrix4();
  const cantos = Array.from({ length: 8 }, () => new THREE.Vector3());
  const raio = new THREE.Vector3(), alvo = new THREE.Vector3();
  let logo = null, pedindoLogo = false;
  let vazio = true;

  function incluir(x, y, z, r) {
    if (vazio) { caixaMin.set(x - r, y - r, z - r); caixaMax.set(x + r, y + r, z + r); vazio = false; return; }
    caixaMin.min({ x: x - r, y: y - r, z: z - r }); caixaMax.max({ x: x + r, y: y + r, z: z + r });
  }

  function atualizarLogo(e, camera) {
    if (e.logo <= 0 || !elementoLogo) { u.uLogo.value.w = 0; return; }
    if (!logo) {
      if (!pedindoLogo) { pedindoLogo = true; criarTexturaLogo().then((r) => { logo = r; u.uLogoSdf.value = r.textura; }); }
      u.uLogo.value.w = 0; return;
    }
    const ret = elementoLogo.getBoundingClientRect();
    if (ret.bottom < 0 || ret.top > innerHeight) { u.uLogo.value.w = 0; return; }
    const sx = ((ret.left + ret.width / 2) / innerWidth) * 2 - 1;
    const syBase = 1 - ((ret.top + ret.height * 0.86) / innerHeight) * 2;
    const syTopo = 1 - ((ret.top + ret.height * 0.18) / innerHeight) * 2;
    // letras em pé, flutuando à frente do fundo marfim, exatamente sobre o espaço reservado no rodapé
    const dist = 9;
    raio.set(sx, syBase, 0.5).unproject(camera).sub(camera.position).normalize();
    alvo.copy(camera.position).addScaledVector(raio, dist);
    const alturaVis = rig ? rig.alturaVisivel(dist) : dist * 0.53;
    let H = ((syTopo - syBase) / 2) * alturaVis;
    let L = H * logo.proporcao;
    const larguraMax = ((ret.width / innerWidth) * alturaVis * (innerWidth / innerHeight)) * 0.92;
    if (L > larguraMax) { H *= larguraMax / L; L = larguraMax; }
    u.uLogo.value.set(alvo.x, alvo.y, alvo.z, suave(e.logo));
    u.uLogoTam.value.set(L, H, L / logo.largura);
    incluir(alvo.x, alvo.y + H * 0.5, alvo.z, Math.max(L, H) * 0.62);
  }

  return {
    malha,
    definirQualidade(q) {
      u.uPassos.value = q.passos;
      nLente = quantasNaLente(q);
      const n = Math.min(MAX - nLente, q.gotas);
      if (n !== numGotas) { numGotas = n; gotas = calcularImpactos(criarGotas(numGotas), [0, 0.12, 0], 0); maiores = impactosOrdenados(); }
    },
    // plano das gotas que cruzam o vidro: a película só pode nascer desses toques
    planoLente: () => ({ versao: versaoLente, gotas: plano }),
    atualizar(e, t, raiz, camera) {
      vazio = true;
      const S = raiz.scale.x;
      // a gota cai mais perto do centro; o líquido depois migra até onde o aparelho nasce
      const cx = raiz.position.x * 0.62, cz = raiz.position.z;
      const fx = raiz.position.x;
      const relogio = u.uTempo.value;
      u.uCelEscala.value = S;
      u.uFillet.value = 0.3 * S;

      // 1) gota: nasce de um fio, cresce, o fio rompe, cai e toca o mar em t = 1
      // altura da gota ancorada na tela: acima do título em qualquer proporção
      const yG = rig ? rig.pontoNaTela(0, 0.36 + 0.14 * rig.retrato, 10, alvo).y : raiz.position.y + 0.95 * S;
      let R = S * (0.05 + 0.17 * passo(0, 0.35, t) + 0.3 * passo(0.3, 0.84, t)) * (1 - passo(1.0, 1.07, t));
      const queda = passo(0.86, 1.0, t) ** 1.6;
      const yC = yG + (Y_PISO + R * 0.55 - yG) * queda;
      const along = 1 + 0.32 * Math.sin(Math.PI * limitar((t - 0.86) / 0.16));
      if (R > 0.002 && t < 1.08) {
        u.uGota.value.set(cx, yC, cz, R);
        u.uGotaForma.value.set(along, 0, 0, S * (0.05 * (1 - passo(0.2, 0.9, t)) + 0.03 * queda));
        const pesc = S * 0.05 * (1 - passo(0.74, 0.86, t));
        const topoY = yG + 5 * S;
        const recolhe = passo(0.78, 0.95, t);
        const baseY = yC + R * 0.55 + (topoY - yC) * recolhe;
        u.uPescoco.value.set(cx, topoY, cz, pesc > 0.001 ? pesc : 0);
        if (pesc > 0.001) u.uPescoco.value.y = Math.max(topoY, baseY + 0.01);
        incluir(cx, yC, cz, R * along + 0.2 * S);
        if (pesc > 0.001) { incluir(cx, Math.min(topoY, yC + 3 * S), cz, 0.25 * S); }
      } else u.uGota.value.w = 0;

      // 2) explosão: gotas balísticas, coroa e jato central a partir do ponto de impacto
      const tau = t >= 1 ? tauDaExplosao(t) : -1;
      let ativos = 0;
      for (let i = 0; i < numGotas; i++) {
        const g = gotas[i], b = u.uBlobs.value[i], r = u.uRastros.value[i];
        if (tau <= 0 || tau > g.impacto + 0.35) { b.w = 0; continue; }
        posicaoGota(g, [0, 0.12, 0], tau, tmp);
        posicaoGota(g, [0, 0.12, 0], Math.max(0, tau - 0.022), tmp2);
        // a gota só some ao mergulhar na piscina (o smin com o piso funde as duas); nenhuma desaparece no ar
        const rr = g.raio * S * passo(0, 0.05, tau) * (1 - passo(g.impacto, g.impacto + 0.25, tau));
        b.set(cx + tmp[0] * S, Y_PISO + tmp[1] * S, cz + tmp[2] * S, rr);
        r.set(cx + tmp2[0] * S, Y_PISO + tmp2[1] * S, cz + tmp2[2] * S, 1);
        if (rr > 0) { incluir(b.x, b.y, b.z, rr + 0.15 * S); incluir(r.x, r.y, r.z, rr + 0.15 * S); ativos = i + 1; }
      }
      // 2b) gotas até o vidro: trajetória balística real, planejada para cruzar o vidro no ponto e no instante do toque
      const mw = camera.matrixWorld.elements;
      cam.pos[0] = mw[12]; cam.pos[1] = mw[13]; cam.pos[2] = mw[14];
      cam.direita[0] = mw[0]; cam.direita[1] = mw[1]; cam.direita[2] = mw[2];
      cam.cima[0] = mw[4]; cam.cima[1] = mw[5]; cam.cima[2] = mw[6];
      cam.frente[0] = -mw[8]; cam.frente[1] = -mw[9]; cam.frente[2] = -mw[10];
      cam.tanMeia = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      cam.aspecto = camera.aspect;
      planejarLente(nLente, cam, [cx, Y_PISO, cz], S, plano);
      const chave = plano.map((g) => `${g.toque.x.toFixed(4)},${g.toque.y.toFixed(4)},${g.toque.raio.toFixed(4)}`).join(';');
      if (chave !== chaveLente) { chaveLente = chave; versaoLente++; }
      for (let j = 0; j < nLente; j++) {
        const g = plano[j], k = numGotas + j, b = u.uBlobs.value[k], r = u.uRastros.value[k];
        if (tau <= 0 || tau >= g.tau) { b.w = 0; continue; }
        posicaoGota(g, ORIGEM_LOCAL, tau, tmp);
        // gota rápida continua quase esférica: a cauda fica em ~0,7 raio, não em 22 ms de percurso (virava cone)
        posicaoGota(g, ORIGEM_LOCAL, Math.max(0, tau - (0.7 * g.raio) / Math.hypot(g.v[0], g.v[1], g.v[2])), tmp2);
        const rr = g.raio * S * passo(0, 0.05, tau);
        b.set(cx + tmp[0] * S, Y_PISO + tmp[1] * S, cz + tmp[2] * S, rr);
        r.set(cx + tmp2[0] * S, Y_PISO + tmp2[1] * S, cz + tmp2[2] * S, 1);
        incluir(b.x, b.y, b.z, rr + 0.15 * S); incluir(r.x, r.y, r.z, rr + 0.15 * S);
        ativos = k + 1;
      }
      u.uNumBlobs.value = ativos;
      const coroa = tau > 0 && tau < 0.9 ? Math.sin(Math.PI * limitar(tau / 0.85)) ** 0.8 : 0;
      if (coroa > 0) {
        const raioC = (0.32 + 1.05 * (1 - Math.exp(-tau * 3.2))) * S;
        u.uCoroaSdf.value.set(cx, cz, raioC, 0.85 * S * coroa);
        incluir(cx, Y_PISO + 0.45 * S, cz, raioC + 0.9 * S);
      } else u.uCoroaSdf.value.w = 0;
      const jato = tau > 0.1 && tau < 1.3 ? Math.sin(Math.PI * limitar((tau - 0.1) / 1.2)) : 0;
      if (jato > 0) {
        u.uJato.value.set(cx, cz, 1.7 * S * jato, 0.13 * S * (0.6 + 0.4 * jato));
        incluir(cx, Y_PISO + 0.85 * S * jato, cz, 0.9 * S * jato + 0.4 * S);
      } else u.uJato.value.w = 0;

      // ondas no piso: impacto da gota principal + as cinco maiores gotas
      const pu = uniformesPiso;
      const imp = pu.uImpactos.value;
      imp[0].set(cx, cz, relogio - Math.max(tau, 0), tau > 0 && tau < 4 ? 1.6 : 0);
      maiores.forEach((gi, k) => {
        const g = gotas[gi];
        const desde = tau - g.impacto;
        imp[k + 1].set(cx + g.pontoImpacto[0] * S, cz + g.pontoImpacto[1] * S, relogio - desde, desde > 0 && desde < 4 ? 0.5 + g.raio * 2.5 : 0);
      });
      pu.uCoroa.value.set(cx, cz, (0.25 + 2.1 * (1 - Math.exp(-Math.max(tau, 0) * 2.6))) * S, tau > 0 ? passo(0, 0.1, tau) * (1 - passo(0.25, 1.25, tau)) * S * 0.9 : 0);

      // 3) gravidade e acúmulo → 4) monte que se levanta e vira o aparelho → 5) solidificação
      const f = e.formacao;
      const monte = 0.32 * passo(1.3, 2.0, t) * (1 - passo(2.0, 2.45, t)) - 0.12 * passo(2.25, 2.6, t) * (1 - passo(2.8, 3.2, t));
      pu.uMonte.value.set(fx, cz, 1.35 * S, monte * S);
      pu.uRedemoinho.value.set(fx, cz, 0, passo(1.85, 2.2, t) * (1 - passo(2.6, 3.0, t)));

      const formando = f > 0 && e.solidez < 0.995 && t < 3.2;
      const afundando = t > 11 && e.solidez < 0.995 && e.solidez > 0.005;
      if (formando || afundando) {
        const pivo = raiz.children[0];
        pivo.updateWorldMatrix(true, false);
        pivoInv.copy(pivo.matrixWorld).invert();
        u.uCelInv.value.copy(pivoInv);
        if (formando) u.uCaixa.value.set(1, passo(0.35, 0.95, f), (1 - suave(limitar(f * 1.55))) * 3.6, 0.03 * S * passo(0.6, 0.7, e.solidez + f * 0.5));
        else u.uCaixa.value.set(1, 1 - 0.6 * passo(11.3, 11.6, t), passo(11.25, 11.62, t) * 3.6, 0.03 * S);
        incluir(raiz.position.x, raiz.position.y, raiz.position.z, 1.9 * S);
        incluir(fx, Y_PISO, cz, 1.4 * S);
      } else u.uCaixa.value.x = 0;

      // escultura do capítulo "Tecnologia é feita para continuar"
      if (e.escultura > 0.001) {
        u.uEscultura.value.set(fx, Y_PISO, cz, suave(e.escultura));
        incluir(fx, Y_PISO + 1.2 * S, cz, 1.6 * S);
      } else u.uEscultura.value.w = 0;

      atualizarLogo(e, camera);

      malha.visible = !vazio;
      if (vazio) return;
      caixaMin.y = Math.min(caixaMin.y, Y_PISO - 0.5);
      u.uCaixaMin.value.copy(caixaMin);
      u.uCaixaMax.value.copy(caixaMax);
      u.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      u.uInvVP.value.copy(u.uVP.value).invert();

      // retângulo de tela que cobre a caixa: o raymarch só roda onde há matéria
      let x0 = 1, y0 = 1, x1 = -1, y1 = -1, atras = false;
      for (let i = 0; i < 8; i++) {
        cantos[i].set(i & 1 ? caixaMax.x : caixaMin.x, i & 2 ? caixaMax.y : caixaMin.y, i & 4 ? caixaMax.z : caixaMin.z);
        cantos[i].applyMatrix4(camera.matrixWorldInverse);
        if (cantos[i].z > -camera.near) { atras = true; break; }
        cantos[i].applyMatrix4(camera.projectionMatrix);
        x0 = Math.min(x0, cantos[i].x); x1 = Math.max(x1, cantos[i].x); y0 = Math.min(y0, cantos[i].y); y1 = Math.max(y1, cantos[i].y);
      }
      if (atras) u.uRetangulo.value.set(-1, -1, 1, 1);
      else u.uRetangulo.value.set(Math.max(-1, x0 - 0.02), Math.max(-1, y0 - 0.02), Math.min(1, x1 + 0.02), Math.min(1, y1 + 0.02));
      if (!atras && (x0 > 1 || x1 < -1 || y0 > 1 || y1 < -1)) malha.visible = false;
    },
  };
}
