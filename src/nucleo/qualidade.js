/*! RNCWEB · quatro níveis gráficos escolhidos por capacidade real e tempo de quadro, com histerese */
export const NIVEIS = {
  LOW: { nome: 'LOW', dprMax: 1, pisoX: 170, pisoZ: 70, passos: 48, gotas: 8, respingos: 26, componentes: 90, texturaPlaca: 512, escalaRespingo: 0.5, antialias: false, fps: 30 },
  MEDIUM: { nome: 'MEDIUM', dprMax: 1.35, pisoX: 240, pisoZ: 100, passos: 64, gotas: 12, respingos: 32, componentes: 160, texturaPlaca: 1024, escalaRespingo: 0.6, antialias: false, fps: 60 },
  HIGH: { nome: 'HIGH', dprMax: 1.75, pisoX: 320, pisoZ: 130, passos: 80, gotas: 14, respingos: 36, componentes: 240, texturaPlaca: 1024, escalaRespingo: 0.75, antialias: true, fps: 60 },
  ULTRA: { nome: 'ULTRA', dprMax: 2, pisoX: 420, pisoZ: 170, passos: 96, gotas: 16, respingos: 44, componentes: 320, texturaPlaca: 2048, escalaRespingo: 1, antialias: true, fps: 60 },
};
const ORDEM = ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'];

export function nivelInicial(perfil, reduzido) {
  const forcado = new URLSearchParams(location.search).get('qualidade');
  if (forcado && NIVEIS[forcado.toUpperCase()]) return forcado.toUpperCase();
  if (reduzido || perfil.software) return 'LOW';
  if (perfil.pontos >= 3) return 'ULTRA';
  if (perfil.pontos >= 2) return 'HIGH';
  if (perfil.pontos >= 1) return 'MEDIUM';
  return 'LOW';
}

// resolução dinâmica contínua dentro do nível; troca de nível só com evidência sustentada
export function criarGestorDeQualidade(nomeInicial, aoTrocarNivel) {
  let indice = ORDEM.indexOf(nomeInicial);
  let media = 16.7, escala = 1, tempoRuim = 0, tempoBom = 0, carencia = 2.5, trocas = 0;
  return {
    get nivel() { return NIVEIS[ORDEM[indice]]; },
    get escala() { return escala; },
    amostrar(dtSegundos) {
      const ms = dtSegundos * 1000;
      if (ms > 250) return; // aba voltou do segundo plano
      media += (ms - media) * 0.05;
      if (carencia > 0) { carencia -= dtSegundos; return; }
      const alvo = 1000 / this.nivel.fps;
      if (media > alvo * 1.25) escala = Math.max(0.6, escala - 0.01);
      else if (media < alvo * 0.9) escala = Math.min(1, escala + 0.004);
      tempoRuim = media > alvo * 1.45 && escala <= 0.62 ? tempoRuim + dtSegundos : 0;
      tempoBom = media < alvo * 0.6 && escala >= 1 ? tempoBom + dtSegundos : 0;
      if (tempoRuim > 2.5 && indice > 0) { indice--; trocar(); }
      else if (tempoBom > 8 && indice < ORDEM.length - 1 && trocas < 2) { indice++; trocar(); }
    },
    rebaixarPara(nome) { const i = ORDEM.indexOf(nome); if (i >= 0 && i < indice) { indice = i; trocar(); } },
  };
  function trocar() {
    trocas++; tempoRuim = 0; tempoBom = 0; carencia = 4; escala = 0.85;
    aoTrocarNivel(NIVEIS[ORDEM[indice]]);
  }
}
