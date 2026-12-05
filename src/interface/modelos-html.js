/*! RNCWEB · HTML gerado a partir dos dados: o build pré-renderiza, o navegador reaproveita nos filtros */
import { servicos, especialidades, etapas } from '../dados/servicos.js';
import { produtos, marcas, capacidades, formatarPreco } from '../dados/produtos.js';
import { acessorios, avaliacoes, perguntas } from '../dados/conteudo.js';
import { negocio } from '../dados/negocio.js';
import { linkWhatsApp, mensagemProduto, mensagemAcessorio } from '../utilitarios/whatsapp.js';

export const escapar = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const seta = '<svg viewBox="0 0 22 10" aria-hidden="true"><path d="M0 5h20M15 .8 20.6 5 15 9.2"/></svg>';

// silhueta procedural de cada família de aparelho — nada de foto, só geometria
export function miniaturaSvg(forma, cor = '#1d1c1b') {
  const lentes = {
    prisma: '<rect x="9" y="9" width="27" height="27" rx="7" fill="url(#v)" opacity=".9"/><circle cx="17" cy="17" r="5.2"/><circle cx="17" cy="28.5" r="5.2"/><circle cx="28" cy="22.7" r="5.2"/>',
    coluna: '<circle cx="15" cy="15" r="5"/><circle cx="15" cy="27" r="5"/><circle cx="15" cy="39" r="5"/>',
    placa: '<rect x="9" y="9" width="30" height="24" rx="6" fill="url(#v)" opacity=".9"/><circle cx="18" cy="21" r="6.4"/><circle cx="31" cy="21" r="4.6"/>',
    disco: '<circle cx="30" cy="22" r="14" fill="url(#v)" opacity=".9"/><circle cx="24" cy="17" r="4.6"/><circle cx="36" cy="17" r="4.6"/><circle cx="30" cy="28" r="4.6"/>',
  }[forma] || '';
  const raio = { prisma: 13, coluna: 10, placa: 12, disco: 11 }[forma] ?? 12;
  return `<svg class="miniatura" viewBox="0 0 70 140" role="img" aria-hidden="true"><defs>` +
    `<linearGradient id="c" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#b44717" stop-opacity=".22"/></linearGradient>` +
    `<linearGradient id="v" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient></defs>` +
    `<rect x="2" y="2" width="66" height="136" rx="${raio}" fill="#a6a09a"/><rect x="4" y="4" width="62" height="132" rx="${raio - 2}" fill="${escapar(cor)}"/>` +
    `<g fill="#0b0a09" stroke="#8d8781" stroke-width="1.2">${lentes}</g><rect x="4" y="4" width="62" height="132" rx="${raio - 2}" fill="url(#c)"/></svg>`;
}

export const servicosHtml = () =>
  servicos.map((s, i) => `<li><button type="button" class="servico" data-servico="${s.id}" data-peca="${s.peca}" aria-pressed="false"><span class="servico-num">${String(i + 1).padStart(2, '0')}</span>${escapar(s.nome)}</button></li>`).join('');

export const especialidadesHtml = () => especialidades.map((e) => `<li>${escapar(e)}</li>`).join('');

export const etapasHtml = () =>
  etapas.map(([nome, texto], i) => `<li class="etapa" data-etapa="${i}"><span class="etapa-num">${String(i + 1).padStart(2, '0')}</span><b>${escapar(nome)}</b><span>${escapar(texto)}</span></li>`).join('');

// link do WhatsApp sempre válido já no HTML pré-renderizado; a interface só troca o texto conforme a escolha
export const linkProduto = (x, i = 0, cor = x.cores[0][0]) =>
  linkWhatsApp(negocio.whatsapp, mensagemProduto(x, { armazenamento: x.armazenamento[i], cor, preco: x.preco[i], parcelas: negocio.parcelamento.vezes }));
export const linkAcessorio = (a, quantidade = 1, compativel = '') =>
  linkWhatsApp(negocio.whatsapp, mensagemAcessorio(a, { quantidade, compativel }));

const atributosWhats = 'target="_blank" rel="noopener"';

export function produtoHtml(x) {
  const cor = x.cores[0];
  const cores = x.cores.map(([nome, hex], i) =>
    `<button type="button" class="cor" style="--cor:${escapar(hex)}" data-cor="${i}" aria-pressed="${i === 0}" aria-label="Cor ${escapar(nome)}"></button>`).join('');
  const capacidadesBotoes = x.armazenamento.map((g, i) =>
    `<button type="button" class="capacidade" data-capacidade="${i}" aria-pressed="${i === 0}">${g} GB</button>`).join('');
  return `<li class="produto" data-id="${x.id}">` +
    `<div class="produto-figura" data-forma="${x.forma}">${miniaturaSvg(x.forma, cor[1])}</div>` +
    `<div class="produto-corpo"><p class="rotulo-pequeno">${escapar(x.marca)} · ${escapar(x.condicao)}${x.disponivel ? '' : ' · <span class="indisponivel">sob consulta</span>'}</p>` +
    `<h3 class="produto-nome">${escapar(x.nome)}</h3>` +
    `<p class="produto-cor"><span class="cores" role="group" aria-label="Cores">${cores}</span><span class="cor-nome">${escapar(cor[0])}</span></p>` +
    `<p class="capacidades" role="group" aria-label="Armazenamento">${capacidadesBotoes}</p>` +
    `<p class="produto-preco"><span class="preco-valor">${formatarPreco(x.preco[0])}</span><span class="demo">demonstrativo</span></p>` +
    `<p class="produto-specs">${escapar(x.specs.tela)} · ${escapar(x.specs.chip)}</p>` +
    `<div class="produto-acoes"><button type="button" class="botao-texto" data-detalhes="${x.id}">Detalhes</button>` +
    `<label class="campo-marcar"><input type="checkbox" data-comparar="${x.id}"><span>Comparar</span></label>` +
    `<a class="botao botao-pequeno" href="${escapar(linkProduto(x))}" ${atributosWhats} data-whats-produto="${x.id}">Pedir no WhatsApp ${seta}</a></div></div></li>`;
}

export const produtosHtml = (lista = produtos) => lista.map(produtoHtml).join('');

export const acessorioHtml = (a) =>
  `<li class="acessorio" data-acessorio="${a.id}" data-compat="${a.compat.join(',')}"><p class="rotulo-pequeno">${escapar(a.categoria)}</p>` +
  `<h3>${escapar(a.nome)}</h3><p>${escapar(a.texto)}</p><p class="acessorio-rodape"><span>a partir de ${formatarPreco(a.preco)} <span class="demo">demonstrativo</span></span>` +
  `<label class="quantidade"><span>Qtd.</span><input type="number" inputmode="numeric" min="1" max="20" value="1" data-quantidade="${a.id}"></label>` +
  `<a class="botao-texto" href="${escapar(linkAcessorio(a))}" ${atributosWhats} data-whats-acessorio="${a.id}">Pedir</a></p></li>`;

export const acessoriosHtml = () => acessorios.map(acessorioHtml).join('');

export const avaliacoesHtml = () =>
  avaliacoes.map((a, i) =>
    `<figure class="depoimento" data-depoimento="${i}" ${i ? 'hidden' : ''} aria-roledescription="slide" aria-label="${i + 1} de ${avaliacoes.length}">` +
    `<p class="estrelas" aria-label="Nota ${a.nota} de 5">${'★'.repeat(a.nota)}<span>${'★'.repeat(5 - a.nota)}</span></p>` +
    `<blockquote><p>“${escapar(a.texto)}”</p></blockquote><figcaption><b>${escapar(a.nome)}</b><span>${escapar(a.servico)}</span></figcaption></figure>`).join('');

export const perguntasHtml = () =>
  perguntas.map(([p, r], i) =>
    `<div class="pergunta"><h3><button type="button" class="pergunta-botao" aria-expanded="false" aria-controls="resposta-${i}" id="pergunta-${i}">${escapar(p)}<i aria-hidden="true"></i></button></h3>` +
    `<div class="resposta" id="resposta-${i}" role="region" aria-labelledby="pergunta-${i}"><div><p>${escapar(r)}</p></div></div></div>`).join('');

export const opcoes = (lista, rotulo = (v) => v) => lista.map((v) => `<option value="${escapar(v)}">${escapar(rotulo(v))}</option>`).join('');

export function blocosPreRenderizados() {
  return {
    servicos: servicosHtml(),
    especialidades: especialidadesHtml(),
    etapas: etapasHtml(),
    produtos: produtosHtml(),
    acessorios: acessoriosHtml(),
    avaliacoes: avaliacoesHtml(),
    perguntas: perguntasHtml(),
    'opcoes-marcas': opcoes(marcas),
    'opcoes-capacidades': opcoes(capacidades, (g) => `${g} GB`),
    'opcoes-servicos': opcoes(servicos.map((s) => s.nome)),
  };
}
