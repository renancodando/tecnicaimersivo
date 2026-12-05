/*! RNCWEB · dados configuráveis da empresa — tudo vazio aparece como "demonstrativo" no site */
export const negocio = {
  nome: 'RNCWEB',
  whatsapp: '', // só dígitos com DDI e DDD, ex.: 5511999999999
  endereco: '',
  cidade: '',
  horarios: [],
  redes: [], // [{ nome: 'Instagram', url: 'https://...' }]
  dominio: '', // preenchido gera canonical e sitemap no build
  formasPagamento: ['Pix', 'Cartão de débito', 'Cartão de crédito', 'Dinheiro'],
  parcelamento: { vezes: 10, observacao: 'Condição demonstrativa. Juros e parcelas dependem da operadora e da política da loja.' },
  garantia: 'Condições demonstrativas. Prazo e cobertura são definidos no orçamento, conforme o serviço e as peças utilizadas.',
};

export const estaConfigurado = (campo) => {
  const v = negocio[campo];
  return Array.isArray(v) ? v.length > 0 : Boolean(v);
};
