/*! RNCWEB · vitrine: quatro famílias de aparelho emergindo do mesmo líquido, cada uma com sua geometria */
import * as THREE from 'three';
import { criarMateriais, novaDissolucao } from './materiais.js';
import { criarCelularSimples, DIM } from './celular.js';
import { Y_PISO } from '../fluido/piso.js';
import { limitar, misturar, suave } from '../utilitarios/matematica.js';

const VAGAS = [
  { forma: 'coluna', cor: '#cbb9a6', sx: 0.44, sy: -0.02, sxR: 0.1, syR: -0.42, prof: 13, tam: 0.44, tamR: 0.27, ry: -0.5 },
  { forma: 'placa', cor: '#2d3135', sx: 0.69, sy: -0.06, sxR: 0.5, syR: -0.44, prof: 14.5, tam: 0.4, tamR: 0.25, ry: -0.7 },
  { forma: 'disco', cor: '#7c4f33', sx: 0.9, sy: -0.1, sxR: 0.86, syR: -0.46, prof: 16, tam: 0.36, tamR: 0.23, ry: -0.85 },
  { forma: 'prisma', cor: '#e6dfd6', sx: -0.2, sy: -0.12, sxR: -0.8, syR: -0.47, prof: 15.5, tam: 0.36, tamR: 0.23, ry: 0.6 },
];

export function criarVitrine({ uniformesComuns }) {
  const grupo = new THREE.Group();
  const alvo = new THREE.Vector3();
  const aparelhos = VAGAS.map((v) => {
    const unif = novaDissolucao(0);
    const { raiz, tela } = criarCelularSimples({ materiais: criarMateriais(unif), uniformesComuns, forma: v.forma, corTraseira: v.cor, unif });
    const suporte = new THREE.Group();
    suporte.add(raiz);
    grupo.add(suporte);
    return { ...v, unif, raiz, tela, suporte };
  });
  grupo.visible = false;
  return {
    grupo,
    atualizar(e, rig) {
      grupo.visible = e.vitrine > 0.002;
      if (!grupo.visible) return;
      const r = rig.retrato;
      const tempo = uniformesComuns.uTempo.value;
      aparelhos.forEach((a, i) => {
        const k = limitar(e.vitrine * 1.5 - i * 0.12);
        rig.pontoNaTela(misturar(a.sx, a.sxR, r), misturar(a.sy, a.syR, r), a.prof, alvo);
        const escala = (misturar(a.tam, a.tamR, r) * rig.alturaVisivel(a.prof)) / DIM.a;
        a.suporte.position.copy(alvo);
        a.suporte.position.y -= (1 - suave(k)) * 1.4 * escala;
        a.suporte.scale.setScalar(escala);
        a.suporte.rotation.set(0.04, a.ry + Math.sin(tempo * 0.3 + i) * 0.06, 0.03 * (i % 2 ? 1 : -1));
        a.unif.uSolidez.value = k;
        a.unif.uYBaixo.value = Math.min(Y_PISO, a.suporte.position.y - 1.6 * escala);
        a.unif.uYAlto.value = a.suporte.position.y + 1.7 * escala;
        a.tela.uniforms.uLigada.value = k;
        a.suporte.visible = k > 0.001;
      });
    },
  };
}
