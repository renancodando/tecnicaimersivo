/*! RNCWEB · o mar de matéria preta: heightfield na GPU com ondas, impactos, coroa da explosão e monte de formação */
import * as THREE from 'three';
import { AMBIENTE, RUIDO, LIQUIDO, PISO } from '../glsl/comum.js';

export const Y_PISO = -1.8;

export function criarPiso(qualidade, uniformesComuns) {
  // além de ~20 unidades a névoa já apagou o piso: 32 de largura cobre até 3840 px ultrawide
  const geo = new THREE.PlaneGeometry(34, 15, qualidade.pisoX, qualidade.pisoZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -2.7);

  const uniformes = {
    ...uniformesComuns,
    uYBase: { value: Y_PISO },
    uAmplitude: { value: 1 },
    uRetracao: { value: 0 },
    uImpactos: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
    uCoroa: { value: new THREE.Vector4() },
    uMonte: { value: new THREE.Vector4(2.2, -0.4, 1.2, 0) },
    uRedemoinho: { value: new THREE.Vector4() },
    uBrilhoAnel: { value: new THREE.Vector4(2.2, -0.4, 0, 0) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms: uniformes,
    defines: qualidade.nome === 'LOW' ? {} : { NORMAL_POR_PIXEL: 1 },
    transparent: true, depthWrite: true, premultipliedAlpha: true,
    vertexShader: /* glsl */ `
      ${RUIDO}
      ${PISO}
      uniform float uYBase;
      varying vec3 vMundo;
      varying vec3 vNormal;
      void main() {
        vec2 p = position.xz;
        float e = 0.06;
        float h = alturaPiso(p);
        float hx = alturaPiso(p + vec2(e, 0.0));
        float hz = alturaPiso(p + vec2(0.0, e));
        vNormal = normalize(vec3(h - hx, e, h - hz));
        vMundo = vec3(p.x, uYBase + h, p.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(vMundo, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${AMBIENTE}
      ${RUIDO}
      ${PISO}
      ${LIQUIDO}
      uniform vec4 uBrilhoAnel;
      varying vec3 vMundo;
      varying vec3 vNormal;
      void main() {
        #ifdef NORMAL_POR_PIXEL
          float e = 0.025;
          float h = alturaPiso(vMundo.xz);
          vec3 n = normalize(vec3(h - alturaPiso(vMundo.xz + vec2(e, 0.0)), e, h - alturaPiso(vMundo.xz + vec2(0.0, e))));
        #else
          vec3 n = normalize(vNormal);
        #endif
        vec3 v = normalize(cameraPosition - vMundo);
        vec3 cor = sombrearLiquido(n, v, 0.0);
        // reflexo do aparelho e do seu brilho sobre o líquido (anel quente sob o objeto)
        float d = length(vMundo.xz - uBrilhoAnel.xy);
        cor += vec3(1.4, 0.55, 0.18) * uBrilhoAnel.z * exp(-pow((d - uBrilhoAnel.w) * 3.2, 2.0)) * (0.3 + 0.7 * pow(1.0 - max(dot(n, v), 0.0), 2.0));
        gl_FragColor = vec4(cor, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // horizonte dissolvido no marfim do fundo, sem linha dura
        float a = 1.0 - smoothstep(12.5, 20.0, distance(cameraPosition, vMundo));
        gl_FragColor *= a;
      }`,
  });

  const malha = new THREE.Mesh(geo, material);
  malha.frustumCulled = false;
  malha.renderOrder = 1;
  return {
    malha, uniformes,
    // troca de nível refaz a malha de verdade: o LOW não pode continuar pagando a grade do ULTRA
    definirQualidade(q) {
      const nova = new THREE.PlaneGeometry(34, 15, q.pisoX, q.pisoZ);
      nova.rotateX(-Math.PI / 2);
      nova.translate(0, 0, -2.7);
      malha.geometry.dispose();
      malha.geometry = nova;
      const porPixel = q.nome !== 'LOW';
      if (porPixel !== Boolean(material.defines.NORMAL_POR_PIXEL)) {
        material.defines = porPixel ? { NORMAL_POR_PIXEL: 1 } : {};
        material.needsUpdate = true;
      }
    },
  };
}
