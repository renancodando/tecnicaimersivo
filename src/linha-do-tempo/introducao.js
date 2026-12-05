/*! RNCWEB · introdução automática de sete segundos — a única narrativa guiada pelo relógio */
import { limitar } from '../utilitarios/matematica.js';

// [segundos, t]: nascimento, crescimento, explosão, gravidade, reunião, solidificação
export const ROTEIRO_INTRO = [[0, 0], [0.8, 0.35], [2.0, 1], [2.5, 1.3], [3.8, 2], [5.8, 2.65], [7.0, 3]];
export const DURACAO_INTRO = 7;

export function tempoDaIntro(segundos) {
  const s = limitar(segundos, 0, DURACAO_INTRO);
  for (let i = 1; i < ROTEIRO_INTRO.length; i++) {
    const [s0, t0] = ROTEIRO_INTRO[i - 1], [s1, t1] = ROTEIRO_INTRO[i];
    if (s <= s1) return t0 + (t1 - t0) * ((s - s0) / (s1 - s0));
  }
  return 3;
}

const CHAVE = 'rncweb-intro-vista';

export function deveTocarIntro() {
  if (location.hash && location.hash !== '#inicio') return false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { return sessionStorage.getItem(CHAVE) !== '1' && localStorage.getItem(CHAVE + '-sempre') !== 'nao'; } catch { return true; }
}

export function marcarIntroVista() {
  try { sessionStorage.setItem(CHAVE, '1'); } catch { /* sem storage */ }
}

export function criarIntro({ aoTerminar }) {
  let inicio = 0, ativa = false, acelerar = 1, decorrido = 0;
  return {
    get ativa() { return ativa; },
    comecar(agora) { inicio = agora; decorrido = 0; ativa = true; },
    // pular não corta seco: acelera até o fim em ~0,7 s, preservando a continuidade da matéria
    pular() { if (ativa) acelerar = Math.max(acelerar, (DURACAO_INTRO - decorrido) / 0.7); },
    tempo(agora, dt) {
      if (!ativa) return null;
      decorrido += dt * acelerar;
      if (!inicio) inicio = agora;
      if (decorrido >= DURACAO_INTRO) { ativa = false; marcarIntroVista(); aoTerminar(); return 3; }
      return tempoDaIntro(decorrido);
    },
  };
}
