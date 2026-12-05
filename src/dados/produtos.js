/*! RNCWEB · catálogo demonstrativo — preços e disponibilidade ilustrativos, sem estoque real */
export const AVISO_DEMONSTRATIVO = 'Preços, cores e disponibilidade demonstrativos. Confirme as condições no atendimento.';

// forma: geometria procedural do aparelho (módulo de câmera, cantos, proporção)
const p = (id, marca, nome, condicao, armazenamento, preco, disponivel, forma, cores, specs) => ({
  id, marca, nome, condicao, armazenamento, preco, disponivel, forma, cores, specs,
});

export const produtos = [
  p('ap-15-128', 'Apple', 'iPhone 15', 'Novo', [128, 256], [4299, 4999], true, 'prisma',
    [['Preto', '#1d1c1b'], ['Azul', '#9fb2c2'], ['Rosa', '#e7c9c4']],
    { tela: '6,1″ OLED', chip: 'A16 Bionic', camera: '48 MP + 12 MP', bateria: 'Até 20 h de vídeo' }),
  p('ap-14-128', 'Apple', 'iPhone 14', 'Seminovo', [128], [2899], true, 'prisma',
    [['Meia-noite', '#22252b'], ['Estelar', '#ede6dc']],
    { tela: '6,1″ OLED', chip: 'A15 Bionic', camera: '12 MP + 12 MP', bateria: 'Saúde mínima de 85%' }),
  p('ap-13-128', 'Apple', 'iPhone 13', 'Seminovo', [128, 256], [2299, 2599], false, 'prisma',
    [['Grafite', '#3b3a38'], ['Verde', '#5b6b5c']],
    { tela: '6,1″ OLED', chip: 'A15 Bionic', camera: '12 MP + 12 MP', bateria: 'Saúde mínima de 85%' }),
  p('sa-s24-256', 'Samsung', 'Galaxy S24', 'Novo', [256], [4199], true, 'coluna',
    [['Ônix', '#202021'], ['Âmbar', '#e9d2a7'], ['Violeta', '#b8a7c9']],
    { tela: '6,2″ AMOLED 120 Hz', chip: 'Exynos 2400', camera: '50 MP + 12 MP + 10 MP', bateria: '4.000 mAh' }),
  p('sa-a55-256', 'Samsung', 'Galaxy A55', 'Novo', [128, 256], [1999, 2299], true, 'coluna',
    [['Azul-escuro', '#2b3440'], ['Lilás', '#c7b9d8']],
    { tela: '6,6″ Super AMOLED', chip: 'Exynos 1480', camera: '50 MP + 12 MP + 5 MP', bateria: '5.000 mAh' }),
  p('sa-s23-256', 'Samsung', 'Galaxy S23', 'Seminovo', [256], [2699], true, 'coluna',
    [['Preto', '#1c1c1c'], ['Creme', '#ece3d1']],
    { tela: '6,1″ AMOLED 120 Hz', chip: 'Snapdragon 8 Gen 2', camera: '50 MP + 12 MP + 10 MP', bateria: 'Saúde verificada' }),
  p('mo-e50-256', 'Motorola', 'Edge 50 Fusion', 'Novo', [256], [2099], true, 'placa',
    [['Azul-ártico', '#8fa9b8'], ['Rosa-quartzo', '#d9b8b0']],
    { tela: '6,7″ pOLED 144 Hz', chip: 'Snapdragon 7s Gen 2', camera: '50 MP + 13 MP', bateria: '5.000 mAh' }),
  p('mo-g85-256', 'Motorola', 'Moto G85', 'Novo', [256], [1599], false, 'placa',
    [['Grafite', '#34383a'], ['Verde', '#6f8a7d']],
    { tela: '6,67″ pOLED 120 Hz', chip: 'Snapdragon 6s Gen 3', camera: '50 MP + 8 MP', bateria: '5.000 mAh' }),
  p('xi-n13-256', 'Xiaomi', 'Redmi Note 13 Pro', 'Novo', [256, 512], [2199, 2499], true, 'disco',
    [['Preto', '#151515'], ['Roxo-aurora', '#9b8fb5']],
    { tela: '6,67″ AMOLED 120 Hz', chip: 'Helio G99-Ultra', camera: '200 MP + 8 MP + 2 MP', bateria: '5.000 mAh' }),
  p('xi-14-512', 'Xiaomi', 'Xiaomi 14', 'Seminovo', [512], [3499], true, 'disco',
    [['Preto', '#121212'], ['Jade', '#a7c2b2']],
    { tela: '6,36″ AMOLED 120 Hz', chip: 'Snapdragon 8 Gen 3', camera: '50 MP Leica ×3', bateria: 'Saúde verificada' }),
];

export const marcas = [...new Set(produtos.map((x) => x.marca))];
export const capacidades = [...new Set(produtos.flatMap((x) => x.armazenamento))].sort((a, b) => a - b);
export const precoMinimo = (x) => Math.min(...x.preco);

export function filtrarProdutos(lista, f = {}) {
  const busca = (f.busca || '').trim().toLocaleLowerCase('pt-BR');
  const r = lista.filter((x) =>
    (!busca || `${x.marca} ${x.nome}`.toLocaleLowerCase('pt-BR').includes(busca)) &&
    (!f.marca || x.marca === f.marca) &&
    (!f.condicao || x.condicao === f.condicao) &&
    (!f.armazenamento || x.armazenamento.includes(Number(f.armazenamento))) &&
    (!f.precoMax || precoMinimo(x) <= Number(f.precoMax)) &&
    (!f.disponivel || x.disponivel),
  );
  const ordens = {
    'preco-asc': (a, b) => precoMinimo(a) - precoMinimo(b),
    'preco-desc': (a, b) => precoMinimo(b) - precoMinimo(a),
    nome: (a, b) => a.nome.localeCompare(b.nome, 'pt-BR'),
  };
  return f.ordem && ordens[f.ordem] ? r.sort(ordens[f.ordem]) : r;
}

export const formatarPreco = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
