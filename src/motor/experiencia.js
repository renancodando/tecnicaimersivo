/*! RNCWEB · experiência 3D persistente: uma cena, uma câmera, um universo de matéria do início ao fim */
import * as THREE from 'three';
import { criarAmbiente } from './ambiente.js';
import { criarRig } from './rig.js';
import { criarPiso, Y_PISO } from '../fluido/piso.js';
import { criarMateria } from '../fluido/materia.js';
import { criarRespingos } from '../fluido/respingos.js';
import { criarFitas } from '../fluido/fitas.js';
import { criarMateriais, dissolucao } from '../aparelho/materiais.js';
import { criarCelular, carregarProtagonista, carregarExterior, carregarInterno } from '../aparelho/celular.js';
import { criarVitrine } from '../aparelho/vitrine.js';
import { criarAcessorios } from '../aparelho/acessorios.js';
import { criarFerroDeSolda } from '../aparelho/ferramenta.js';
import { criarRotulos } from '../interface/rotulos.js';
import { estadoDaCena } from '../linha-do-tempo/estados.js';
import { perfilDoDispositivo } from '../nucleo/capacidades.js';
import { nivelInicial, criarGestorDeQualidade, NIVEIS } from '../nucleo/qualidade.js';
import { estadoInterface } from '../nucleo/eventos.js';

export async function criarExperiencia({ canvas, respingos: canvasRespingos, reduzido, aoFalhar }) {
  // sondagem num canvas descartável: o antialiasing do canvas real depende do nível e não muda depois de criado
  const teste = document.createElement('canvas').getContext('webgl2');
  if (!teste) throw new Error('WebGL 2 indisponível');
  const perfil = perfilDoDispositivo(teste);
  teste.getExtension('WEBGL_lose_context')?.loseContext();
  // GPU emulada na CPU trava a página inteira com raymarch: a arte estática entrega mais (?qualidade= força o 3D para testes)
  if (perfil.software && !new URLSearchParams(location.search).has('qualidade')) throw new Error(`renderizador por software (${perfil.gpu})`);
  let qualidade = NIVEIS[nivelInicial(perfil, reduzido)];
  const contexto = canvas.getContext('webgl2', { antialias: qualidade.antialias, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance', stencil: false });
  if (!contexto) throw new Error('WebGL 2 indisponível');

  const renderizador = new THREE.WebGLRenderer({ canvas, context: contexto, alpha: true, premultipliedAlpha: true });
  renderizador.setClearColor(0x000000, 0);
  renderizador.toneMapping = THREE.ACESFilmicToneMapping;
  renderizador.toneMappingExposure = 1.0;
  renderizador.outputColorSpace = THREE.SRGBColorSpace;

  const cena = new THREE.Scene();
  const ambiente = criarAmbiente(renderizador);
  cena.environment = ambiente.texture;
  const luz = new THREE.DirectionalLight(0xffe2c4, 1.4);
  luz.position.set(-3, 6, 5);
  cena.add(luz);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const uniformesComuns = { uTempo: { value: 0 }, uLuzChave: { value: new THREE.Vector3(0.55, 0.62, 0.56).normalize() } };

  const piso = criarPiso(qualidade, uniformesComuns);
  cena.add(piso.malha);
  const materiais = criarMateriais();
  // O fluido tem seu próprio referencial, mesmo sem os GLB.
  const raiz = new THREE.Group();
  const pivo = new THREE.Group();
  raiz.add(pivo);
  cena.add(raiz);
  let celular = null, vitrine = null, rotulos = null, quadros = 0;
  let modelo = 'carregando';
  const rig = criarRig(camera);
  const materia = criarMateria(qualidade, uniformesComuns, piso.uniformes, { rig, elementoLogo: document.querySelector('.assinatura-fluida') });
  cena.add(materia.malha);
  const fitas = criarFitas(uniformesComuns);
  cena.add(fitas.grupo);
  const ferro = criarFerroDeSolda(materiais);
  const acessorios = criarAcessorios();
  pivo.add(acessorios.grupo);
  const splash = reduzido ? null : criarRespingos(canvasRespingos, qualidade);

  let largura = 1, altura = 1, ultimoT = -1, acumulado = 0;
  const gestor = criarGestorDeQualidade(qualidade.nome, (novo) => {
    qualidade = novo;
    materia.definirQualidade(novo);
    piso.definirQualidade(novo);
    celular?.definirQualidade(novo);
    splash?.definirQualidade(novo);
    redimensionar();
  });

  function redimensionar() {
    largura = innerWidth; altura = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, qualidade.dprMax) * gestor.escala;
    renderizador.setPixelRatio(dpr);
    renderizador.setSize(largura, altura, false);
    camera.aspect = largura / altura;
    camera.updateProjectionMatrix();
    rig.redimensionar(largura, altura);
    splash?.redimensionar(largura, altura);
    ultimoT = -1;
  }
  redimensionar();

  let perdido = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdido = true; });
  canvas.addEventListener('webglcontextrestored', () => { perdido = false; redimensionar(); });

  // Cada ativo falha de forma isolada; o primeiro quadro não depende da rede nem do Meshopt.
  const exteriorPronto = carregarExterior();
  exteriorPronto.then((exterior) => {
    vitrine = criarVitrine({ uniformesComuns, exterior });
    cena.add(vitrine.grupo);
    ultimoT = -1;
  }).catch((erro) => console.warn('RNCWEB: vitrine indisponível', erro));

  carregarProtagonista().catch((erro) => {
    console.warn('RNCWEB: usando exterior alternativo para o protagonista', erro);
    return exteriorPronto;
  }).then((exterior) => {
    const aparelho = criarCelular({ materiais, qualidade, uniformesComuns, exterior });
    aparelho.camadas.find((c) => c.nome === 'placa').grupo.add(ferro.grupo);
    pivo.add(aparelho.raiz);
    celular = aparelho;
    rotulos = criarRotulos(celular.camadas);
    modelo = 'pronto';
    ultimoT = -1;
    // Os internos chegam sem bloquear o fluido ou o exterior.
    return carregarInterno().then((pacote) => {
      celular.anexarInterno(pacote);
      ultimoT = -1;
    }).catch((erro) => console.warn('RNCWEB: internos indisponíveis', erro));
  }).catch((erro) => {
    modelo = 'indisponivel';
    console.warn('RNCWEB: aparelho indisponível; mantendo o fluido ativo', erro);
  });

  const pontoAlvo = new THREE.Vector3();
  let escalaAnterior = gestor.escala, reduzidoAgora = reduzido, mouseX = 0, mouseY = 0, mx = 0, my = 0;
  addEventListener('pointermove', (e) => { mouseX = e.clientX / innerWidth - 0.5; mouseY = e.clientY / innerHeight - 0.5; }, { passive: true });

  let falhas = 0;
  return {
    qualidade: () => qualidade.nome,
    modelo: () => modelo,
    quadros: () => quadros,
    vidro: () => splash?.estado ?? null,
    fimDaIntro() { splash?.parar(); },
    definirReduzido(r) { reduzidoAgora = r; if (r) gestor.rebaixarPara('LOW'); },
    redimensionar,
    quadro(t, dt) {
      if (perdido) return;
      // render sob demanda: nas seções de leitura o líquido segue vivo a 24 qps; com efeitos reduzidos, só quando o scroll muda a cena
      const mudou = Math.abs(t - ultimoT) > 1e-4;
      ultimoT = t;
      const leitura = (t > 7.85 && t < 8.95) || (t > 11.85 && t < 14.15);
      const intervalo = reduzidoAgora ? (mudou ? 0 : Infinity) : leitura && !mudou ? 1 / 24 : 0;
      acumulado += dt;
      if (acumulado < intervalo) return;
      dt = Math.min(0.1, acumulado);
      acumulado = 0;
      try {
        if (intervalo === 0) gestor.amostrar(dt);
        if (Math.abs(gestor.escala - escalaAnterior) > 0.05) { escalaAnterior = gestor.escala; redimensionar(); }
        uniformesComuns.uTempo.value += dt * (reduzidoAgora ? 0.3 : 1);
        const e = estadoDaCena(t);
        const k = 1 - Math.exp(-dt * 10);
        mx += (mouseX - mx) * k * 0.5; my += (mouseY - my) * k * 0.5;
        rig.posicionar(raiz, pivo, e.pose, k, reduzidoAgora ? 0 : mx, reduzidoAgora ? 0 : my);
        const yBase = raiz.position.y - 1.6 * raiz.scale.y;
        dissolucao.uYBaixo.value = Math.min(Y_PISO, yBase);
        dissolucao.uYAlto.value = raiz.position.y + 1.7 * raiz.scale.y;
        dissolucao.uSolidez.value = e.solidez;
        if (celular) {
          celular.raiz.visible = e.solidez > 0.001;
          celular.tela.uniforms.uLigada.value = e.telaLigada;
          celular.definirExplosao(e.explode, estadoInterface.peca, e.separacao);
        }
        acessorios.grupo.visible = e.solidez > 0.001;

        const pu = piso.uniformes;
        pu.uAmplitude.value = 1 + e.explosao * (1 - e.formacao) * 0.25;
        pu.uRetracao.value = Math.max(e.retracao, reduzidoAgora ? 0.4 : 0);
        pontoAlvo.copy(raiz.position);
        pu.uBrilhoAnel.value.set(pontoAlvo.x, pontoAlvo.z, e.anel * 0.42, 0.8 * raiz.scale.x);

        materia.atualizar(e, t, raiz, camera);
        fitas.atualizar(e, uniformesComuns.uTempo.value, raiz);
        ferro.atualizar(e, uniformesComuns.uTempo.value);
        vitrine?.atualizar(e, rig);
        acessorios.atualizar(e);
        rotulos?.atualizar(t, camera, largura, altura);
        splash?.atualizar(t, materia.planoLente());
        renderizador.render(cena, camera);
        quadros++;
        falhas = 0;
      } catch (erro) {
        if (++falhas > 3) { console.error('RNCWEB: falha contínua na cena', erro); aoFalhar?.(); }
      }
    },
  };
}
