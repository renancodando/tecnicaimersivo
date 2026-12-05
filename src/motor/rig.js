/*! RNCWEB · rig de câmera: converte âncoras de tela em mundo e adapta a composição a qualquer proporção */
import * as THREE from 'three';
import { passo, misturar } from '../utilitarios/matematica.js';
import { DIM } from '../aparelho/celular.js';

export function criarRig(camera) {
  camera.position.set(0, 0.35, 10.5);
  camera.lookAt(0, 0.2, 0);
  const frente = new THREE.Vector3();
  const raio = new THREE.Vector3();
  const alvoPos = new THREE.Vector3();
  const alvoRot = new THREE.Euler();
  const qAlvo = new THREE.Quaternion();
  let retrato = 0, aspecto = 1, primeiro = true;

  function pontoNaTela(sx, sy, prof, saida) {
    camera.getWorldDirection(frente);
    raio.set(sx, sy, 0.5).unproject(camera).sub(camera.position).normalize();
    return saida.copy(camera.position).addScaledVector(raio, prof / Math.max(0.2, raio.dot(frente)));
  }

  return {
    get retrato() { return retrato; },
    redimensionar(l, a) {
      aspecto = l / a;
      retrato = passo(1.2, 0.78, aspecto);
      // em telas estreitas a câmera recua um pouco para o aparelho nunca ser cortado
      camera.position.z = 10.5 + retrato * 1.5;
      camera.fov = 30 + retrato * 6;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
    pontoNaTela,
    alturaVisivel(prof) { return 2 * prof * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); },
    posicionar(raiz, pivo, pose, k, mx, my) {
      const sx = misturar(pose.sx, pose.sxR, retrato);
      const sy = misturar(pose.sy, pose.syR, retrato);
      const tam = misturar(pose.tam, pose.tamR, retrato) * Math.min(1, 0.55 + aspecto * 0.4);
      pontoNaTela(sx, sy, pose.prof, alvoPos);
      const escala = (tam * this.alturaVisivel(pose.prof)) / DIM.a;
      const f = primeiro ? 1 : k;
      primeiro = false;
      raiz.position.lerp(alvoPos, f);
      raiz.scale.setScalar(misturar(raiz.scale.x, escala, f));
      alvoRot.set(pose.rx + my * 0.12, pose.ry + mx * 0.25, pose.rz);
      qAlvo.setFromEuler(alvoRot);
      pivo.quaternion.slerp(qAlvo, f);
    },
  };
}
