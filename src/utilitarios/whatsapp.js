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
