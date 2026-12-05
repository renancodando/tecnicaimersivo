/*! RNCWEB · orçamento validado → mensagem estruturada para o WhatsApp (nada vai para servidor) */
import { negocio, estaConfigurado } from '../dados/negocio.js';
import { montarMensagem, linkWhatsApp, limparTexto } from '../utilitarios/whatsapp.js';
import { barramento } from '../nucleo/eventos.js';
import { escapar } from './modelos-html.js';

const OBRIGATORIOS = {
  nome: (v) => (v.length < 2 ? 'Informe seu nome.' : ''),
  marca: (v) => (!v ? 'Selecione a marca.' : ''),
  modelo: (v) => (v.length < 2 ? 'Informe o modelo.' : ''),
  servico: (v) => (!v ? 'Selecione o serviço.' : ''),
  problema: (v) => (!v ? 'Selecione o problema.' : ''),
};

export function validarOrcamento(dados) {
  const erros = {};
  for (const [campo, regra] of Object.entries(OBRIGATORIOS)) {
    const msg = regra(limparTexto(dados[campo] ?? '', 120));
    if (msg) erros[campo] = msg;
  }
  return erros;
}

export function mensagemOrcamento(d) {
  return montarMensagem('Solicitação de orçamento — RNCWEB', [
    ['Nome', d.nome], ['Aparelho', `${d.marca} ${d.modelo}`], ['Serviço', d.servico], ['Problema', d.problema], ['Descrição', d.descricao],
  ]);
}

export function iniciarOrcamento() {
  const form = document.getElementById('orcamento');
  const saida = document.getElementById('orcamento-saida');
  preencherContato();

  const marcarErros = (erros) => {
    for (const campo of Object.keys(OBRIGATORIOS)) {
      const el = form.elements[campo];
      const msg = erros[campo] || '';
      el.setAttribute('aria-invalid', String(Boolean(msg)));
      document.getElementById(`erro-${campo}`).textContent = msg;
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const dados = Object.fromEntries(new FormData(form));
    const erros = validarOrcamento(dados);
    marcarErros(erros);
    const primeiro = Object.keys(erros)[0];
    if (primeiro) { form.elements[primeiro].focus(); return; }
    const mensagem = mensagemOrcamento(dados);
    const link = linkWhatsApp(negocio.whatsapp, mensagem);
    // o envio acontece no gesto do usuário, então o navegador não bloqueia a nova aba
    if (link) window.open(link, '_blank', 'noopener');
    saida.innerHTML = link
      ? `<p>Mensagem pronta para o WhatsApp ${escapar(negocio.whatsappExibicao)}. Se ele não abriu, <a href="${escapar(link)}" target="_blank" rel="noopener">toque aqui para enviar</a>.</p>`
      : `<p><b>Número de WhatsApp ainda não configurado</b> (estado demonstrativo). A mensagem foi gerada abaixo e pode ser copiada:</p><pre>${escapar(mensagem)}</pre><button type="button" class="botao-texto" data-copiar>Copiar mensagem</button>`;
    saida.querySelector('[data-copiar]')?.addEventListener('click', async (ev) => {
      try { await navigator.clipboard.writeText(mensagem); ev.target.textContent = 'Copiada'; } catch { ev.target.textContent = 'Selecione e copie o texto acima'; }
    });
    if (link) window.open(link, '_blank', 'noopener');
  });

  form.addEventListener('input', (e) => {
    if (e.target.getAttribute('aria-invalid') === 'true') {
      const msg = OBRIGATORIOS[e.target.name]?.(limparTexto(e.target.value, 120)) || '';
      if (!msg) { e.target.setAttribute('aria-invalid', 'false'); document.getElementById(`erro-${e.target.name}`).textContent = ''; }
    }
  });

  // botões de contexto (serviço, produto, acessório) preenchem o formulário antes de rolar até ele
  barramento.ouvir('preencher-orcamento', (d) => {
    for (const [campo, valor] of Object.entries(d)) {
      const el = form.elements[campo];
      if (!el || !valor) continue;
      if (el.tagName === 'SELECT' && ![...el.options].some((o) => o.value === valor || o.text === valor)) el.add(new Option(valor, valor));
      el.value = valor;
    }
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-orcamento]');
    if (b?.dataset.orcamento) barramento.emitir('preencher-orcamento', { servico: b.dataset.orcamento === 'Reparo' ? '' : b.dataset.orcamento });
  });
}

function preencherContato() {
  const dl = document.getElementById('dados-contato');
  const pendente = (t) => `<span class="pendente">${t}</span>`;
  const linhas = [
    ['WhatsApp', estaConfigurado('whatsapp') ? `<a href="https://wa.me/${escapar(negocio.whatsapp)}" target="_blank" rel="noopener">${escapar(negocio.whatsappExibicao)}</a>` : pendente('A configurar — demonstrativo')],
    ['Endereço', estaConfigurado('endereco') ? escapar(`${negocio.endereco}${negocio.cidade ? ` · ${negocio.cidade}` : ''}`) : pendente('Localização configurável')],
    ['Horários', estaConfigurado('horarios') ? negocio.horarios.map(escapar).join('<br>') : pendente('Horários configuráveis')],
    ['Redes', estaConfigurado('redes') ? negocio.redes.map((r) => `<a href="${escapar(r.url)}" rel="noopener" target="_blank">${escapar(r.nome)}</a>`).join(' · ') : pendente('Redes sociais configuráveis')],
    ['Pagamento', escapar(negocio.formasPagamento.join(' · '))],
  ];
  dl.innerHTML = linhas.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  document.getElementById('rodape-pagamento').textContent = negocio.formasPagamento.join(' · ');
  document.getElementById('rodape-garantia').textContent = negocio.garantia;
  document.getElementById('texto-garantia').textContent = negocio.garantia;
  document.getElementById('ano').textContent = new Date().getFullYear();
}
