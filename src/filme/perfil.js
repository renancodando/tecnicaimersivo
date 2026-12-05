/*! RNCWEB · perfil de entrega do filme: orientação, nível de imagem, densidade de quadros e memória por aparelho */

export function lerAmbiente() {
  const conexao = navigator.connection || {};
  const tipo = conexao.effectiveType || '';
  return {
    largura: innerWidth,
    altura: innerHeight,
    dpr: devicePixelRatio || 1,
    memoria: navigator.deviceMemory || 0, // 0 = o navegador não informa (Safari, Firefox)
    economia: Boolean(conexao.saveData),
    lenta: tipo === 'slow-2g' || tipo === '2g' || tipo === '3g',
    toque: matchMedia('(pointer: coarse)').matches,
  };
}

// o nível é a menor largura de arquivo que cobre a tela em pixels reais; TV 4K e monitor 5K ficam com o maior e o
// canvas amplia — melhor que mandar 4K para todo mundo
export function escolherPerfil(ambiente, manifesto) {
  const { largura, altura, dpr, memoria, economia, lenta, toque } = ambiente;
  const orientacao = largura >= altura ? 'paisagem' : 'retrato';
  const filme = manifesto.orientacoes[orientacao];
  const proporcao = filme.largura / filme.altura;
  const coberta = Math.max(largura, altura * proporcao);
  const restrito = economia || lenta;
  const modesto = restrito || (memoria > 0 && memoria <= 2);
  const necessaria = coberta * Math.min(dpr, modesto ? 1.25 : 2);
  const niveis = filme.niveis;
  let nivel = niveis.find((n) => n >= necessaria * 0.95) ?? niveis[niveis.length - 1];
  if (modesto) nivel = Math.min(nivel, niveis[Math.min(1, niveis.length - 1)]);
  if (restrito) nivel = niveis[0];
  const bytesQuadro = nivel * Math.round(nivel / proporcao) * 4;
  // orçamento de imagens decodificadas: ~3% da RAM informada, entre 24 e 40 quadros vivos
  const ram = (memoria || (toque ? 3 : 8)) * 1024 * 1024 * 1024;
  const vivos = Math.max(24, Math.min(40, Math.floor((ram * 0.03) / bytesQuadro)));
  return {
    orientacao,
    nivel,
    densidade: restrito ? 'leve' : 'completa',
    vivos,
    // em rede boa o filme inteiro vem aos poucos; em aparelho modesto só a vizinhança do ponto atual
    tudo: !modesto && !toque,
    simultaneos: restrito ? 2 : 4,
  };
}
