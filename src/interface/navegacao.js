/*! RNCWEB · menu, seção ativa e rolagem para âncoras */
import { barramento } from '../nucleo/eventos.js';

export function iniciarNavegacao() {
  const topo = document.getElementById('topo');
  const menu = document.getElementById('menu');
  const botao = document.getElementById('menu-botao');
  const links = [...menu.querySelectorAll('a[data-secao]')];

  const alternar = (abrir = botao.getAttribute('aria-expanded') !== 'true') => {
    botao.setAttribute('aria-expanded', String(abrir));
    menu.classList.toggle('aberto', abrir);
    botao.querySelector('.menu-botao-texto').textContent = abrir ? 'Fechar' : 'Menu';
    document.documentElement.style.overflow = abrir ? 'hidden' : '';
    if (abrir) menu.querySelector('a')?.focus();
  };
  botao.addEventListener('click', () => alternar());
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('aberto')) { alternar(false); botao.focus(); }
  });

  // qualquer âncora interna: pula a intro se precisar e rola de verdade (sem sequestrar o scroll)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute('href').length < 2) return;
    const destino = document.querySelector(a.getAttribute('href'));
    if (!destino) return;
    e.preventDefault();
    if (menu.classList.contains('aberto')) alternar(false);
    barramento.emitir('navegar', { destino, origem: a });
  });

  const secoes = links.map((a) => document.getElementById(a.dataset.secao));
  let ativo = '';
  const atualizar = () => {
    topo.classList.toggle('rolado', scrollY > 40);
    const meio = innerHeight * 0.45;
    let atual = '';
    secoes.forEach((s) => { if (s && s.getBoundingClientRect().top < meio) atual = s.id; });
    if (atual !== ativo) {
      ativo = atual;
      links.forEach((a) => a.setAttribute('aria-current', String(a.dataset.secao === atual)));
    }
  };
  addEventListener('scroll', atualizar, { passive: true });
  atualizar();
}

// foco só acompanha a navegação pedida pelo usuário; posicionamento inicial não rouba o Tab
export function rolarPara(destino, imediato = false, focar = true) {
  const y = destino.getBoundingClientRect().top + scrollY - (destino.id === 'contato' || destino.id === 'catalogo' ? 20 : 0);
  scrollTo({ top: y, behavior: imediato || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  if (!focar) return;
  const foco = destino.querySelector('h1, h2') || destino;
  foco.setAttribute('tabindex', '-1');
  setTimeout(() => foco.focus({ preventScroll: true }), imediato ? 0 : 700);
}
