/*! RNCWEB · reprodutor do filme: quadros renderizados no Cycles desenhados num canvas 2D, como vídeo, guiados pela rolagem */
import { quadroPorTempo, indiceAntes, mola } from './mapa.js';
import { criarCarregador } from './carregador.js';
import { escolherPerfil, lerAmbiente } from './perfil.js';

const decodificar = typeof createImageBitmap === 'function'
  ? (blob) => createImageBitmap(blob)
  : (blob) => new Promise((ok, erro) => {
    const img = new Image();
    const u = URL.createObjectURL(blob);
    img.onload = () => { URL.revokeObjectURL(u); ok(img); };
    img.onerror = (e) => { URL.revokeObjectURL(u); erro(e); };
    img.src = u;
  });

// mistura entre quadros vizinhos só no meio do intervalo: nas pontas o quadro aparece puro, sem fantasma
const misturaSuave = (k) => { const x = Math.min(1, Math.max(0, (k - 0.22) / 0.56)); return x * x * (3 - 2 * x); };

export function criarReprodutor({ canvas, manifesto, reduzido = false }) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('canvas 2D indisponível');
  ctx.imageSmoothingQuality = 'high';

  let perfil, filme, quadros, carregador;
  const vivos = new Map(); // quadro → imagem decodificada; a ordem do Map é a ordem de uso
  const reserva = new Map(); // imagens do nível anterior: cobrem a tela até as novas chegarem
  const decodificando = new Set();
  let f = 1, v = 0, direcao = 1, intro = false, reduz = reduzido, primeiro = true;
  let exibido = null, anterior = null, fusao = 1; // modo reduzido: troca por dissolução em vez de percorrer o filme
  let assinatura = '', larguraCss = 1, alturaCss = 1;
  const corte = { sx: 0, sy: 0, sw: 1, sh: 1, s: 1 };

  function montar() {
    perfil = escolherPerfil(lerAmbiente(), manifesto);
    filme = manifesto.orientacoes[perfil.orientacao];
    const todos = filme.quadros;
    quadros = perfil.densidade === 'leve' ? todos.filter((q, i) => i % 8 === 0 || i === todos.length - 1) : todos;
    carregador?.encerrar();
    decodificando.clear();
    for (const img of reserva.values()) img.close?.();
    reserva.clear();
    for (const [q, img] of vivos) reserva.set(q, img);
    vivos.clear();
    // as imagens antigas ficam na tela até a primeira nova chegar: trocar de nível nunca pisca
    carregador = criarCarregador({
      quadros,
      url: (q) => `${manifesto.base}${perfil.orientacao}/${perfil.nivel}/q${String(q).padStart(4, '0')}.webp`,
      simultaneos: perfil.simultaneos,
      tudo: perfil.tudo,
      aoChegar: (q) => { if (perto(q)) pedir(q); else if (Math.abs(q - f) < 3) assinatura = ''; },
    });
    carregador.focar(f);
    redimensionar();
  }

  function perto(q) {
    const i = indiceAntes(quadros, f), j = quadros.indexOf(q);
    const frente = intro ? 10 : 5;
    return direcao >= 0 ? j >= i - 1 && j <= i + frente : j >= i - frente && j <= i + 2;
  }

  function pedir(q) {
    if (vivos.has(q) || decodificando.has(q) || decodificando.size >= 3) return;
    const blob = carregador.blob(q);
    if (!blob) return;
    decodificando.add(q);
    const mesmo = carregador;
    decodificar(blob).then((img) => {
      decodificando.delete(q);
      if (mesmo !== carregador) { img.close?.(); return; }
      vivos.set(q, img);
      if (reserva.size) { for (const velha of reserva.values()) velha.close?.(); reserva.clear(); }
      podar();
      assinatura = '';
      vizinhanca();
    }, () => decodificando.delete(q));
  }

  function podar() {
    const i = indiceAntes(quadros, f);
    const manter = new Set([quadros[i], quadros[Math.min(i + 1, quadros.length - 1)], exibido, anterior]);
    for (const [q, img] of vivos) {
      if (vivos.size <= perfil.vivos) break;
      if (manter.has(q)) continue;
      img.close?.();
      vivos.delete(q);
    }
  }

  function usar(q) {
    const img = vivos.get(q);
    if (img) { vivos.delete(q); vivos.set(q, img); }
    return img;
  }

  function vizinhanca() {
    const i = indiceAntes(quadros, f);
    const frente = intro ? 10 : 5;
    for (let d = 0; d <= frente; d++) {
      const j = i + (direcao >= 0 ? d : -d);
      if (j >= 0 && j < quadros.length && carregador.tem(quadros[j])) pedir(quadros[j]);
      if (d === 1 && i + 1 < quadros.length && carregador.tem(quadros[i + 1])) pedir(quadros[i + 1]);
    }
  }

  // o vivo mais próximo do ponto atual cobre buracos enquanto o quadro certo ainda não chegou
  function maisProximo(alvo) {
    let melhor = null, d = Infinity;
    for (const mapa of [vivos, reserva]) {
      for (const [q, img] of mapa) if (Math.abs(q - alvo) < d) { d = Math.abs(q - alvo); melhor = img; }
      if (melhor) break;
    }
    return melhor;
  }

  function redimensionar() {
    larguraCss = innerWidth;
    alturaCss = innerHeight;
    const iw = perfil.nivel, ih = Math.round((iw * filme.altura) / filme.largura);
    const s = Math.max(larguraCss / iw, alturaCss / ih); // px CSS por px da imagem
    // o canvas nunca tem mais pixels que a imagem mostra: acima disso o compositor amplia de graça
    const escala = Math.min(devicePixelRatio || 1, 1 / s);
    const w = Math.max(1, Math.round(larguraCss * escala)), h = Math.max(1, Math.round(alturaCss * escala));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      // canvas opaco nasce preto: pinta o marfim do filme até o próximo quadro, sem piscar
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = manifesto.fundo || '#f4e8db';
      ctx.fillRect(0, 0, w, h);
    }
    const [fx, fy] = filme.foco || [0.5, 0.5];
    corte.s = s;
    corte.sw = larguraCss / s;
    corte.sh = alturaCss / s;
    corte.sx = (iw - corte.sw) * fx;
    corte.sy = (ih - corte.sh) * fy;
    corte.iw = iw;
    corte.ih = ih;
    assinatura = '';
  }

  function pintar(img, alfa) {
    const k = img.width / corte.iw; // a imagem pode ser de outro nível enquanto o novo carrega
    ctx.globalAlpha = alfa;
    ctx.drawImage(img, corte.sx * k, corte.sy * k, corte.sw * k, corte.sh * k, 0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
  }

  function desenhar(dt) {
    if (reduz && !intro) return desenharReduzido(dt);
    const i = indiceAntes(quadros, f);
    const qa = quadros[i], qb = quadros[Math.min(i + 1, quadros.length - 1)];
    const lacuna = qb - qa;
    let k = lacuna > 0 ? Math.min(1, Math.max(0, (f - qa) / lacuna)) : 0;
    if (lacuna > 4 && perfil.densidade !== 'leve') k = k < 0.5 ? 0 : 1;
    k = misturaSuave(k);
    let a = usar(qa), b = k > 0.001 ? usar(qb) : null;
    if (!a || (k > 0.001 && !b)) vizinhanca();
    if (!a && !b) { a = maisProximo(f); k = 0; }
    else if (!a) { a = b; b = null; k = 0; }
    else if (!b) k = 0;
    if (!a) return;
    const chave = `${qa}|${qb}|${k.toFixed(3)}|${canvas.width}|${a.width}`;
    if (chave === assinatura) return;
    assinatura = chave;
    pintar(a, 1);
    if (b && k > 0.001) pintar(b, k);
  }

  function desenharReduzido(dt) {
    const qAlvo = quadros[indiceAntes(quadros, f + 0.5)];
    if (qAlvo !== exibido && vivos.has(qAlvo)) { anterior = exibido; exibido = qAlvo; fusao = anterior == null ? 1 : 0; }
    else if (!vivos.has(qAlvo)) { carregador.focar(qAlvo); pedir(qAlvo); }
    if (exibido == null) return;
    fusao = Math.min(1, fusao + dt / 0.45);
    const chave = `r${anterior}|${exibido}|${fusao.toFixed(3)}|${canvas.width}`;
    if (chave === assinatura) return;
    assinatura = chave;
    const de = anterior != null ? vivos.get(anterior) : null, para = vivos.get(exibido);
    if (de && fusao < 1) pintar(de, 1);
    if (para) pintar(para, de && fusao < 1 ? fusao : 1);
  }

  montar();

  return {
    get nivel() { return `${perfil.orientacao}-${perfil.nivel}${perfil.densidade === 'leve' ? '-leve' : ''}`; },
    get perfil() { return perfil; },
    // t da página → posição no filme; fora da intro a mola dá a inércia de vídeo que alcança o scroll
    quadro(t, dt) {
      const alvo = quadroPorTempo(t, manifesto.mapa);
      if (intro || reduz || primeiro) { direcao = alvo >= f ? 1 : -1; f = alvo; v = 0; primeiro = false; }
      else {
        [f, v] = mola(f, v, alvo, 9, dt);
        if (Math.abs(f - alvo) < 0.002 && Math.abs(v) < 0.01) { f = alvo; v = 0; }
        if (Math.abs(v) > 0.05) direcao = Math.sign(v);
      }
      carregador.focar(f, intro ? manifesto.intro : null);
      desenhar(dt);
    },
    // a intro só começa com folga de download: o tempo para baixar o resto cabe no tempo de tocar
    prepararIntro(limite = 6000) {
      intro = true;
      carregador.focar(manifesto.intro[0], manifesto.intro);
      const lista = quadros.filter((q) => q >= manifesto.intro[0] && q <= manifesto.intro[1]);
      const inicio = performance.now();
      return new Promise((resolver) => {
        const conferir = () => {
          let n = 0;
          while (n < lista.length && carregador.tem(lista[n])) n++;
          const restante = lista.length - n;
          const baixar = carregador.taxa > 0 ? (restante * carregador.bytesMedio) / carregador.taxa : Infinity;
          const tocar = (manifesto.intro[1] - (lista[n] ?? manifesto.intro[1])) / manifesto.fps;
          if (restante === 0 || (n >= 10 && vivos.has(lista[0]) && baixar < tocar * 0.85)) return resolver(true);
          if (performance.now() - inicio > limite) { intro = false; return resolver(false); }
          setTimeout(conferir, 90);
        };
        conferir();
      });
    },
    pronto: (q) => vivos.has(quadros[indiceAntes(quadros, q)]),
    fimDaIntro() { intro = false; },
    definirReduzido(r) { reduz = r; exibido = anterior = null; assinatura = ''; },
    redimensionar() {
      const antes = perfil;
      const novo = escolherPerfil(lerAmbiente(), manifesto);
      if (novo.orientacao !== antes.orientacao || novo.nivel > antes.nivel) montar();
      else redimensionar();
    },
    // âncoras dos rótulos já em px CSS, interpoladas entre os quadros que o Blender projetou
    rotulos() {
      const tabela = filme.rotulos;
      if (!tabela) return null;
      const chaves = Object.keys(tabela).map(Number).sort((x, y) => x - y);
      if (!chaves.length || f < chaves[0] - 2 || f > chaves[chaves.length - 1] + 2) return null;
      const i = indiceAntes(chaves, f), j = Math.min(i + 1, chaves.length - 1);
      const k = chaves[j] > chaves[i] ? Math.min(1, Math.max(0, (f - chaves[i]) / (chaves[j] - chaves[i]))) : 0;
      const A = tabela[chaves[i]], B = tabela[chaves[j]], saida = {};
      for (const nome in A) {
        const x = A[nome][0] + ((B[nome]?.[0] ?? A[nome][0]) - A[nome][0]) * k;
        const y = A[nome][1] + ((B[nome]?.[1] ?? A[nome][1]) - A[nome][1]) * k;
        saida[nome] = [(x * corte.iw - corte.sx) * corte.s, ((1 - y) * corte.ih - corte.sy) * corte.s];
      }
      return saida;
    },
  };
}

export async function carregarManifesto(endereco = '/filme/manifesto.json') {
  const r = await fetch(endereco, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`manifesto do filme: HTTP ${r.status}`);
  return r.json();
}
