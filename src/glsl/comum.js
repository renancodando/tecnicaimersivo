/*! RNCWEB · GLSL compartilhado: ruído, estúdio procedural e o material do líquido preto */

// o mesmo estúdio alimenta o PMREM dos metais e os reflexos analíticos do líquido — coerência de luz entre tudo
export const AMBIENTE = /* glsl */ `
vec3 ambiente(vec3 d) {
  float y = d.y;
  vec3 ceu = mix(vec3(0.58, 0.50, 0.44), vec3(1.05, 0.97, 0.89), smoothstep(-0.02, 0.55, y));
  vec3 c = mix(vec3(0.010, 0.009, 0.008), ceu, smoothstep(-0.10, 0.06, y));
  c += vec3(1.9, 1.72, 1.52) * smoothstep(0.955, 0.992, dot(d, normalize(vec3(-0.35, 0.82, 0.45))));
  float az = atan(d.x, d.z);
  float horizonte = exp(-pow((y - 0.045) / 0.03, 2.0)) * (0.55 + 0.45 * sin(az * 3.0 + 1.3));
  c += vec3(3.4, 1.28, 0.40) * horizonte;
  c += vec3(3.0, 1.10, 0.32) * smoothstep(0.93, 0.995, dot(d, normalize(vec3(0.95, 0.12, -0.35))));
  c += vec3(2.2, 0.82, 0.24) * smoothstep(0.94, 0.997, dot(d, normalize(vec3(-0.92, 0.06, 0.15))));
  c += vec3(1.3, 0.50, 0.16) * smoothstep(0.96, 0.999, dot(d, normalize(vec3(0.2, -0.02, 1.0))));
  return c;
}
`;

export const RUIDO = /* glsl */ `
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float ruido2(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float hash13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float ruido3(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;

// verniz preto: Fresnel alto, reflexo nítido do estúdio, especular cobre estreito
export const LIQUIDO = /* glsl */ `
uniform vec3 uLuzChave;
vec3 sombrearLiquido(vec3 n, vec3 v, float brilhoInterno) {
  float nv = max(dot(n, v), 0.0);
  vec3 r = reflect(-v, n);
  float f = 0.06 + 0.94 * pow(1.0 - nv, 5.0);
  vec3 refl = ambiente(r);
  // laca preta: o céu marfim quase some, só as fontes de luz fortes desenham o reflexo
  refl *= 0.13 + 0.87 * smoothstep(1.1, 2.1, dot(refl, vec3(0.333)));
  vec3 cor = vec3(0.0035, 0.003, 0.0027) + refl * f;
  float s = pow(max(dot(r, uLuzChave), 0.0), 220.0);
  cor += vec3(1.6, 0.78, 0.34) * s * 2.2;
  float s2 = pow(max(dot(r, normalize(vec3(-0.5, 0.35, 0.8))), 0.0), 60.0);
  cor += vec3(0.9, 0.42, 0.16) * s2 * 0.35;
  // cáustica cobre que a gota concentra na base (luz atravessando o volume)
  cor += vec3(0.95, 0.36, 0.10) * brilhoInterno * pow(nv, 1.5);
  return cor;
}
`;

export const PISO = /* glsl */ `
uniform float uTempo, uAmplitude, uRetracao;
uniform vec4 uImpactos[6];
uniform vec4 uCoroa;
uniform vec4 uMonte;
uniform vec4 uRedemoinho;
float alturaPiso(vec2 p) {
  float prof = clamp((-p.y + 1.0) / 9.0, 0.0, 1.0);
  float amp = uAmplitude * (0.35 + 0.95 * prof) * (1.0 - 0.82 * uRetracao);
  float t = uTempo;
  float h = 0.0;
  h += sin(dot(p, vec2(0.62, 0.78)) * 0.95 + t * 0.55) * 0.22;
  h += sin(dot(p, vec2(-0.85, 0.52)) * 1.45 - t * 0.72) * 0.12;
  h += sin(dot(p, vec2(0.21, -0.98)) * 2.3 + t * 0.95) * 0.055;
  h += sin(dot(p, vec2(0.97, 0.24)) * 3.4 - t * 1.25) * 0.025;
  h += (ruido2(p * 0.45 + vec2(t * 0.06, -t * 0.04)) - 0.5) * 0.38;
  h *= amp;
  for (int i = 0; i < 6; i++) {
    vec4 im = uImpactos[i];
    float tau = t - im.z;
    if (im.w > 0.0 && tau > 0.0 && tau < 4.0) {
      float d = length(p - im.xy);
      float frente = d - tau * 1.5;
      h += im.w * sin(frente * 4.6) * exp(-frente * frente * 0.9) * exp(-tau * 1.0) * 0.2;
    }
  }
  if (uCoroa.w > 0.0) {
    vec2 q = p - uCoroa.xy;
    float d = length(q);
    float ang = atan(q.y, q.x);
    float crista = exp(-pow((d - uCoroa.z) / (0.7 + 0.3 * uCoroa.z), 2.0));
    float recorte = 0.75 + 0.25 * sin(ang * 5.0 + 1.7) * sin(ang * 3.0 - 0.4);
    h += uCoroa.w * crista * recorte * 0.62;
  }
  if (uMonte.w != 0.0) {
    float d = length(p - uMonte.xy) / uMonte.z;
    h += uMonte.w * exp(-d * d * 1.6);
    h -= abs(uMonte.w) * 0.18 * exp(-pow(d - 1.25, 2.0) * 3.0);
  }
  if (uRedemoinho.w > 0.0) {
    vec2 q = p - uRedemoinho.xy;
    float d = length(q);
    h += uRedemoinho.w * sin(d * 5.0 - t * 2.2) * exp(-d * 0.7) * 0.07;
  }
  return h;
}
`;
