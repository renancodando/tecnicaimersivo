/*! RNCWEB · catálogo funcional: busca, filtros, cores, detalhes e comparação de até três */
import { produtos, filtrarProdutos, formatarPreco, AVISO_DEMONSTRATIVO } from '../dados/produtos.js';
import { negocio } from '../dados/negocio.js';
import { produtosHtml, miniaturaSvg, escapar } from './modelos-html.js';
import { abrirDialogo } from './dialogo.js';
import { barramento } from '../nucleo/eventos.js';

const MAX_COMPARAR = 3;

export function iniciarCatalogo() {
  const form = document.getElementById('filtros');
  const lista = document.getElementById('produtos');
  const vazio = document.getElementById('vazio');
  const contagem = document.getElementById('contagem');
  const comparador = document.getElementById('comparador');
  const resumo = document.getElementById('comparador-resumo');
  const selecionados = new Set();
  document.getElementById('aviso-catalogo').textContent = AVISO_DEMONSTRATIVO;
  document.getElementById('nota-parcelamento').textContent = `* Até ${negocio.parcelamento.vezes}× no cartão. ${negocio.parcelamento.observacao}`;

  const porId = (id) => produtos.find((p) => p.id === id);

  const aplicar = () => {
    const filtros = Object.fromEntries(new FormData(form));
    const r = filtrarProdutos(produtos, filtros);
    lista.innerHTML = produtosHtml(r);
    lista.querySelectorAll('[data-comparar]').forEach((c) => { c.checked = selecionados.has(c.dataset.comparar); });
    vazio.hidden = r.length > 0;
    contagem.textContent = r.length === 1 ? '1 aparelho encontrado' : `${r.length} aparelhos encontrados`;
  };

  let espera;
  form.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(aplicar, 120); });
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('reset', () => setTimeout(aplicar));
  document.querySelector('[data-limpar-filtros]').addEventListener('click', () => form.reset());

  const atualizarComparador = () => {
    comparador.hidden = selecionados.size === 0;
    resumo.textContent = `${selecionados.size} de ${MAX_COMPARAR} selecionados`;
  };

  lista.addEventListener('change', (e) => {
    const c = e.target.closest('[data-comparar]');
    if (!c) return;
    if (c.checked && selecionados.size >= MAX_COMPARAR) {
      c.checked = false;
      resumo.textContent = `Limite de ${MAX_COMPARAR} aparelhos para comparar`;
      return;
    }
    c.checked ? selecionados.add(c.dataset.comparar) : selecionados.delete(c.dataset.comparar);
    atualizarComparador();
  });

  lista.addEventListener('click', (e) => {
    const cor = e.target.closest('[data-cor]');
    if (cor) {
      const item = cor.closest('.produto');
      const p = porId(item.dataset.id);
      const [nome, hex] = p.cores[Number(cor.dataset.cor)];
      item.querySelectorAll('[data-cor]').forEach((b) => b.setAttribute('aria-pressed', String(b === cor)));
      item.querySelector('.cor-nome').textContent = nome;
      item.querySelector('.produto-figura').innerHTML = miniaturaSvg(p.forma, hex);
      return;
    }
    const det = e.target.closest('[data-detalhes]');
    if (det) abrirDialogo(detalhesHtml(porId(det.dataset.detalhes)));
    const consultar = e.target.closest('[data-consultar]');
    if (consultar) {
      const p = porId(consultar.dataset.consultar);
      const cor = consultar.closest('.produto').querySelector('.cor-nome')?.textContent;
      barramento.emitir('preencher-orcamento', { servico: 'Compra de aparelho', marca: p.marca, modelo: p.nome, descricao: `Interesse no ${p.nome} (${p.condicao}${cor ? `, ${cor}` : ''}).` });
    }
  });

  document.getElementById('dialogo').addEventListener('click', (e) => {
    const c = e.target.closest('[data-consultar-dialogo]');
    if (!c) return;
    const p = porId(c.dataset.consultarDialogo);
    barramento.emitir('preencher-orcamento', { servico: 'Compra de aparelho', marca: p.marca, modelo: p.nome, descricao: `Interesse no ${p.nome} (${p.condicao}).` });
  });

  document.getElementById('comparador-abrir').addEventListener('click', () => {
    const itens = [...selecionados].map(porId);
    if (itens.length) abrirDialogo(comparacaoHtml(itens));
  });
  document.getElementById('comparador-limpar').addEventListener('click', () => {
    selecionados.clear();
    lista.querySelectorAll('[data-comparar]').forEach((c) => { c.checked = false; });
    atualizarComparador();
  });

  aplicar();
}

const linhasSpecs = (p) => [
  ['Condição', p.condicao], ['Armazenamento', p.armazenamento.map((g) => `${g} GB`).join(' · ')],
  ['Preço', p.preco.map(formatarPreco).join(' · ') + ' (demonstrativo)'], ['Tela', p.specs.tela], ['Chip', p.specs.chip],
  ['Câmeras', p.specs.camera], ['Bateria', p.specs.bateria], ['Cores', p.cores.map((c) => c[0]).join(', ')],
  ['Disponibilidade', p.disponivel ? 'Disponível (demonstrativo)' : 'Sob consulta'],
];

function detalhesHtml(p) {
  return `<p class="rotulo-pequeno">${escapar(p.marca)}</p><h3 id="dialogo-titulo">${escapar(p.nome)}</h3>` +
    `<div style="display:grid;grid-template-columns:120px 1fr;gap:24px;align-items:start;margin-top:12px"><div>${miniaturaSvg(p.forma, p.cores[0][1])}</div>` +
    `<table class="tabela"><tbody>${linhasSpecs(p).map(([k, v]) => `<tr><th scope="row">${k}</th><td>${escapar(v)}</td></tr>`).join('')}</tbody></table></div>` +
    `<p class="nota">${escapar(AVISO_DEMONSTRATIVO)} Parcelamento em até ${negocio.parcelamento.vezes}× demonstrativo.</p>` +
    `<a class="botao botao-pequeno" href="#contato" data-consultar-dialogo="${p.id}" data-fechar>Consultar pelo WhatsApp</a>`;
}

function comparacaoHtml(itens) {
  const chaves = linhasSpecs(itens[0]).map(([k]) => k);
  const valores = itens.map(linhasSpecs);
  return `<h3 id="dialogo-titulo">Comparação</h3><div style="overflow-x:auto"><table class="tabela"><thead><tr><th></th>${itens.map((p) => `<th scope="col">${escapar(p.nome)}</th>`).join('')}</tr></thead>` +
    `<tbody>${chaves.map((k, i) => `<tr><th scope="row">${k}</th>${valores.map((v) => `<td>${escapar(v[i][1])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` +
    `<p class="nota">${escapar(AVISO_DEMONSTRATIVO)}</p>`;
}
