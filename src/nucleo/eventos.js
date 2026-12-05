/*! RNCWEB · barramento mínimo entre a interface e a cena 3D */
const alvo = new EventTarget();

export const barramento = {
  emitir(nome, detalhe) { alvo.dispatchEvent(new CustomEvent(nome, { detail: detalhe })); },
  ouvir(nome, fn) {
    const h = (e) => fn(e.detail);
    alvo.addEventListener(nome, h);
    return () => alvo.removeEventListener(nome, h);
  },
};

// estado compartilhado que a cena lê a cada quadro, sem alocação
export const estadoInterface = { peca: '', acessorio: '', diferencial: -1, reduzido: false };
