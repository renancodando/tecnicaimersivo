/*! RNCWEB · ferro de solda do mergulho na placa: ponta incandescente encostando nos pinos do processador */
import * as THREE from 'three';
import { suave, limitar } from '../utilitarios/matematica.js';

export function criarFerroDeSolda(materiais) {
  const grupo = new THREE.Group();
  const corpo = new THREE.Group();
  const cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 1.5, 32), materiais.grafite);
  cabo.position.y = 1.45;
  const anel = (y) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.008, 8, 32), materiais.bronze); m.rotation.x = Math.PI / 2; m.position.y = y; return m; };
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.55, 24), materiais.titanio);
  haste.position.y = 0.45;
  const ponta = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.18, 24), new THREE.MeshStandardMaterial({ color: 0x2a1a10, emissive: 0xff6a1a, emissiveIntensity: 0, metalness: 0.6, roughness: 0.3 }));
  ponta.rotation.x = Math.PI;
  ponta.position.y = 0.09;
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  corpo.add(cabo, anel(0.74), anel(0.8), anel(0.86), haste, ponta, halo);
  grupo.add(corpo);
  // pino do processador na placa (coordenadas locais da camada)
  grupo.position.set(0.06 + 0.168, 0.79, 0.016);
  grupo.visible = false;
  return {
    grupo,
    atualizar(e, tempo) {
      grupo.visible = e.mergulho > 0.01;
      if (!grupo.visible) return;
      const k = suave(limitar(e.mergulho * 1.4 - 0.2));
      corpo.rotation.set(-0.95, 0, -0.55);
      corpo.position.set(0.3 * (1 - k), 0.4 * (1 - k), 0.5 * (1 - k) + 0.005);
      const calor = k * (0.85 + 0.15 * Math.sin(tempo * 9));
      ponta.material.emissiveIntensity = 2.4 * calor;
      halo.material.opacity = 0.55 * calor;
      halo.scale.setScalar(0.7 + 0.3 * calor);
    },
  };
}
