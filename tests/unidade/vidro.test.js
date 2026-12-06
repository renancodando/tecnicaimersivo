// RNCWEB · causalidade dos respingos: gota no vidro só depois de uma trajetória real cruzá-lo; volume conservado; vidro limpo no fim
import test from 'node:test';
import assert from 'node:assert/strict';
import { planejarLente, distanciaAoVidro, GOTAS_LENTE, PRIMEIRO_TOQUE, ORIGEM_LOCAL } from '../../src/fluido/lente.js';
import { posicaoGota } from '../../src/fluido/simulacao.js';
import { simularVidro, amostrarVidro, FIM, CAMPOS, AMOSTRA } from '../../src/fluido/vidro.js';

const Y_PISO = -1.8;
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function camera(aspecto, fov = 30, z = 10.5) {
  const pos = [0, 0.35, z];
  const frente = norm([0, 0.2 - 0.35, -z]);
  const direita = norm(cruz(frente, [0, 1, 0]));
  return { pos, frente, direita, cima: cruz(direita, frente), tanMeia: Math.tan((fov * Math.PI) / 360), aspecto };
}

const CENARIOS = [
  { nome: 'paisagem', cam: camera(1.6), impacto: [0.9, Y_PISO, 0], escala: 0.95 },
  { nome: 'retrato', cam: camera(0.46, 36, 12), impacto: [0.1, Y_PISO, 0], escala: 0.62 },
];

for (const { nome, cam, impacto, escala } of CENARIOS) {
  const plano = planejarLente(GOTAS_LENTE.length, cam, impacto, escala);
  const mundo = (g, tau) => posicaoGota(g, ORIGEM_LOCAL, tau, [0, 0, 0]).map((x, c) => impacto[c] + x * escala);

  test(`${nome}: cada gota cruza o vidro exatamente no ponto e no instante planejados, nunca antes`, () => {
    for (const g of plano) {
      const chegada = mundo(g, g.tau);
      chegada.forEach((x, c) => assert.ok(Math.abs(x - g.alvo[c]) < 1e-9));
      assert.ok(Math.abs(distanciaAoVidro(chegada, cam)) < 1e-9);
      for (let tau = 0; tau < g.tau - 1e-3; tau += 1 / 240) {
        const p = mundo(g, tau);
        assert.ok(distanciaAoVidro(p, cam) > 0, `gota cruzou o vidro antes da hora em τ=${tau}`);
        assert.ok(p[1] > Y_PISO, 'a trajetória mergulhou na piscina antes de chegar ao vidro');
      }
    }
  });

  const linha = simularVidro(plano.map((g) => g.toque));
  const S = new Float32Array(GOTAS_LENTE.length * 4), T = new Float32Array(GOTAS_LENTE.length * 4);

  test(`${nome}: vidro vazio antes do primeiro toque e limpo no fim da intro`, () => {
    for (let tau = 0; tau < PRIMEIRO_TOQUE - 1e-6; tau += 1 / 90) assert.equal(amostrarVidro(linha, tau, S, T), 0);
    assert.ok(amostrarVidro(linha, PRIMEIRO_TOQUE + 0.02, S, T) >= 1);
    assert.equal(amostrarVidro(linha, FIM, S, T), 0);
    const ultimo = (linha.total - 2) * linha.n * CAMPOS;
    for (let i = 0; i < linha.n; i++) assert.equal(linha.quadros[ultimo + i * CAMPOS + 7], 0, `gota ${i} ainda no vidro no fim`);
  });

  test(`${nome}: volume conservado a cada amostra (nascido = presente + drenado)`, () => {
    for (let k = 0; k < linha.total; k++) {
      const [nascido, presente, drenado] = linha.balanco.subarray(k * 3, k * 3 + 3);
      assert.ok(Math.abs(nascido - presente - drenado) <= 1e-9 * Math.max(1e-6, nascido), `amostra ${k}: ${nascido} ≠ ${presente} + ${drenado}`);
    }
    const [nascido, , drenado] = linha.balanco.subarray((linha.total - 1) * 3);
    assert.ok(Math.abs(nascido - drenado) <= 1e-9 * nascido, 'todo o volume precisa sair pela base');
  });

  test(`${nome}: cada gota nasce no ponto do toque e a película é determinística e reversível`, () => {
    plano.forEach((g, i) => {
      amostrarVidro(linha, g.tau + AMOSTRA, S, T);
      if (S[i * 4 + 2] > 0) assert.ok(Math.hypot(S[i * 4] - g.toque.x, S[i * 4 + 1] - g.toque.y) < 0.02);
    });
    const outra = simularVidro(plano.map((g) => g.toque));
    assert.deepEqual(outra.quadros, linha.quadros);
    const instantes = Array.from({ length: 13 }, (_, j) => 0.8 + 0.13 * j);
    const ida = instantes.map((tau) => { amostrarVidro(linha, tau, S, T); return [...S]; });
    const volta = [...instantes].reverse().map((tau) => { amostrarVidro(linha, tau, S, T); return [...S]; }).reverse();
    assert.deepEqual(ida, volta);
  });
}

test('pelo menos um par de gotas se funde ao escorrer (coalescência visível)', () => {
  const plano = planejarLente(GOTAS_LENTE.length, CENARIOS[0].cam, CENARIOS[0].impacto, CENARIOS[0].escala);
  const linha = simularVidro(plano.map((g) => g.toque));
  // uma gota absorvida continua desenhada só como rastro (fração 0,6) apontando para a dona
  let fundiu = false;
  for (let k = 0; k < linha.total && !fundiu; k++) {
    for (let i = 0; i < linha.n; i++) if (linha.quadros[(k * linha.n + i) * CAMPOS + 6] === Math.fround(0.6)) fundiu = true;
  }
  assert.ok(fundiu);
});
