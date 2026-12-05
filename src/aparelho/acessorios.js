/*! RNCWEB · acessórios que se formam sobre o aparelho: capinha, película, carregador e a superfície de proteção */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { formaArredondada, anelArredondado, placaArredondada, fitaAoLongo } from './geometrias.js';
import { aplicarDissolucaoEm, novaDissolucao, dissolucao } from './materiais.js';
import { DIM } from './celular.js';
import { AMBIENTE, RUIDO } from '../glsl/comum.js';
import { suave, limitar } from '../utilitarios/matematica.js';

const { l, a, p, r } = DIM;

function geometriaCapa() {
  const lc = l + 0.07, ac = a + 0.07, rc = r + 0.035;
  const furo = new THREE.Path(formaArredondada(0.7, 0.7, 0.17).getPoints(10).map((v) => v.add(new THREE.Vector2(l * 0.22, a * 0.34))).reverse());
  const fundo = new THREE.ExtrudeGeometry(formaArredondada(lc, ac, rc, furo), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 14 });
  fundo.translate(0, 0, -p / 2 - 0.026);
  return fundo;
}

export function criarAcessorios() {
  const grupo = new THREE.Group();
  const frentes = { capinha: novaDissolucao(0), pelicula: novaDissolucao(0), carregador: novaDissolucao(0) };

  const silicone = aplicarDissolucaoEm(new THREE.MeshPhysicalMaterial({ color: 0x3a281d, roughness: 0.62, sheen: 0.6, sheenColor: 0xb06a3c, sheenRoughness: 0.5 }), frentes.capinha);
  const capa = new THREE.Group();
  capa.add(new THREE.Mesh(geometriaCapa(), silicone));
  const borda = new THREE.Mesh(anelArredondado(l + 0.07, a + 0.07, r + 0.035, 0.04, p + 0.05, 0.012), silicone);
  capa.add(borda);

  const vidroFilme = aplicarDissolucaoEm(new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.04, clearcoat: 1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, envMapIntensity: 0.7 }), frentes.pelicula, false);
  const pelicula = new THREE.Mesh(placaArredondada(l - 0.03, a - 0.03, r - 0.015, 0.008, 0.003), vidroFilme);

  const ceramica = aplicarDissolucaoEm(new THREE.MeshPhysicalMaterial({ color: 0xebe4da, roughness: 0.36, clearcoat: 0.4, clearcoatRoughness: 0.3 }), frentes.carregador);
  const metalPlug = aplicarDissolucaoEm(new THREE.MeshStandardMaterial({ color: 0xb8b2ac, metalness: 1, roughness: 0.22 }), frentes.carregador);
  const carregador = new THREE.Group();
  const fonte = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.62, 0.52, 3, 0.1), ceramica);
  fonte.position.set(1.32, -a / 2 + 0.55, -0.45);
  const plug = new THREE.Group();
  plug.add(new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.3, 0.075, 2, 0.03), ceramica));
  const ponta = new THREE.Mesh(new RoundedBoxGeometry(0.085, 0.12, 0.028, 2, 0.012), metalPlug);
  ponta.position.y = 0.2;
  plug.add(ponta);
  const curva = new THREE.CatmullRomCurve3([[1.32, -a / 2 + 0.24, -0.45], [1.25, -a / 2 - 0.3, -0.25], [0.7, -a / 2 - 0.55, 0.05], [0.08, -a / 2 - 0.62, 0.02], [0, -a / 2 - 0.5, 0]].map((v) => new THREE.Vector3(...v)));
  const cabo = new THREE.Mesh(fitaAoLongo(curva, 0.03, 0.03, 80, 8), ceramica);
  carregador.add(fonte, plug, cabo);

  const unifProtecao = { uK: { value: 0 }, uYBaixo: dissolucao.uYBaixo, uYAlto: dissolucao.uYAlto };
  const protecao = new THREE.Mesh(new RoundedBoxGeometry(l + 0.22, a + 0.22, p + 0.22, 6, 0.24), new THREE.ShaderMaterial({
    uniforms: unifProtecao, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vMundo; varying vec3 vNormal;
      void main() { vMundo = (modelMatrix * vec4(position, 1.0)).xyz; vNormal = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * vec4(vMundo, 1.0); }`,
    fragmentShader: /* glsl */ `
      ${AMBIENTE}
      ${RUIDO}
      uniform float uK, uYBaixo, uYAlto;
      varying vec3 vMundo; varying vec3 vNormal;
      void main() {
        float alt = clamp((vMundo.y - uYBaixo) / (uYAlto - uYBaixo), 0.0, 1.0);
        float campo = alt * 0.7 + ruido3(vMundo * 3.0) * 0.3;
        float limiar = uK * 1.2 - 0.1;
        if (campo > limiar) discard;
        vec3 n = normalize(vNormal), v = normalize(cameraPosition - vMundo);
        float f = pow(1.0 - abs(dot(n, v)), 3.0);
        // sobre o marfim, aditivo some: a casca aparece pelo reflexo das luzes fortes e por um véu quente na borda
        vec3 refl = ambiente(reflect(-v, n));
        float forte = smoothstep(1.1, 2.0, dot(refl, vec3(0.333)));
        float borda = smoothstep(0.06, 0.0, limiar - campo) * step(uK, 0.999);
        vec3 cor = mix(vec3(0.42, 0.24, 0.13), refl, forte) + vec3(1.6, 0.6, 0.18) * borda;
        float alfa = clamp(0.05 + 0.42 * f + 0.6 * forte * f + borda, 0.0, 0.85);
        gl_FragColor = vec4(cor, alfa);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));

  grupo.add(capa, pelicula, carregador, protecao);
  grupo.visible = false;

  return {
    grupo,
    atualizar(e) {
      grupo.visible = e.capinha + e.pelicula + e.carregador + e.protecao > 0.002;
      if (!grupo.visible) return;
      for (const f of Object.values(frentes)) { f.uYBaixo.value = dissolucao.uYBaixo.value; f.uYAlto.value = dissolucao.uYAlto.value; }
      const kc = suave(e.capinha), kp = suave(e.pelicula), kr = suave(e.carregador);
      frentes.capinha.uSolidez.value = kc;
      capa.position.z = -(1 - kc) * 0.9;
      capa.visible = kc > 0.001;
      frentes.pelicula.uSolidez.value = kp;
      pelicula.position.z = p / 2 + 0.006 + (1 - kp) * 0.9;
      pelicula.rotation.x = (1 - kp) * 0.25;
      pelicula.visible = kp > 0.001;
      frentes.carregador.uSolidez.value = limitar(kr * 1.3);
      plug.position.set(0, -a / 2 - 0.5 + 0.34 * suave(limitar(kr * 1.4 - 0.4)), 0);
      cabo.visible = kr > 0.3;
      carregador.visible = kr > 0.001;
      unifProtecao.uK.value = e.protecao;
      protecao.visible = e.protecao > 0.001;
    },
  };
}
