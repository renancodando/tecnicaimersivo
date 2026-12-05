/*! RNCWEB · materiais PBR compartilhados + transição líquido → sólido injetada no shader padrão */
import * as THREE from 'three';
import { RUIDO } from '../glsl/comum.js';

// uSolidez 0 = ainda líquido (descartado), 1 = sólido. A frente sobe do chão com ruído e borda cobre incandescente
export const novaDissolucao = (solidez = 1) => ({ uSolidez: { value: solidez }, uYBaixo: { value: -1.8 }, uYAlto: { value: 1.8 } });
export const dissolucao = novaDissolucao();

// cada conjunto de uniformes é uma frente independente (aparelho principal, vitrine, acessórios); o programa GLSL é o mesmo
function injetar(material, extraEmissivo = true, unif = dissolucao) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, unif);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundoD;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMundoD = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#ifdef USE_INSTANCING\nvMundoD = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#endif');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMundoD;\nuniform float uSolidez, uYBaixo, uYAlto;\n${RUIDO}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float alturaD = clamp((vMundoD.y - uYBaixo) / (uYAlto - uYBaixo), 0.0, 1.0);
        float campoD = alturaD * 0.62 + ruido3(vMundoD * 4.2) * 0.38;
        float limiarD = uSolidez * 1.25 - 0.12;
        if (campoD > limiarD) discard;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${extraEmissivo ? 'totalEmissiveRadiance += vec3(2.4, 0.85, 0.22) * smoothstep(0.07, 0.0, limiarD - campoD) * step(uSolidez, 0.999);' : ''}`);
  };
  material.customProgramCacheKey = () => `rncweb-dissolve-${extraEmissivo}`;
  return material;
}

export function criarMateriais(unif = dissolucao) {
  const m = {
    bronze: new THREE.MeshPhysicalMaterial({ color: 0xb37a57, metalness: 1, roughness: 0.2, clearcoat: 0.4, clearcoatRoughness: 0.12, envMapIntensity: 1.25 }),
    bronzeEscovado: new THREE.MeshPhysicalMaterial({ color: 0x9c6a4b, metalness: 1, roughness: 0.38, envMapIntensity: 1.1 }),
    titanio: new THREE.MeshStandardMaterial({ color: 0xa6a09a, metalness: 1, roughness: 0.32, envMapIntensity: 1.1 }),
    vidro: new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    vidroTraseiro: new THREE.MeshPhysicalMaterial({ color: 0x181513, metalness: 0.15, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2 }),
    preto: new THREE.MeshStandardMaterial({ color: 0x0b0a09, metalness: 0.3, roughness: 0.45 }),
    grafite: new THREE.MeshPhysicalMaterial({ color: 0x23201e, metalness: 0.25, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    plastico: new THREE.MeshStandardMaterial({ color: 0x1a1816, metalness: 0, roughness: 0.62 }),
    lente: new THREE.MeshPhysicalMaterial({ color: 0x05070a, metalness: 0.2, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0, iridescence: 0.6, iridescenceIOR: 1.6, envMapIntensity: 1.8 }),
    ouro: new THREE.MeshStandardMaterial({ color: 0xc98d4f, metalness: 1, roughness: 0.28 }),
    flexivel: new THREE.MeshStandardMaterial({ color: 0xc0651f, metalness: 0.15, roughness: 0.42, side: THREE.DoubleSide }),
    componente: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.45 }),
    parafuso: new THREE.MeshStandardMaterial({ color: 0x8f8b86, metalness: 1, roughness: 0.25 }),
    luzFlash: new THREE.MeshStandardMaterial({ color: 0xf5e7cf, emissive: 0x6b5a40, roughness: 0.3 }),
    // internos modelados no Blender: cada nome casa com o material do GLB
    encapsulamento: new THREE.MeshStandardMaterial({ color: 0x141312, metalness: 0, roughness: 0.62 }),
    estanho: new THREE.MeshStandardMaterial({ color: 0xbdbab5, metalness: 1, roughness: 0.22 }),
    ceramica: new THREE.MeshStandardMaterial({ color: 0x8a6a4c, metalness: 0, roughness: 0.5 }),
    resistor: new THREE.MeshStandardMaterial({ color: 0x0f0f0f, metalness: 0, roughness: 0.55 }),
    tantalo: new THREE.MeshStandardMaterial({ color: 0x9c5a1c, metalness: 0, roughness: 0.4 }),
    blindagem: new THREE.MeshStandardMaterial({ color: 0xb4b1ac, metalness: 1, roughness: 0.34 }),
    bateria: new THREE.MeshPhysicalMaterial({ color: 0x0e0e10, metalness: 0.1, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    adesivo: new THREE.MeshStandardMaterial({ color: 0xd4cbbd, metalness: 0, roughness: 0.7 }),
    cobre: new THREE.MeshStandardMaterial({ color: 0xd98a5c, metalness: 1, roughness: 0.24 }),
  };
  for (const [nome, mat] of Object.entries(m)) injetar(mat, nome !== 'vidro', unif);
  return m;
}

export function aplicarDissolucaoEm(material, unif = dissolucao, borda = true) { return injetar(material, borda, unif); }
