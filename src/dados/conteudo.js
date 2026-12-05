/*! RNCWEB · acessórios, avaliações demonstrativas e perguntas frequentes */
export const acessorios = [
  { id: 'capinha', categoria: 'Proteção', nome: 'Capinhas', texto: 'Silicone, couro sintético ou policarbonato com borda elevada sobre câmera e tela.', compat: ['Apple', 'Samsung', 'Motorola', 'Xiaomi'], preco: 69 },
  { id: 'pelicula', categoria: 'Proteção', nome: 'Películas', texto: 'Vidro temperado ou hidrogel, aplicadas na loja com alinhamento e sem bolhas.', compat: ['Apple', 'Samsung', 'Motorola', 'Xiaomi'], preco: 49 },
  { id: 'carregador', categoria: 'Energia', nome: 'Carregadores', texto: 'Fontes USB-C com potência adequada ao protocolo de carga do aparelho.', compat: ['Apple', 'Samsung', 'Motorola', 'Xiaomi'], preco: 129 },
  { id: 'cabo', categoria: 'Energia', nome: 'Cabos', texto: 'USB-C e Lightning reforçados, para carga e transferência de dados.', compat: ['Apple', 'Samsung', 'Motorola', 'Xiaomi'], preco: 59 },
  { id: 'fones', categoria: 'Áudio', nome: 'Fones', texto: 'Modelos com fio e sem fio, com estojo de carga e cancelamento de ruído.', compat: ['Apple', 'Samsung', 'Motorola', 'Xiaomi'], preco: 149 },
  { id: 'suporte', categoria: 'Uso diário', nome: 'Suportes', texto: 'Veicular, de mesa e magnético, com fixação firme e ajuste de ângulo.', compat: ['Apple', 'Samsung', 'Motorola', 'Xiaomi'], preco: 79 },
  { id: 'relogio', categoria: 'Conectados', nome: 'Relógios inteligentes', texto: 'Monitoramento de atividade, notificações e pagamentos por aproximação.', compat: ['Apple', 'Samsung', 'Xiaomi'], preco: 899 },
  { id: 'magsafe', categoria: 'Energia', nome: 'Carregadores sem fio', texto: 'Bases e acessórios magnéticos para aparelhos compatíveis com carga por indução.', compat: ['Apple', 'Samsung', 'Xiaomi'], preco: 189 },
];

export const AVISO_AVALIACOES = 'Depoimentos demonstrativos, criados para ilustrar o layout. Não representam avaliações reais de clientes nem do Google.';

export const avaliacoes = [
  { nota: 5, nome: 'Cliente demonstrativo A.', servico: 'Troca de tela', texto: 'Explicaram o orçamento antes de começar e o aparelho voltou com o toque e as cores como antes.' },
  { nota: 5, nome: 'Cliente demonstrativo B.', servico: 'Microsoldagem', texto: 'O celular não ligava depois de uma queda. Mostraram onde estava a falha e o que seria trocado.' },
  { nota: 4, nome: 'Cliente demonstrativo C.', servico: 'Substituição de bateria', texto: 'Atendimento direto e o relatório de saúde da bateria ajudou a entender o problema.' },
  { nota: 5, nome: 'Cliente demonstrativo D.', servico: 'Compra de seminovo', texto: 'Recebi as informações de bateria e garantia por escrito antes de fechar a compra.' },
];

export const perguntas = [
  ['Quanto tempo leva um reparo?', 'Depende do serviço e da disponibilidade da peça. Trocas de tela e bateria costumam ser rápidas; reparos de placa exigem diagnóstico. O prazo é informado no orçamento.'],
  ['Como funciona o orçamento?', 'Você descreve o problema, o aparelho passa por avaliação e recebe valor, prazo e peças sugeridas. Nada é executado sem a sua aprovação.'],
  ['Os serviços têm garantia?', 'Sim. O prazo e a cobertura dependem do serviço e da peça utilizada e ficam registrados no orçamento aprovado.'],
  ['Quais formas de pagamento são aceitas?', 'Pix, cartões de débito e crédito e dinheiro. Condições de parcelamento são informadas no atendimento.'],
  ['A troca de tela altera alguma função?', 'A tela substituta é testada em toque, brilho, cor e sensores. Se houver limitação de algum modelo de peça, você é avisado antes.'],
  ['Quando devo trocar a bateria?', 'Quando a autonomia cai muito, o aparelho desliga com carga ou a bateria estufa. A saúde é medida antes da recomendação.'],
  ['Meu celular molhou. Tem conserto?', 'Desligue o aparelho, não carregue e traga o quanto antes. A recuperação depende do tempo de exposição e dos componentes atingidos.'],
  ['Meus dados ficam seguros?', 'O reparo não exige acesso aos seus arquivos. Recomendamos backup e, quando possível, o aparelho é testado sem desbloqueio.'],
  ['Como são os seminovos?', 'Cada aparelho passa por inspeção de funções, bateria e estética, com as condições descritas antes da compra.'],
  ['Posso comprar só acessórios?', 'Pode. Consulte a compatibilidade com o seu modelo e a disponibilidade pelo WhatsApp.'],
  ['Quais marcas vocês atendem?', 'Apple, Samsung, Motorola, Xiaomi e outras marcas, conforme a disponibilidade de peças.'],
  ['Preciso agendar?', 'O agendamento ajuda a reduzir a espera, mas você também pode solicitar o orçamento pelo formulário ou pelo WhatsApp.'],
];
