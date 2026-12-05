// RNCWEB · testes do reprodutor do filme: régua tempo ↔ quadro, fila grosso → fino, mola e nível por aparelho
import test from 'node:test';
import assert from 'node:assert/strict';
import { quadroPorTempo, tempoPorQuadro, indiceAntes, nivelGrosso, mola } from '../../src/filme/mapa.js';
import { escolherPerfil } from '../../src/filme/perfil.js';

const MAPA = [[0, 1], [0.72, 12], [1, 30], [2, 64], [3, 112], [4, 144], [15, 330]];

test('régua do filme: quadro e tempo são inversos, monotônicos e presos às pontas', () => {
  for (const t of [0, 0.3, 0.72, 1.5, 2.99, 3.6, 9.1, 15]) assert.ok(Math.abs(tempoPorQuadro(quadroPorTempo(t, MAPA), MAPA) - t) < 1e-9, `t=${t}`);
  assert.equal(quadroPorTempo(-3, MAPA), 1);
  assert.equal(quadroPorTempo(99, MAPA), 330);
  let anterior = 0;
  for (let t = 0; t <= 15; t += 0.01) { const q = quadroPorTempo(t, MAPA); assert.ok(q >= anterior); anterior = q; }
});

test('busca do quadro renderizado anterior e ordem grosso → fino', () => {
  const lista = [1, 2, 3, 113, 115, 117];
  assert.equal(indiceAntes(lista, 0), 0);
  assert.equal(indiceAntes(lista, 2.6), 1);
  assert.equal(indiceAntes(lista, 114), 3);
  assert.equal(indiceAntes(lista, 999), 5);
  assert.equal(nivelGrosso(0), 5);
  assert.equal(nivelGrosso(8), 3);
  assert.equal(nivelGrosso(12), 2);
  assert.equal(nivelGrosso(7), 0);
});

test('mola criticamente amortecida chega sem passar do alvo', () => {
  let x = 0, v = 0, maximo = 0;
  for (let k = 0; k < 120; k++) { [x, v] = mola(x, v, 100, 9, 1 / 60); maximo = Math.max(maximo, x); }
  assert.ok(Math.abs(x - 100) < 0.05);
  assert.ok(maximo <= 100 + 1e-9);
  const [salto] = mola(0, 0, 100, 9, 0.1);
  assert.ok(salto > 0 && salto < 100);
});


const manifesto = { orientacoes: { paisagem: { largura: 1440, altura: 810, niveis: [640, 960, 1440] }, retrato: { largura: 810, altura: 1440, niveis: [360, 540, 810] } } };
const aparelho = (largura, altura, dpr, extra = {}) => escolherPerfil({ largura, altura, dpr, memoria: 0, economia: false, lenta: false, toque: false, ...extra }, manifesto);

test('cada tela recebe a orientação e o menor nível que a cobre', () => {
  assert.deepEqual([aparelho(1366, 768, 1).orientacao, aparelho(1366, 768, 1).nivel], ['paisagem', 1440]);
  assert.equal(aparelho(1024, 600, 1).nivel, 1440);
  assert.equal(aparelho(800, 450, 1).nivel, 960);
  assert.equal(aparelho(3840, 2160, 1).nivel, 1440);
  const iphone = aparelho(430, 932, 3, { toque: true, memoria: 0 });
  assert.deepEqual([iphone.orientacao, iphone.nivel, iphone.tudo], ['retrato', 810, false]);
  const j7 = aparelho(360, 640, 3, { toque: true, memoria: 2 });
  assert.equal(j7.nivel, 540);
  assert.equal(aparelho(360, 640, 3, { toque: true, economia: true }).nivel, 360);
  assert.equal(aparelho(360, 640, 3, { toque: true, economia: true }).densidade, 'leve');
  assert.ok(aparelho(1920, 1080, 1, { memoria: 8 }).vivos >= 24);
});
