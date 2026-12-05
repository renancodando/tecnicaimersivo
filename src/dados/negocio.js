/*! RNCWEB · dados configuráveis da empresa — tudo vazio aparece como "demonstrativo" no site */
export const negocio = {
  nome: 'RNCWEB',
  whatsapp: '5528992745086', // só dígitos com DDI e DDD
  whatsappExibicao: '+55 (28) 99274-5086',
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
