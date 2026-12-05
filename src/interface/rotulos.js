/*! RNCWEB · rótulos da vista explodida presos à projeção 3D real, com linhas-guia em SVG */
import * as THREE from 'three';
import { estadoInterface } from '../nucleo/eventos.js';

export function criarRotulos(camadas) {
  const caixa = document.getElementById('rotulos');
  const svg = document.getElementById('rotulos-linhas');
  if (!caixa || !svg) return { atualizar() {} };
  const NS = 'http://www.w3.org/2000/svg';
  const v = new THREE.Vector3();
  const itens = camadas.map((c, i) => {
    const el = document.createElement('span');
    el.className = 'rotulo';
    el.textContent = c.rotulo;
    caixa.appendChild(el);
    const linha = document.createElementNS(NS, 'path');
    const ponto = document.createElementNS(NS, 'circle');
    ponto.setAttribute('r', '2.6');
    svg.append(linha, ponto);
    return { c, el, linha, ponto, lado: c.ancora[0] >= 0 ? 1 : -1, largura: 0, i };
  });
  let visivel = false;

  return {
    atualizar(t, camera, largura, altura) {
      const agora = t > 4.2 && t < 5.05;
      if (!agora) { if (visivel) { caixa.hidden = true; visivel = false; } return; }
      if (!visivel) { caixa.hidden = false; visivel = true; itens.forEach((it) => { it.largura = it.el.offsetWidth; }); }
      const estreito = largura < 700;
      for (const it of itens) {
        it.c.marcador.getWorldPosition(v).project(camera);
        const x = (v.x * 0.5 + 0.5) * largura, y = (-v.y * 0.5 + 0.5) * altura;
        const dx = (estreito ? 38 : 90) * it.lado, dy = -24 - (it.i % 2) * 10;
        const fx = x + dx, fy = y + dy;
        const lx = it.lado > 0 ? Math.min(fx + 8, largura - it.largura - 12) : Math.max(12, fx - 8 - it.largura);
        it.el.style.transform = `translate3d(${lx.toFixed(1)}px, ${(fy - 6).toFixed(1)}px, 0)`;
        it.el.classList.toggle('destaque', estadoInterface.peca === it.c.nome);
        it.linha.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}L${(x + dx * 0.4).toFixed(1)} ${fy.toFixed(1)}H${fx.toFixed(1)}`);
        it.ponto.setAttribute('cx', x.toFixed(1)); it.ponto.setAttribute('cy', y.toFixed(1));
      }
    },
  };
}
