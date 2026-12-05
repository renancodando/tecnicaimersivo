/*! RNCWEB · fitas de líquido que abraçam o aparelho no hero e sobem em espiral na escultura */
import * as THREE from 'three';
import { AMBIENTE, RUIDO, LIQUIDO } from '../glsl/comum.js';
import { fitaAoLongo } from '../aparelho/geometrias.js';
import { Y_PISO } from './piso.js';
import { passo } from '../utilitarios/matematica.js';

const ponta = (u) => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), 0.45);

function curvas() {
  const laco = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * 1.35, Math.sin(a) * 0.42 + Math.cos(a) * 0.55, Math.sin(a) * 0.9);
  }), true);
  const espiral = new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => {
    const u = i / 13, a = u * Math.PI * 3.1 + 0.6;
    return new THREE.Vector3(Math.cos(a) * (1.05 + u * 0.2), -1.9 + u * 3.6, Math.sin(a) * (0.75 + u * 0.15));
  }));
  const arco = new THREE.CatmullRomCurve3([[-2.1, -1.2, -0.6], [-1.2, 0.3, 0.7], [0.2, 1.1, 0.9], [1.3, 0.6, -0.2], [1.6, -0.6, -0.9], [0.8, -1.5, -0.7]].map((p) => new THREE.Vector3(...p)));
  return [[laco, 0.12, true], [espiral, 0.095, false], [arco, 0.08, false]];
}

export function criarFitas(uniformesComuns) {
  const grupo = new THREE.Group();
  const unif = { ...uniformesComuns, uRevela: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms: unif,
    vertexShader: /* glsl */ `
      ${RUIDO}
      uniform float uTempo;
      attribute float progresso;
      varying vec3 vMundo; varying vec3 vNormal; varying float vProg;
      void main() {
        vec3 p = position + normal * (ruido3(position * 2.2 + uTempo * 0.6) - 0.5) * 0.035;
        vProg = progresso;
        vMundo = (modelMatrix * vec4(p, 1.0)).xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * vec4(vMundo, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${AMBIENTE}
      ${LIQUIDO}
      uniform float uRevela;
      varying vec3 vMundo; varying vec3 vNormal; varying float vProg;
      void main() {
        if (vProg > uRevela) discard;
        vec3 n = normalize(vNormal);
        vec3 v = normalize(cameraPosition - vMundo);
        if (dot(n, v) < 0.0) n = -n;
        gl_FragColor = vec4(sombrearLiquido(n, v, 0.08), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const malhas = curvas().map(([c, largura, fechada]) => {
    const m = new THREE.Mesh(fitaAoLongo(c, largura, largura * 0.34, 160, 12, fechada ? null : ponta, fechada), material);
    grupo.add(m);
    return m;
  });
  grupo.visible = false;
  return {
    grupo,
    atualizar(e, tempo, raiz) {
      grupo.visible = e.fitas > 0.002;
      if (!grupo.visible) return;
      unif.uRevela.value = Math.min(1.001, e.fitas * 1.15);
      const S = raiz.scale.x;
      grupo.scale.setScalar(S);
      const escultura = e.escultura > 0.01;
      // na escultura as fitas descem para envolver a coluna que nasce do piso
      grupo.position.set(raiz.position.x, escultura ? Y_PISO + 1.6 * S : raiz.position.y, raiz.position.z);
      grupo.rotation.set(0.12, tempo * 0.12 + (escultura ? 0.8 : 0), escultura ? 0 : -0.3);
      malhas[0].visible = !escultura || passo(0.2, 0.6, e.escultura) > 0;
    },
  };
}
