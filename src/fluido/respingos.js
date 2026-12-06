/*! RNCWEB · película no vidro por cima do texto: só existe depois que uma gota real cruza o vidro; escorre, funde e drena pela base */
import { AMBIENTE } from '../glsl/comum.js';
import { tauDaExplosao } from './materia.js';
import { simularVidro, amostrarVidro } from './vidro.js';
import { GOTAS_LENTE } from './lente.js';

const MAX = GOTAS_LENTE.length;

const VERT = `#version 300 es
in vec2 p; out vec2 vUv;
void main() { vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
${AMBIENTE}
uniform vec4 uS[${MAX}];
uniform vec4 uT[${MAX}];
uniform int uN;
uniform float uAspecto;
in vec2 vUv; out vec4 saida;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec2 p = vec2(vUv.x * uAspecto, vUv.y);
  float F = 0.0; vec2 grad = vec2(0.0);
  for (int i = 0; i < ${MAX}; i++) {
    if (i >= uN) break;
    vec4 s = uS[i];
    if (s.z <= 0.0) continue;
    vec4 tr = uT[i];
    // cabeça circular + filete fino de largura constante até o topo do rastro (nada de cone)
    vec2 qc = p - s.xy;
    float ec = exp(-dot(qc, qc) / (s.z * s.z) * 2.2);
    vec2 a = tr.xy, ab = s.xy - a;
    float l2 = dot(ab, ab);
    float h = l2 > 1e-8 ? clamp(dot(p - a, ab) / l2, 0.0, 1.0) : 1.0;
    float rf = s.z * tr.z;
    vec2 qf = p - (a + ab * h);
    float ef = exp(-dot(qf, qf) / (rf * rf) * 2.2);
    if (ec >= ef) { F += ec * s.w; grad += ec * s.w * (-4.4 / (s.z * s.z)) * qc; }
    else { F += ef * s.w; grad += ef * s.w * (-4.4 / (rf * rf)) * qf; }
  }
  float aa = fwidth(F) * 0.8 + 1e-4;
  float m = smoothstep(0.5 - aa, 0.5 + aa, F);
  if (m <= 0.002) { saida = vec4(0.0); return; }
  // espessura: a borda fina deixa passar um pouco de luz âmbar; o miolo é escuro e opaco
  float esp = clamp((F - 0.5) * 1.8, 0.0, 1.0);
  m *= mix(0.62, 1.0, smoothstep(0.0, 0.3, esp));
  // domo: a altura cresce com o campo, a normal sai do gradiente analítico
  float k = 0.018 / max(F, 0.5);
  vec3 n = normalize(vec3(-grad * k, 1.0));
  vec3 v = vec3(0.0, 0.0, 1.0);
  vec3 rf = reflect(-v, n);
  float nv = max(n.z, 0.0);
  float fres = 0.05 + 0.95 * pow(1.0 - nv, 5.0);
  vec3 refl = ambiente(vec3(rf.x, rf.y, -rf.z * 0.6 + 0.4));
  refl *= 0.13 + 0.87 * smoothstep(1.1, 2.1, dot(refl, vec3(0.333)));
  vec3 cor = mix(vec3(0.16, 0.06, 0.018), vec3(0.006, 0.005, 0.0045), smoothstep(0.0, 0.1, esp)) + refl * fres;
  cor += vec3(1.6, 0.78, 0.34) * pow(max(dot(rf, normalize(vec3(0.35, 0.55, 0.75))), 0.0), 160.0) * 1.8;
  cor += vec3(0.85, 0.32, 0.09) * 0.22 * smoothstep(0.6, 2.4, F) * pow(nv, 3.0) * clamp(0.6 - n.y * 2.0, 0.0, 1.0);
  cor = pow(aces(cor), vec3(1.0 / 2.2));
  saida = vec4(cor * m, m);
}`;

export function criarRespingos(canvas, qualidade) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const programa = gl.createProgram();
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, fonte); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('RNCWEB respingos:', gl.getShaderInfoLog(s)); return null; }
    gl.attachShader(programa, s);
  }
  gl.linkProgram(programa);
  gl.useProgram(programa);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(programa, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(programa, n);
  const uS = U('uS'), uT = U('uT'), uN = U('uN'), uAsp = U('uAspecto');

  let escala = qualidade.escalaRespingo, ativo = false, perdido = false, largura = 1, altura = 1;
  let linha = null, versao = -1, ativas = 0, tau = -1;
  const S = new Float32Array(MAX * 4), T = new Float32Array(MAX * 4);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdido = true; });

  function limpar() {
    ativas = 0;
    if (!ativo) return;
    ativo = false;
    canvas.classList.remove('ativo');
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  }

  return {
    // leitura para teste: quantas gotas a película tem e em que τ ela foi amostrada
    get estado() { return { tau, gotas: ativas }; },
    redimensionar(l, a) {
      largura = l; altura = a;
      const dpr = Math.min(devicePixelRatio || 1, 2) * escala;
      canvas.width = Math.round(l * dpr); canvas.height = Math.round(a * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    definirQualidade(q) {
      escala = q.escalaRespingo;
      this.redimensionar(largura, altura);
    },
    parar: limpar,
    // plano: toques planejados pela matéria; a película é simulada uma vez por plano (passo fixo) e amostrada por τ
    atualizar(t, plano) {
      if (plano && plano.versao !== versao) {
        versao = plano.versao;
        linha = simularVidro(plano.gotas.map((g) => g.toque));
      }
      tau = t >= 1 ? tauDaExplosao(t) : -1;
      if (perdido || !linha || tau < 0) { limpar(); return; }
      ativas = amostrarVidro(linha, tau, S, T);
      if (!ativas) { limpar(); return; }
      if (!ativo) { ativo = true; canvas.classList.add('ativo'); }
      gl.useProgram(programa);
      gl.uniform4fv(uS, S); gl.uniform4fv(uT, T);
      gl.uniform1i(uN, linha.n);
      gl.uniform1f(uAsp, largura / altura);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
