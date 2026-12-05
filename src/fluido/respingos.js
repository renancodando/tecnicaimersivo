/*! RNCWEB · respingos sobre o vidro da tela: metaballs 2D com gradiente analítico, escorrendo por gravidade — por cima do texto */
import { AMBIENTE } from '../glsl/comum.js';
import { aleatorioSemeado, passo, limitar } from '../utilitarios/matematica.js';
import { tauDaExplosao } from './materia.js';

const MAX = 44;

const VERT = `#version 300 es
in vec2 p; out vec2 vUv;
void main() { vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
${AMBIENTE}
uniform vec4 uS[${MAX}];
uniform vec4 uT[${MAX}];
uniform int uN;
uniform float uAspecto, uAlfa;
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
    vec2 a = tr.xy, b = s.xy, ab = b - a;
    float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-7), 0.0, 1.0);
    float r = mix(s.z * tr.z, s.z, pow(h, 0.6));
    vec2 q = p - (a + ab * h);
    float e = exp(-dot(q, q) / (r * r) * 2.2);
    F += e * s.w;
    grad += e * s.w * (-4.4 / (r * r)) * q;
  }
  float aa = fwidth(F) * 0.8 + 1e-4;
  float m = smoothstep(0.5 - aa, 0.5 + aa, F) * uAlfa;
  if (m <= 0.002) { saida = vec4(0.0); return; }
  // domo: a altura cresce com o campo, a normal sai do gradiente analítico
  float k = 0.018 / max(F, 0.5);
  vec3 n = normalize(vec3(-grad * k, 1.0));
  vec3 v = vec3(0.0, 0.0, 1.0);
  vec3 rf = reflect(-v, n);
  float nv = max(n.z, 0.0);
  float fres = 0.05 + 0.95 * pow(1.0 - nv, 5.0);
  vec3 refl = ambiente(vec3(rf.x, rf.y, -rf.z * 0.6 + 0.4));
  refl *= 0.13 + 0.87 * smoothstep(1.1, 2.1, dot(refl, vec3(0.333)));
  vec3 cor = vec3(0.006, 0.005, 0.0045) + refl * fres;
  cor += vec3(1.6, 0.78, 0.34) * pow(max(dot(rf, normalize(vec3(0.35, 0.55, 0.75))), 0.0), 160.0) * 1.8;
  cor += vec3(0.85, 0.32, 0.09) * 0.22 * smoothstep(0.6, 2.4, F) * pow(nv, 3.0) * clamp(0.6 - n.y * 2.0, 0.0, 1.0);
  cor = pow(aces(cor), vec3(1.0 / 2.2));
  saida = vec4(cor * m, m);
}`;

function gerar(n, semente = 23) {
  const rnd = aleatorioSemeado(semente);
  return Array.from({ length: n }, (_, i) => {
    const grande = i < 5;
    // as grandes nascem perto do impacto; o resto se espalha pelo vidro inteiro, texto incluído
    return {
      perto: grande,
      fx: grande ? (rnd() - 0.5) * 0.3 : 0.04 + rnd() * 0.92,
      fy: grande ? 0.1 + rnd() * 0.25 : 0.22 + rnd() * 0.72,
      raio: grande ? 0.045 + rnd() * 0.05 : 0.012 + Math.pow(rnd(), 1.8) * 0.04,
      nasce: 1.03 + rnd() * 0.17,
      escorre: 1.28 + rnd() * 0.3,
      vel: 0.06 + rnd() * 0.12,
    };
  });
}

export function criarRespingos(canvas, qualidade, origemNaTela) {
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
  const uS = U('uS'), uT = U('uT'), uN = U('uN'), uAsp = U('uAspecto'), uAlfa = U('uAlfa');

  let gotas = gerar(Math.min(MAX, qualidade.respingos));
  let escala = qualidade.escalaRespingo, ativo = false, perdido = false, largura = 1, altura = 1;
  const S = new Float32Array(MAX * 4), T = new Float32Array(MAX * 4);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdido = true; });

  function limpar() {
    if (!ativo) return;
    ativo = false;
    canvas.classList.remove('ativo');
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  }

  return {
    redimensionar(l, a) {
      largura = l; altura = a;
      const dpr = Math.min(devicePixelRatio || 1, 2) * escala;
      canvas.width = Math.round(l * dpr); canvas.height = Math.round(a * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    definirQualidade(q) {
      escala = q.escalaRespingo;
      const n = Math.min(MAX, q.respingos);
      if (n !== gotas.length) gotas = gerar(n);
      this.redimensionar(largura, altura);
    },
    parar: limpar,
    atualizar(t) {
      if (perdido || t < 1.02 || t > 2.5) { limpar(); return; }
      if (!ativo) { ativo = true; canvas.classList.add('ativo'); }
      const asp = largura / altura;
      const o = origemNaTela();
      const ox = (o.x * 0.5 + 0.5) * asp, oy = o.y * 0.5 + 0.5;
      const tau = tauDaExplosao(t);
      gotas.forEach((g, i) => {
        const nasc = passo(g.nasce, g.nasce + 0.035, t);
        const x = g.perto ? ox + g.fx * asp : g.fx * asp, y0 = g.perto ? oy + g.fy : g.fy;
        const esc = Math.max(0, tau - tauDaExplosao(g.escorre));
        const desce = g.vel * (g.raio / 0.04) * esc ** 1.5 * 0.7;
        const r = g.raio * nasc * (1 + 0.25 * passo(g.nasce, g.nasce + 0.08, t)) * (1 - 0.35 * limitar(desce * 2));
        S.set([x, y0 - desce, r, nasc], i * 4);
        T.set([x, y0, 0.24 * (1 - limitar(esc / 1.4)), 0], i * 4);
      });
      gl.useProgram(programa);
      gl.uniform4fv(uS, S); gl.uniform4fv(uT, T);
      gl.uniform1i(uN, gotas.length);
      gl.uniform1f(uAsp, asp);
      gl.uniform1f(uAlfa, 1 - passo(2.0, 2.4, t));
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
