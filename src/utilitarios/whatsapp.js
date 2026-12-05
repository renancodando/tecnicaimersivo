/*! RNCWEB · mensagens estruturadas para o WhatsApp */
const LIMITE = 600;

// remove caracteres de controle (mantém tab e quebras de linha) sem regex de controle
const controle = (c) => { const k = c.charCodeAt(0); return (k < 32 && k !== 9 && k !== 10 && k !== 13) || k === 127; };

export function limparTexto(valor, limite = LIMITE) {
  return Array.from(String(valor ?? ''), (c) => (controle(c) ? '' : c)).join('')
    .replace(/[<>]/g, '')
    .replace(/\s+\n/g, '\n')
    .trim()
    .slice(0, limite);
}

export function numeroValido(numero) {
  const digitos = String(numero ?? '').replace(/\D/g, '');
  return digitos.length >= 12 && digitos.length <= 13 ? digitos : '';
}

export function montarMensagem(titulo, campos) {
  const linhas = [`*${limparTexto(titulo, 80)}*`, ''];
  for (const [rotulo, valor] of campos) {
    const v = limparTexto(valor);
    if (v) linhas.push(`*${rotulo}:* ${v}`);
  }
  return linhas.join('\n');
}

export function linkWhatsApp(numero, mensagem) {
  const n = numeroValido(numero);
  if (!n) return '';
  return `https://wa.me/${n}?text=${encodeURIComponent(mensagem)}`;
}

const brl = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

export function mensagemProduto(p, { armazenamento, cor, preco, parcelas }) {
  return montarMensagem('Interesse em aparelho — RNCWEB', [
    ['Modelo', `${p.marca} ${p.nome}`], ['Armazenamento', armazenamento ? `${armazenamento} GB` : ''], ['Cor', cor],
    ['Condição', p.condicao], ['Valor anunciado', preco ? `${brl(preco)} à vista (demonstrativo)` : ''],
    ['Parcelamento', parcelas ? `até ${parcelas}× no cartão, a confirmar` : ''], ['Pedido', 'Confirmar disponibilidade e condições'],
  ]);
}

export function mensagemAcessorio(a, { quantidade, compativel }) {
  return montarMensagem('Pedido de acessório — RNCWEB', [
    ['Produto', a.nome], ['Categoria', a.categoria], ['Quantidade', String(quantidade || 1)],
    ['Para o aparelho', compativel || 'A informar'], ['Valor de referência', `a partir de ${brl(a.preco)} (demonstrativo)`],
  ]);
}
