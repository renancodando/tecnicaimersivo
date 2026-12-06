# Ciclo 02 — ato do líquido (R01 → R02) gerado por código

**Situação:** implementado e validado localmente (parcial). **Não publicado no site:** nenhum quadro foi para `public/` e a página ainda não carrega o filme.

## O que entrou

Tudo é gerado por código: geometria por física em numpy e render no Blender 4.2.23 LTS (Cycles, CPU de 4 núcleos, sem GPU).

- Nenhuma foto é usada como ativo, textura, fundo ou HDRI.
- As seis imagens de referência ficaram fora do repositório. Serviram só como alvo de medição (silhueta e cor em pixels) durante o desenvolvimento.

| Arquivo | Papel |
| --- | --- |
| `producao/filme/fisica.py` | Toda a física (lista abaixo). |
| `producao/filme/superficie.py` | Piscina com coroa, cratera e ondas numa malha só. |
| `producao/filme/malhas.py` | Malhas de revolução, gotas com cauda e dedos. |
| `producao/filme/estudio.py` | Fundo marfim, estúdio de faixas calibrado, óleo escuro com absorção de Beer–Lambert, câmera e curva PBR Neutral. |
| `producao/filme/cena.py` | Monta a cena; poses R01 e R02 calibradas. |
| `producao/filme/renderizar.py` | Sequência em quadro-mestre quadrado, a 24 qps pelo relógio da intro do site. |
| `producao/filme/codificar.py` | Corta o mestre em 16:9 e 9:16, gera os WebP por nível e o manifesto. |
| `producao/filme/testar_fisica.py` | Testes das propriedades físicas que as cenas assumem. |

## Física (`fisica.py`)

| Fenômeno | Modelo | Conferido em `testar_fisica.py` |
| --- | --- | --- |
| Gota pendurada | Young–Laplace adimensional, β = gR²ρ/σ = 0,1196 | Resíduo da equação; pescoço fecha |
| Gota solta | Modos de Rayleigh amortecidos; centro balístico | Volume dentro de 3%; ω₂ exato; amortecimento |
| Fio que sobra | Rayleigh–Plateau (k·r = 0,697; λ = 9,02 r; ω = 0,343 √(σ/ρr³)), colar de gotas de 1,89 r. O fio é o rabo do derramamento: desce com a gota e as contas entram na cratera uma a uma | λ; tempo de estrangulamento; volume da conta; queda do colar |
| Impacto | Cratera e ondas anelares de Cauchy–Poisson com dispersão capilar-gravitacional | Profundidade; relaxação; rebote; c_min = 20,63 cm/s |
| Coroa | Lâmina cinemática (Yarin/Roisman); aro de Taylor–Culick com espessura por conservação de massa, h = q / (r·\|∂X/∂τe\|) | Pico lateral 14,3 mm aos 10 ms; desaba sozinha (1,3 mm aos 24 ms); laterais > fundo > frente; determinismo |
| Piscina | Ondulação de Gerstner com a mesma dispersão | Forma e finitude da malha; determinismo |

Resultado: `python3 producao/filme/testar_fisica.py` → **0 falha(s)**, em 28 verificações.

## Calibração contra as referências (sem embutir as fotos)

- **R01, geometria.** Evolução diferencial sobre a projeção em numpy da borda da piscina e do perfil da gota.
- **R02, geometria.** Mesma evolução diferencial para a velocidade, os ângulos e os tempos da coroa e para a câmera. A dinâmica fica presa: o pico precisa cair entre 4 e 12 ms, e a altura aos 24 ms precisa ser menor que 10% do pico. A silhueta só vale se a coroa também cai sozinha a tempo.
- **Luz (renderização inversa).**
  - O Cycles gera o mapa de direções refletidas de cada pixel.
  - O modelo calcula Fresnel (n = 1,47) × faixas paramétricas do estúdio, passa pela curva PBR Neutral e converte para Lab.
  - As faixas são ajustadas contra o tom medido.
  - O estúdio final saiu de um ajuste conjunto: piscina e gota da R01 mais piscina e lâminas da R02, com penalidade se a R01 piorasse.
- **Material.** Absorção 400 (σ_a ≈ 80, 200 e 400 por mm em R, G e B). Lâminas de 50 a 350 µm saem pretas, como nas referências, e a R01 melhorou junto.

## Métricas medidas neste ciclo

Medidas em 1672×941 (render de 836×470, 64 amostras).

- **ΔE76.** Calculado em Lab depois de desfoque gaussiano de 6 px. As caixas de texto, os botões e o menu da referência ficam fora da conta.
- **Silhueta.** Erro médio da borda superior do líquido por coluna de 38 px.

| Pose | ΔE médio | ΔE p90 | Silhueta | Antes no mesmo ciclo |
| --- | --- | --- | --- | --- |
| R01, gota pendurada | **5,04** | 12,34 | 8,1 px | ΔE 9,0 e silhueta 53,5 px no início; 5,12 e 15,26 antes do estúdio conjunto |
| R02, coroa | **19,86** | 46,48 | 19,4 px (topo) | 20,37 e 46,8 com a coroa nova e o estúdio da R01 |

Renders próprios desta versão: `r01-render.webp` e `r02-render.webp`.

## O que ainda não é idêntico

- **R01.** A gota da referência tem reflexos internos e borda mais claros e contrastados. A minha sai mais escura e suave.
- **R02.**
  - **Forma.** A referência é uma onda larga e assimétrica, com lâminas grossas que se enrolam. A coroa física é simétrica em V. A massa escura bate em 85% dos pixels, mas os contornos não.
  - **Piscina.** A referência tem ondas curtas com brilhos acobreados em toda a metade de baixo. A minha é lisa nessa escala. O ajuste de luz sozinho só tirou 0,8 de ΔE, então o que falta é geometria da superfície, não luz.
- **R03 a R06** (celular saindo do líquido, fitas, vista explodida, placa com ferro de solda): não feitos neste ciclo.
- **Sem GPU.** A validação é parcial: não há medida de desempenho no site, porque o filme ainda não está na página.

## Como reproduzir

```bash
python3 producao/filme/testar_fisica.py
```

```bash
blender -b --factory-startup --python producao/filme/cena.py -- --pose R02 --largura 836 --altura 470 --amostras 64 --saida /tmp/r02.png
```

```bash
blender -b --factory-startup --python producao/filme/renderizar.py -- --quadros 1-61 --previa
```
