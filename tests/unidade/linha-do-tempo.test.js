// RNCWEB · testes da linha do tempo, intro e estados da cena
import test from 'node:test';
import assert from 'node:assert/strict';
import { tempoPorRolagem, rolagemPorTempo, janela, T_FINAL } from '../../src/linha-do-tempo/capitulos.js';
import { tempoDaIntro, ROTEIRO_INTRO, DURACAO_INTRO } from '../../src/linha-do-tempo/introducao.js';
import { estadoDaCena } from '../../src/linha-do-tempo/estados.js';
import { tauDaExplosao } from '../../src/fluido/materia.js';

const ancoras = [{ y: 0, t: 0 }, { y: 900, t: 1 }, { y: 1800, t: 2 }, { y: 2700, t: 3 }, { y: 4000, t: 4 }];

test('rolagem e tempo são inversos entre as âncoras', () => {
  for (const t of [0, 0.4, 1, 1.7, 2.5, 3.2, 3.99]) {
    const y = rolagemPorTempo(t, ancoras);
    assert.ok(Math.abs(tempoPorRolagem(y, ancoras, 5000) - t) < 1e-9, `t=${t}`);
  }
});

test('tempo é monotônico com a rolagem e limitado ao último capítulo + 1', () => {
  let anterior = -1;
  for (let y = -100; y <= 5200; y += 37) {
    const t = tempoPorRolagem(y, ancoras, 5000);
    assert.ok(t >= anterior);
    anterior = t;
  }
  assert.equal(tempoPorRolagem(99999, ancoras, 5000), 5);
  assert.equal(T_FINAL, 15);
});

test('intro de 7 s cobre exatamente t 0 → 3 e respeita o roteiro', () => {
  assert.equal(DURACAO_INTRO, 7);
  assert.equal(tempoDaIntro(0), 0);
  assert.equal(tempoDaIntro(7), 3);
  assert.equal(tempoDaIntro(99), 3);
  for (const [s, t] of ROTEIRO_INTRO) assert.ok(Math.abs(tempoDaIntro(s) - t) < 1e-9);
  let anterior = -1;
  for (let s = 0; s <= 7; s += 0.05) { const t = tempoDaIntro(s); assert.ok(t >= anterior); anterior = t; }
});

test('régua da explosão coincide com os segundos reais da intro', () => {
  assert.equal(tauDaExplosao(1), 0);
  assert.ok(Math.abs(tauDaExplosao(1.3) - 0.5) < 1e-9);
  assert.ok(Math.abs(tauDaExplosao(2) - 1.8) < 1e-9);
});

test('estado da cena é determinístico e reversível', () => {
  for (const t of [0.5, 1.2, 2.3, 2.8, 4.6, 5.6, 7.7, 9.6, 10.6, 12, 14.6]) {
    assert.deepEqual(estadoDaCena(t), estadoDaCena(t));
  }
  const ida = estadoDaCena(4.6).explode;
  estadoDaCena(9);
  assert.equal(estadoDaCena(4.6).explode, ida);
});

test('aparelho sólido no hero, explodido no reparo e montado de novo na reconstrução', () => {
  assert.equal(estadoDaCena(3.2).solidez, 1);
  assert.equal(estadoDaCena(3.2).explode, 0);
  assert.equal(estadoDaCena(4.6).explode, 1);
  assert.equal(estadoDaCena(7).explode, 0);
  assert.equal(estadoDaCena(0.5).solidez, 0);
  assert.equal(estadoDaCena(14.95).logo, 1);
});

test('janela de visibilidade sobe, sustenta e desce', () => {
  assert.equal(janela(0, 1, 2, 3, 4), 0);
  assert.equal(janela(2.5, 1, 2, 3, 4), 1);
  assert.equal(janela(5, 1, 2, 3, 4), 0);
});
