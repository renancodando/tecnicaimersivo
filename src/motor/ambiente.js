/*! RNCWEB · estúdio de luz procedural: a mesma função GLSL vira PMREM para os metais */
import * as THREE from 'three';
import { AMBIENTE } from '../glsl/comum.js';

export function criarAmbiente(renderizador) {
  const cena = new THREE.Scene();
  const esfera = new THREE.Mesh(
    new THREE.SphereGeometry(10, 64, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `${AMBIENTE}\nvarying vec3 vDir; void main(){ gl_FragColor = vec4(ambiente(normalize(vDir)), 1.0); }`,
    }),
  );
  cena.add(esfera);
  const pmrem = new THREE.PMREMGenerator(renderizador);
  const alvo = pmrem.fromScene(cena, 0.02);
  esfera.geometry.dispose();
  esfera.material.dispose();
  pmrem.dispose();
  return alvo;
}
