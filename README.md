<!-- RNCWEB · Assistência Técnica Imersiva -->
# RNCWEB — Assistência Técnica Imersiva

Site de assistência técnica e loja de celulares contado por uma única cena 3D, ligada ao scroll. Uma gota de líquido cai sobre o piso, explode e vira o aparelho. Depois o aparelho se abre peça por peça, mostra a placa, se remonta, vira vitrine, veste os acessórios e termina como o logotipo RNCWEB em líquido.

Tudo é procedural: não há fotos, vídeos, modelos GLTF nem imagens geradas. Aparelho, líquido, piso, reflexos e logotipo saem de código, geometria e shaders GLSL.

## Stack

| Camada | Escolha |
| --- | --- |
| Build | Vite 8 |
| 3D | Three.js 0.187 sobre WebGL2 e GLSL próprio |
| Interface | JavaScript puro em módulos ES e CSS sem framework |
| Testes | `node --test` (unidade) e Playwright (e2e: desktop e iPhone XS Max) |
| Lint | ESLint 10 (configuração flat) |

GSAP e Lenis ficaram de fora de propósito. A cena é uma função pura do tempo `t` (0 → 15), e `t` sai direto da posição do scroll. Uma biblioteca de tween guardaria estado próprio e quebraria a reversibilidade. Um scroll suave sequestrado atrapalharia leitores de tela, o `Tab` e o Safari no iOS. Manter as duas fora também poupa cerca de 40 KB de JS.

## Como rodar

```bash
npm install
```

```bash
npm run dev
```

| Script | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | build de produção em `dist/` |
| `npm run preview` | serve o build |
| `npm run lint` | ESLint em todo o projeto |
| `npm run test` | testes de unidade e depois e2e (o Playwright gera o build e sobe o preview na porta 4173) |
| `npm run test:unidade` | só unidade |
| `npm run test:e2e` | só Playwright |

Parâmetros de URL úteis:

- `?qualidade=low|medium|high|ultra` força um nível de qualidade, inclusive em GPU emulada.
- `?t=6.2` congela a cena num instante. Funciona só em `npm run dev`.

## Dados da empresa

Tudo o que é comercial fica em `src/dados/negocio.js`. Campos vazios aparecem no site como **demonstrativos**; nada é inventado.

```js
whatsapp: '5511999999999',        // DDI + DDD + número, só dígitos
endereco: 'Rua …, 123',
cidade: 'Cidade — UF',
horarios: ['Seg a sex · 9h às 18h'],
redes: [{ nome: 'Instagram', url: 'https://instagram.com/…' }],
dominio: 'https://seudominio.com.br', // com https://
```

- Com `dominio` preenchido, o build gera `<link rel="canonical">` e `sitemap.xml`. Sem domínio, nenhum dos dois é emitido.
- Sem `whatsapp`, os botões montam a mensagem mas avisam que o número ainda não foi configurado.
- Produtos, acessórios e serviços ficam em `src/dados/produtos.js` e `src/dados/servicos.js`. Preços, estoque e avaliações são **exemplos** e aparecem rotulados assim. Não existe pagamento, reserva ou compra simulada como se fosse real: a conversa sempre continua no WhatsApp.
- Não há Schema.org com avaliações ou dados comerciais inventados.

## Arquitetura

```
src/
├─ principal.js          entrada leve: interface, scroll, intro e carregamento do 3D no ocioso
├─ linha-do-tempo/       capítulos (scroll → t), roteiro da intro e poses da cena por instante
├─ motor/                renderer, câmera (rig), ambiente de luz e laço da experiência
├─ fluido/               simulação balística, passo de matéria (SDF), piso, respingos, fitas, logo
├─ aparelho/             celular procedural, materiais com dissolução, vitrine, acessórios, ferro de solda
├─ glsl/                 trechos GLSL compartilhados (ambiente, ruído, líquido, piso)
├─ nucleo/               capacidades do dispositivo, níveis de qualidade, eventos
├─ interface/            navegação, seções, catálogo, comparação, orçamento, diálogo, rótulos 3D
├─ dados/                empresa, produtos, serviços e textos
├─ utilitarios/          matemática e montagem segura do link do WhatsApp
└─ estilos/              CSS da página, componentes e loja
```

### Linha do tempo

- `capitulos.js` converte a posição do scroll em `t` e volta. A conversão é monotônica e invertível, coberta por teste.
- `estados.js` responde `estadoDaCena(t)`: poses do aparelho, explosão das camadas, mergulho na placa, vitrine, acessórios, escultura e logo. É determinístico; o mesmo `t` sempre gera a mesma cena, indo ou voltando.
- A intro de 7 s (gota → explosão → gravidade → formação → solidificação) toca só na primeira visita da sessão e tem botão para pular. Com movimento reduzido ela é dispensada.

### Passo de matéria

O líquido não é malha: é um raymarch de SDF num retângulo de tela recortado pela caixa projetada da matéria.

- A gota com pescoço, a coroa do impacto, o jato, as gotas balísticas com rastro, a forma do celular, a escultura e o logotipo são campos de distância somados com união suave.
- A balística (`simulacao.js`) é fechada, com arrasto e semente fixa. Os impactos no piso saem dela e ondulam o piso no shader.
- O passo escreve `gl_FragDepth`, então o líquido se mistura corretamente com o aparelho em malha.
- O logotipo nasce de texto em canvas → transformada de distância (Felzenszwalb) → textura HalfFloat → extrusão no SDF.

### Celular procedural

Chassi, tela, módulo de câmeras, placa, bateria e blindagens são geometria gerada em código. Cada camada tem rótulo na vista explodida, e os rótulos seguem a projeção 3D real. A dissolução para dentro e para fora do líquido é um uniform por objeto: o programa GLSL é compartilhado, os uniforms são por material.

### Qualidade e queda de nível

- Quatro níveis (`low`, `medium`, `high`, `ultra`) mudam a resolução, os passos de raymarch, a malha do piso e a quantidade de respingos. O nível é escolhido pela GPU e pela memória do aparelho.
- Durante o uso, o FPS medido sobe ou desce o nível com histerese, sem oscilar.
- GPU emulada por software (SwiftShader, llvmpipe) recebe a arte estática em SVG, porque o 3D rodaria a poucos quadros por segundo. Com `?qualidade=` o 3D é forçado mesmo assim.
- Sem WebGL2, com perda de contexto ou com "reduzir efeitos", a página continua completa sobre a arte em SVG.

## Acessibilidade e segurança

- Link de pular para o conteúdo e títulos navegáveis. O menu móvel fecha com `Esc` e devolve o foco ao botão. Comparação e detalhes usam `<dialog>` nativo, que prende o foco sozinho, e o acordeão tem `aria-expanded`.
- Respeita `prefers-reduced-motion` e tem o interruptor "reduzir efeitos".
- Tudo que o usuário digita é sanitizado. O texto é escapado antes de entrar na página, e o link do WhatsApp é montado com `encodeURIComponent` e com filtro de caracteres de controle.
- Sem rastreadores, sem cookies, sem chaves nem segredos no código.

## Resultados medidos

Medições feitas neste contêiner de desenvolvimento, que não tem GPU: o Chromium usa SwiftShader.

**Testes** (dez/2026)

- Unidade: 14 de 14 passando.
- E2e: 32 passando e 2 pulados de propósito. Os pulados são casos só de desktop ou só de toque, desligados no outro projeto.

**Pacote** (gzip)

| Arquivo | Tamanho |
| --- | --- |
| JS crítico | 12 KB |
| CSS | 7 KB |
| Módulo 3D (`experiencia`) | 164 KB, carregado depois do primeiro desenho |
| Transferência inicial | cerca de 290 KB, com as fontes |

**Lighthouse**, caminho padrão (GPU emulada → arte SVG)

| | Desempenho | Acessibilidade | Boas práticas | SEO | FCP | LCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Celular | 100 | 100 | 100 | 100 | 1,4 s | 1,7 s | 0 ms | 0,001 |
| Desktop | 100 | 100 | 100 | 100 | — | 0,6 s | 0 ms | 0,004 |

**Lighthouse**, 3D forçado em GPU emulada (`?qualidade=low`)

- Desempenho: 69 no celular e 60 no desktop.
- O TBT fica em 10,5 s e 21 s porque cada quadro é desenhado pela CPU. Isso não representa um aparelho com GPU real e é o motivo do fallback automático.
- Acessibilidade 97 no celular: o Lighthouse amostrou contraste no meio de uma transição de opacidade.

Ainda falta medir em aparelhos físicos com GPU (iPhone, Android médio, desktop dedicado). Faça isso antes de publicar.

## Limitações conhecidas

- As referências visuais eram renders offline. A cena é renderizada em tempo real e procedural, então chega perto da direção de arte, mas não é idêntica pixel a pixel.
- Em GPUs muito fracas o nível `low` reduz detalhes do líquido e do piso de forma visível.
- Sem `dominio`, o build não gera canonical nem sitemap, por decisão.

## Créditos

Projeto, direção e código: **RNCWEB**. Fontes Jost e Newsreader sob a SIL Open Font License (`public/fontes/LICENCA-OFL.txt`).
