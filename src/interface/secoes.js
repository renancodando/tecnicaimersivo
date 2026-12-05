/*! RNCWEB · serviços, acessórios, depoimentos, perguntas e preferência de efeitos */
import { servicos } from '../dados/servicos.js';
import { acessorios, AVISO_AVALIACOES } from '../dados/conteudo.js';
import { barramento, estadoInterface } from '../nucleo/eventos.js';
import { escapar } from './modelos-html.js';

const seta = '<svg viewBox="0 0 22 10" aria-hidden="true"><path d="M0 5h20M15 .8 20.6 5 15 9.2"/></svg>';

export function iniciarServicos() {
  const lista = document.querySelector('.servicos-lista');
  const detalhe = document.getElementById('servico-detalhe');
  const escolher = (id) => {
    const s = servicos.find((x) => x.id === id);
    lista.querySelectorAll('[data-servico]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.servico === id)));
    estadoInterface.peca = s ? s.peca : '';
    detalhe.innerHTML = s ? `<h3>${escapar(s.nome)}</h3><p>${escapar(s.texto)}</p><a class="botao botao-pequeno" href="#contato" data-servico-orcamento="${s.id}">Solicitar orçamento ${seta}</a>` : '';
  };
  lista.addEventListener('click', (e) => {
    const b = e.target.closest('[data-servico]');
    if (b) escolher(b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.servico);
  });
  detalhe.addEventListener('click', (e) => {
    const b = e.target.closest('[data-servico-orcamento]');
    if (b) barramento.emitir('preencher-orcamento', { servico: servicos.find((x) => x.id === b.dataset.servicoOrcamento).nome });
  });
}

export function iniciarAcessorios() {
  const sel = document.getElementById('compat-marca');
  const itens = [...document.querySelectorAll('[data-acessorio]')];
  sel.addEventListener('change', () => {
    itens.forEach((li) => { li.hidden = Boolean(sel.value) && !li.dataset.compat.split(',').includes(sel.value); });
  });
  document.getElementById('lista-acessorios').addEventListener('click', (e) => {
    const b = e.target.closest('[data-consultar-acessorio]');
    if (!b) return;
    const a = acessorios.find((x) => x.id === b.dataset.consultarAcessorio);
    barramento.emitir('preencher-orcamento', { servico: 'Acessórios', marca: sel.value || '', descricao: `Consulta de ${a.nome.toLowerCase()}${sel.value ? ` compatíveis com ${sel.value}` : ''}.` });
  });
}

export function iniciarDepoimentos() {
  const itens = [...document.querySelectorAll('[data-depoimento]')];
  const pos = document.getElementById('depoimento-posicao');
  document.getElementById('aviso-avaliacoes').textContent = AVISO_AVALIACOES;
  let atual = 0;
  const mostrar = (i) => {
    atual = (i + itens.length) % itens.length;
    itens.forEach((el, k) => { el.hidden = k !== atual; });
    pos.textContent = `${String(atual + 1).padStart(2, '0')} / ${String(itens.length).padStart(2, '0')}`;
    barramento.emitir('depoimento', atual);
  };
  document.getElementById('depoimento-anterior').addEventListener('click', () => mostrar(atual - 1));
  document.getElementById('depoimento-proximo').addEventListener('click', () => mostrar(atual + 1));
  document.getElementById('depoimentos').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') mostrar(atual + 1);
    if (e.key === 'ArrowLeft') mostrar(atual - 1);
  });
  mostrar(0);
}

export function iniciarPerguntas() {
  document.getElementById('perguntas').addEventListener('click', (e) => {
    const b = e.target.closest('.pergunta-botao');
    if (b) b.setAttribute('aria-expanded', String(b.getAttribute('aria-expanded') !== 'true'));
  });
}

export function iniciarPreferenciaEfeitos(aoMudar) {
  const b = document.getElementById('alternar-efeitos');
  const salvo = localStorage.getItem('rncweb-efeitos') === 'reduzidos';
  const sistema = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const aplicar = (reduzido) => {
    estadoInterface.reduzido = reduzido;
    b.setAttribute('aria-pressed', String(reduzido));
    b.textContent = reduzido ? 'Restaurar efeitos' : 'Reduzir efeitos';
    document.documentElement.classList.toggle('efeitos-reduzidos', reduzido);
    aoMudar?.(reduzido);
  };
  b.addEventListener('click', () => {
    const novo = !estadoInterface.reduzido;
    try { localStorage.setItem('rncweb-efeitos', novo ? 'reduzidos' : 'completos'); } catch { /* modo privado */ }
    aplicar(novo);
  });
  aplicar(salvo || sistema);
  return estadoInterface.reduzido;
}
