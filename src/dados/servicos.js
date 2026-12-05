/*! RNCWEB · serviços de assistência — "peca" liga o serviço à camada 3D do aparelho */
export const servicos = [
  { id: 'tela', nome: 'Troca de tela', peca: 'vidro', texto: 'Substituição do conjunto de vidro, display e toque, com teste de cor, brilho e sensibilidade antes da entrega.' },
  { id: 'bateria', nome: 'Substituição de bateria', peca: 'bateria', texto: 'Medição de saúde, ciclos e consumo. Troca com calibração e verificação do circuito de carga.' },
  { id: 'placa', nome: 'Reparo de placa-mãe', peca: 'placa', texto: 'Mapeamento das linhas de alimentação e localização da falha em nível de componente.' },
  { id: 'microsolda', nome: 'Microsoldagem', peca: 'placa', texto: 'Intervenção localizada em chips, conectores e trilhas, com estação de retrabalho e microscópio.' },
  { id: 'cameras', nome: 'Reparo de câmeras', peca: 'cameras', texto: 'Foco, estabilização, lentes e módulos traseiros ou frontais avaliados e substituídos quando necessário.' },
  { id: 'conectores', nome: 'Reparo de conectores', peca: 'moldura', texto: 'Limpeza, ressoldagem ou troca do conector de carga e dos flexíveis internos.' },
  { id: 'audio', nome: 'Recuperação de áudio', peca: 'moldura', texto: 'Alto-falantes, microfones e auricular testados em todas as frequências, com troca do módulo afetado.' },
  { id: 'carcaca', nome: 'Substituição de carcaça', peca: 'carcaca', texto: 'Troca da tampa ou da estrutura completa, preservando vedação, encaixes e alinhamento.' },
  { id: 'carregamento', nome: 'Falhas de carregamento', peca: 'bateria', texto: 'Diagnóstico de porta, cabo, bateria e circuito de gerenciamento de energia.' },
  { id: 'botoes', nome: 'Botões e sensores', peca: 'moldura', texto: 'Botões laterais, proximidade, biometria e flexíveis verificados e reparados.' },
];

export const especialidades = [
  'Diagnóstico eletrônico',
  'Microsoldagem',
  'Reparos avançados de placa',
  'Recuperação após contato com líquidos',
  'Aparelhos que não ligam',
  'Falhas eletrônicas',
  'Avaliação técnica',
];

export const etapas = [
  ['Diagnóstico', 'Testes de hardware e software para encontrar a causa, não só o sintoma.'],
  ['Orçamento', 'Valor, prazo e peças explicados antes de qualquer intervenção.'],
  ['Reparo', 'Execução com ferramentas adequadas, proteção antiestática e registro de cada peça.'],
  ['Testes', 'Funções, sensores, carga e conectividade conferidos depois do fechamento.'],
  ['Entrega', 'O aparelho volta com o relatório do que foi feito e as condições de garantia.'],
];
