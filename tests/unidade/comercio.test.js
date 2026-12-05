// RNCWEB · testes do catálogo demonstrativo, do orçamento e do WhatsApp
import test from 'node:test';
import assert from 'node:assert/strict';
import { produtos, filtrarProdutos, formatarPreco, precoMinimo } from '../../src/dados/produtos.js';
import { limparTexto, numeroValido, linkWhatsApp, montarMensagem, mensagemProduto, mensagemAcessorio } from '../../src/utilitarios/whatsapp.js';
import { negocio } from '../../src/dados/negocio.js';
import { validarOrcamento, mensagemOrcamento } from '../../src/interface/orcamento.js';
import { escapar } from '../../src/interface/modelos-html.js';
import { criarGotas, calcularImpactos } from '../../src/fluido/simulacao.js';

test('filtros combinam marca, condição, armazenamento, preço e disponibilidade', () => {
  const todos = filtrarProdutos(produtos, {});
  assert.equal(todos.length, produtos.length);
  const marca = produtos[0].marca;
  assert.ok(filtrarProdutos(produtos, { marca }).every((p) => p.marca === marca));
  const teto = 3000;
  assert.ok(filtrarProdutos(produtos, { precoMax: teto }).every((p) => precoMinimo(p) <= teto));
  assert.ok(filtrarProdutos(produtos, { disponivel: true }).every((p) => p.disponivel));
  assert.equal(filtrarProdutos(produtos, { busca: 'zzzz-inexistente' }).length, 0);
});

test('ordenação por preço é estável nos dois sentidos', () => {
  const asc = filtrarProdutos(produtos, { ordem: 'preco-asc' }).map(precoMinimo);
  const desc = filtrarProdutos(produtos, { ordem: 'preco-desc' }).map(precoMinimo);
  assert.deepEqual(asc, [...asc].sort((a, b) => a - b));
  assert.deepEqual(desc, [...desc].sort((a, b) => b - a));
});

test('preço formatado em reais', () => {
  assert.match(formatarPreco(2199), /R\$\s?2\.199/);
});

test('texto do usuário é limpo antes de virar mensagem', () => {
  assert.equal(limparTexto('  oi<script>\u0007 '), 'oiscript');
  assert.equal(limparTexto('a'.repeat(900)).length, 600);
  assert.equal(escapar('<b>"x"&\'y\''), '&lt;b&gt;&quot;x&quot;&amp;&#39;y&#39;');
});

test('WhatsApp só gera link com número completo', () => {
  assert.ok(numeroValido('551199999999'));
  assert.ok(!numeroValido('123'));
  assert.equal(linkWhatsApp('', 'oi'), '');
  const link = linkWhatsApp('5511999999999', 'Olá & tchau');
  assert.ok(link.startsWith('https://wa.me/5511999999999?text='));
  assert.ok(link.includes(encodeURIComponent('Olá & tchau')));
});

test('orçamento exige campos obrigatórios e monta a mensagem estruturada', () => {
  const erros = validarOrcamento({});
  for (const campo of ['nome', 'marca', 'modelo', 'servico', 'problema']) assert.ok(erros[campo], campo);
  const ok = { nome: 'Ana', marca: 'Samsung', modelo: 'S23', servico: 'Troca de tela', problema: 'Tela quebrada ou sem imagem', descricao: '' };
  assert.deepEqual(validarOrcamento(ok), {});
  const msg = mensagemOrcamento(ok);
  assert.match(msg, /Samsung S23/);
  assert.match(msg, /RNCWEB/);
  assert.equal(montarMensagem('T', [['Campo', '']]).includes('Campo'), false);
});

test('explosão balística é a mesma a cada execução', () => {
  const a = calcularImpactos(criarGotas(12), [0, 0.12, 0], 0);
  const b = calcularImpactos(criarGotas(12), [0, 0.12, 0], 0);
  assert.deepEqual(a, b);
  assert.ok(a.every((g) => g.impacto > 0 && g.impacto < 4));
});

test('número oficial e mensagens contextualizadas', () => {
  assert.equal(numeroValido(negocio.whatsapp), '5528992745086');
  const m = mensagemProduto({ marca: 'Apple', nome: 'iPhone 15', condicao: 'Novo' }, { armazenamento: 256, cor: 'Azul', preco: 4999, parcelas: 10 });
  for (const parte of ['Apple iPhone 15', '256 GB', 'Azul', 'Novo', '4.999', '10×']) assert.ok(m.includes(parte), parte);
  const a = mensagemAcessorio({ nome: 'Capinhas', categoria: 'Proteção', preco: 69 }, { quantidade: 2, compativel: 'Samsung' });
  assert.ok(a.includes('*Quantidade:* 2') && a.includes('Samsung'));
});
