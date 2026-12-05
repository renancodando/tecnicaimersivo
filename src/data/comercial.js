// RNCWEB
export const negocio = { whatsapp: '', endereco: '', horarios: '', redes: [], dominio: '', garantia: 'Condições demonstrativas. A cobertura depende do serviço aprovado e das peças utilizadas.' };
export const servicos = [
 ['Troca de tela','Substituição do conjunto de vidro, imagem e toque após avaliação.','display'],
 ['Substituição de bateria','Diagnóstico de autonomia, capacidade e estabilidade de carga.','battery'],
 ['Reparo de placa-mãe','Localização de falhas e análise das linhas de alimentação.','board'],
 ['Microsoldagem','Intervenção localizada em componentes e trilhas da placa.','board'],
 ['Reparo de câmeras','Verificação do foco, das lentes e dos módulos de imagem.','camera'],
 ['Reparo de conectores','Inspeção de conectores de carga e flexíveis internos.','frame'],
 ['Recuperação de áudio','Análise de alto-falantes, microfones e circuito de áudio.','shell'],
 ['Substituição de carcaça','Avaliação de estrutura, encaixes e vedação.','shell'],
 ['Falhas de carregamento','Teste de porta, bateria e circuito de alimentação.','battery'],
 ['Botões e sensores','Avaliação de contatos, cabos flexíveis e sensores.','frame']
];
export const produtos=[
 ['iphone15','Apple','iPhone 15','Novo',128,4290,true,'6,1″ OLED','A16 Bionic',['Preto','Azul']],
 ['s24','Samsung','Galaxy S24','Seminovo',256,2980,true,'6,2″ AMOLED','Exynos 2400',['Grafite','Violeta']],
 ['edge50','Motorola','Edge 50 Fusion','Novo',256,2190,true,'6,7″ pOLED','Snapdragon 7s Gen 2',['Azul','Verde']],
 ['redmi13','Xiaomi','Redmi Note 13 4G','Novo',128,1590,false,'6,67″ AMOLED','Snapdragon 685',['Preto','Verde']],
 ['iphone14','Apple','iPhone 14','Seminovo',128,2790,true,'6,1″ OLED','A15 Bionic',['Preto','Bronze']],
 ['a55','Samsung','Galaxy A55','Novo',256,2390,false,'6,6″ AMOLED','Exynos 1480',['Azul','Grafite']]
].map(([id,marca,nome,condicao,gb,preco,disponivel,tela,chip,cores])=>({id,marca,nome,condicao,gb,preco,disponivel,tela,chip,cores}));
export const acessorios=[
 ['Capinha','Proteção flexível com borda elevada.','Específica para o modelo do aparelho.',69],
 ['Película','Proteção frontal de vidro.','Verificar dimensões e recortes do display.',49],
 ['Carregador','Adaptador de tomada USB-C.','Consultar potência e protocolo de carga.',119],
 ['Cabo','Cabo para carga e transferência.','Consultar os conectores nas duas pontas.',59],
 ['Fones','Fones sem fio com estojo.','Para dispositivos com áudio Bluetooth.',179],
 ['Suporte','Base ajustável para mesa.','Consultar largura e espessura com capinha.',89],
 ['Relógio inteligente','Monitoramento e notificações no pulso.','Consultar versão do sistema e aplicativo compatível.',269]
];
export const perguntas=[
 ['Quanto tempo leva o reparo?','O prazo depende do diagnóstico e da disponibilidade de peças. A previsão acompanha o orçamento.'],
 ['Como funciona o orçamento?','Informe o modelo e o sintoma. O diagnóstico orienta o valor e o prazo antes da sua aprovação.'],
 ['Quais são as condições de garantia?',negocio.garantia],
 ['Quais são as formas de pagamento?','A vitrine ilustra pagamento à vista e em até dez parcelas. Confirme as condições no atendimento.'],
 ['Quando é preciso trocar a tela?','Trincas, manchas ou falhas de toque são avaliadas para identificar qual conjunto precisa de substituição.'],
 ['Como saber se a bateria precisa de troca?','Autonomia, capacidade e desligamentos ajudam a orientar os testes da bateria.'],
 ['É possível recuperar um aparelho molhado?','A avaliação verifica a extensão da oxidação e a possibilidade de recuperação.'],
 ['Como proteger meus dados?','Se o aparelho estiver acessível, faça backup antes da avaliação. Informe quais dados precisam ser preservados.'],
 ['Como funciona a compra de seminovos?','Confirme a condição estética, a capacidade da bateria e a disponibilidade do modelo em atendimento.'],
 ['Como escolher um acessório compatível?','Consulte o item informando o modelo exato do dispositivo e o tipo de conector.'],
 ['Quais marcas são atendidas?','A vitrine demonstra modelos Apple, Samsung, Motorola e Xiaomi. Consulte o atendimento para outros aparelhos.'],
 ['Preciso agendar?','Confirme o horário e a necessidade de agendamento antes de levar seu equipamento.']
];
export const avaliacoes=[
 ['Marina A.','Troca de tela','Consegui entender a diferença entre as opções de tela antes de aprovar a troca.'],
 ['Caio M.','Diagnóstico de bateria','O orçamento mostrou o que seria testado e quando eu receberia uma resposta.'],
 ['Lia S.','Escolha de acessórios','Conferir o conector junto com o modelo me ajudou a escolher o cabo certo.']
];
export const dinheiro = v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function filtrar(lista,f) {
 const termo=(f.busca||'').trim().toLocaleLowerCase('pt-BR');
 const result=lista.filter(p=>(p.marca+' '+p.nome).toLowerCase().includes(termo)&&(!f.marca||p.marca===f.marca)&&(!f.condicao||p.condicao===f.condicao)&&(!f.gb||p.gb===Number(f.gb))&&(!f.faixa||(f.faixa==='baixo'?p.preco<=2500:p.preco>2500))&&(!f.disp||p.disponivel===(f.disp==='sim')));
 if(f.ordem)result.sort((a,b)=>f.ordem==='menor'?a.preco-b.preco:b.preco-a.preco);
 return result;
}
export function linkWhats(numero,texto){return /^[1-9]\d{7,14}$/.test(numero)?'https://wa.me/'+numero+'?text='+encodeURIComponent(texto):''}

