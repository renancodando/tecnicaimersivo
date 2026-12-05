/*! RNCWEB · diálogo nativo acessível (foco preso pelo próprio <dialog>) */
let origem = null;

export function abrirDialogo(html) {
  const d = document.getElementById('dialogo');
  origem = document.activeElement;
  document.getElementById('dialogo-conteudo').innerHTML = html;
  d.showModal();
}

export function iniciarDialogo() {
  const d = document.getElementById('dialogo');
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('[data-fechar]')) d.close();
  });
  d.addEventListener('close', () => origem?.focus?.({ preventScroll: true }));
}
