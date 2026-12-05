/*! RNCWEB · estados da cena por capítulo — funções puras de t, sem relógio: o scroll pode ir e voltar */
import { interpolarQuadros, passo, limitar, entradaSaidaCubica } from '../utilitarios/matematica.js';

// sx/sy: âncora na tela (-1..1), tam: fração da altura visível ocupada pelo aparelho. "R" = composição retrato
const POSE = [
  { t: 2.0, sx: 0.44, sy: -0.13, tam: 0.66, sxR: 0.1, syR: -0.5, tamR: 0.38, rx: -0.18, ry: -0.5, rz: -0.34, prof: 10 },
  { t: 3.0, sx: 0.43, sy: 0.07, tam: 0.73, sxR: 0.14, syR: -0.5, tamR: 0.4, rx: -0.45, ry: -0.85, rz: -0.35, prof: 10 },
  { t: 3.55, sx: 0.42, sy: -0.04, tam: 0.7, sxR: 0.14, syR: -0.5, tamR: 0.4, rx: 0.06, ry: 0.35, rz: -0.28, prof: 10 },
  { t: 4.25, sx: 0.34, sy: -0.06, tam: 0.42, sxR: 0.04, syR: -0.52, tamR: 0.3, rx: -1.02, ry: 0.0, rz: 0.42, prof: 10, curva: entradaSaidaCubica },
  { t: 4.85, sx: 0.36, sy: -0.04, tam: 0.42, sxR: 0.04, syR: -0.52, tamR: 0.3, rx: -1.08, ry: 0.0, rz: 0.48, prof: 10 },
  { t: 5.35, sx: 0.64, sy: -0.52, tam: 1.45, sxR: 0.4, syR: -0.78, tamR: 1.0, rx: -0.78, ry: 0.0, rz: 0.62, prof: 10, curva: entradaSaidaCubica },
  { t: 5.85, sx: 0.68, sy: -0.58, tam: 1.6, sxR: 0.42, syR: -0.82, tamR: 1.1, rx: -0.74, ry: 0.0, rz: 0.66, prof: 10 },
  { t: 6.35, sx: 0.36, sy: -0.06, tam: 0.44, sxR: 0.04, syR: -0.52, tamR: 0.3, rx: -1.0, ry: 0.0, rz: 0.4, prof: 10, curva: entradaSaidaCubica },
  { t: 6.9, sx: 0.4, sy: 0.0, tam: 0.66, sxR: 0.06, syR: -0.32, tamR: 0.42, rx: 0.08, ry: -0.3, rz: -0.24, prof: 10 },
  { t: 7.45, sx: 0.22, sy: -0.06, tam: 0.5, sxR: -0.34, syR: -0.34, tamR: 0.3, rx: 0.05, ry: 0.42, rz: 0.06, prof: 11.5 },
  { t: 8.0, sx: 0.22, sy: -0.06, tam: 0.5, sxR: -0.34, syR: -0.34, tamR: 0.3, rx: 0.05, ry: 0.42, rz: 0.06, prof: 11.5 },
  { t: 8.6, sx: 0.7, sy: -0.4, tam: 0.42, sxR: 0.4, syR: -0.62, tamR: 0.24, rx: 0.05, ry: 0.8, rz: 0.1, prof: 13 },
  { t: 9.15, sx: 0.44, sy: -0.04, tam: 0.62, sxR: 0.56, syR: -0.6, tamR: 0.3, rx: 0.08, ry: 2.55, rz: -0.12, prof: 10 },
  { t: 9.9, sx: 0.44, sy: -0.04, tam: 0.62, sxR: 0.56, syR: -0.6, tamR: 0.3, rx: 0.12, ry: 0.55, rz: -0.12, prof: 10 },
  { t: 10.4, sx: 0.4, sy: 0.02, tam: 0.64, sxR: 0.56, syR: -0.6, tamR: 0.3, rx: 0.06, ry: -0.25, rz: -0.08, prof: 10 },
  { t: 10.95, sx: 0.4, sy: 0.02, tam: 0.64, sxR: 0.56, syR: -0.6, tamR: 0.3, rx: 0.06, ry: 0.2, rz: -0.08, prof: 10 },
  { t: 11.6, sx: 0.62, sy: -0.85, tam: 0.6, sxR: 0.55, syR: -0.95, tamR: 0.34, rx: 0.4, ry: 0.6, rz: 0.2, prof: 11 },
  { t: 15, sx: 0.62, sy: -0.95, tam: 0.6, sxR: 0.55, syR: -1.0, tamR: 0.34, rx: 0.4, ry: 0.6, rz: 0.2, prof: 11 },
];

export function estadoDaCena(t) {
  const pose = interpolarQuadros(POSE, t);
  return {
    pose,
    // matéria: gota (0–1), explosão e gravidade (1–2), formação (2–2.65), solidificação (2.65–3)
    gota: limitar(t),
    explosao: limitar(t - 1),
    formacao: passo(2.0, 2.65, t),
    solidez: passo(2.62, 2.98, t) * (1 - passo(11.15, 11.6, t)),
    telaLigada: passo(2.9, 3.2, t) * (1 - passo(11.1, 11.4, t)),
    explode: passo(3.75, 4.35, t) * (1 - passo(6.0, 6.8, t)),
    separacao: 1 + 3.2 * passo(4.95, 5.4, t) * (1 - passo(5.85, 6.25, t)),
    mergulho: passo(4.95, 5.45, t) * (1 - passo(5.85, 6.3, t)),
    vitrine: passo(7.05, 7.6, t) * (1 - passo(8.8, 9.1, t)),
    capinha: passo(9.12, 9.4, t) * (1 - passo(10.98, 11.2, t)),
    pelicula: passo(9.38, 9.6, t) * (1 - passo(10.98, 11.2, t)),
    carregador: passo(9.58, 9.86, t) * (1 - passo(9.98, 10.15, t)),
    protecao: passo(10.1, 10.45, t) * (1 - passo(10.85, 11.05, t)),
    escultura: passo(11.1, 11.7, t) * (1 - passo(12.25, 12.7, t)),
    logo: passo(14.25, 14.9, t),
    retracao: Math.max(passo(8.1, 8.5, t) * (1 - passo(8.75, 9.05, t)), passo(12.9, 13.3, t) * (1 - passo(14.0, 14.3, t))),
    fitas: passo(2.85, 3.15, t) * (1 - passo(3.6, 3.95, t)) + passo(11.15, 11.6, t) * (1 - passo(12.75, 13.05, t)),
    anel: passo(2.8, 3.1, t) * (1 - passo(3.6, 4.0, t)),
    // na segunda metade as fitas pertencem à escultura e às avaliações, presas ao piso
    fitasNoPiso: t > 10.5,
  };
}
