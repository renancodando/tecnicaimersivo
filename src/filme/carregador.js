/*! RNCWEB · fila de download dos quadros: perto do ponto atual primeiro, esqueleto grosso do filme inteiro depois */
import { indiceAntes, nivelGrosso } from './mapa.js';

const JANELA = 40; // quadros de cada lado que um aparelho modesto mantém por perto

export function criarCarregador({ quadros, url, simultaneos = 4, tudo = true, aoChegar }) {
  const indice = new Map(quadros.map((q, i) => [q, i]));
  const blobs = new Map();
  const tentativas = new Map();
  const pendentes = new Set(quadros);
  const emVoo = new Set();
  let alvo = 0, sequencial = null, bytes = 0, ms = 0, vivo = true;

  function pontuar(i) {
    if (sequencial && i >= sequencial[0] && i <= sequencial[1]) return i - sequencial[0] - 1e6;
    const d = Math.abs(i - alvo);
    if (!tudo && d > JANELA && nivelGrosso(i) < 3) return Infinity;
    // o esqueleto grosso pesa menos; à frente do ponto atual vale um pouco mais que atrás (a rolagem costuma descer)
    return d / 2 ** nivelGrosso(i) + (i < alvo ? 0.35 : 0);
  }

  function proximo() {
    let melhor = -1, nota = Infinity;
    for (const q of pendentes) {
      const n = pontuar(indice.get(q));
      if (n < nota) { nota = n; melhor = q; }
    }
    return melhor;
  }

  async function buscar(q) {
    pendentes.delete(q);
    emVoo.add(q);
    const inicio = performance.now();
    try {
      const r = await fetch(url(q), { priority: Math.abs(indice.get(q) - alvo) < 3 ? 'high' : 'low' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const b = await r.blob();
      bytes += b.size;
      ms += performance.now() - inicio;
      blobs.set(q, b);
      if (vivo) aoChegar(q, b);
    } catch {
      const n = (tentativas.get(q) || 0) + 1;
      tentativas.set(q, n);
      if (n < 4) setTimeout(() => { pendentes.add(q); bombear(); }, 600 * 2 ** n);
    } finally {
      emVoo.delete(q);
      bombear();
    }
  }

  function bombear() {
    while (vivo && emVoo.size < simultaneos && pendentes.size) {
      const q = proximo();
      if (q < 0) break;
      buscar(q);
    }
  }

  return {
    blob: (q) => blobs.get(q),
    tem: (q) => blobs.has(q),
    get carregados() { return blobs.size; },
    // bytes por segundo medidos nos downloads concluídos (estimativa conservadora: ignora o paralelismo)
    get taxa() { return ms > 0 ? (bytes / ms) * 1000 * Math.min(simultaneos, 2) : 0; },
    get bytesMedio() { return blobs.size ? bytes / blobs.size : 0; },
    focar(q, intervalo = null) {
      alvo = indiceAntes(quadros, q);
      sequencial = intervalo ? [indiceAntes(quadros, intervalo[0]), indiceAntes(quadros, intervalo[1])] : null;
      bombear();
    },
    encerrar() { vivo = false; pendentes.clear(); },
  };
}
