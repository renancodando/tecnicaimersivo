# RNCWEB · corta o quadro-mestre quadrado em paisagem 16:9 e retrato 9:16, codifica em WebP por nível de tela e escreve o manifesto do reprodutor
# uso: python3 producao/filme/codificar.py   (depois de renderizar.py)
import glob
import hashlib
import json
import os
import re
import shutil
from concurrent.futures import ProcessPoolExecutor

from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..'))
MESTRE = os.path.join(RAIZ, 'producao', 'saida', 'quadros', 'mestre')
PUBLICO = os.path.join(RAIZ, 'public', 'filme')
# larguras de arquivo por orientação, do maior para o menor; a qualidade cai um pouco nos níveis de celular antigo
NIVEIS = {'paisagem': (1440, 960, 640), 'retrato': (810, 540, 360)}
QUALIDADE = (82, 80, 76)
PROPORCAO = {'paisagem': 16 / 9, 'retrato': 9 / 16}
# onde o corte cai dentro do mestre: a paisagem no meio da altura é exatamente o enquadramento calibrado das poses
# (sensor encaixado na largura, então a faixa central do quadrado é o quadro 16:9); o retrato fica no meio da largura
CENTRO = {'paisagem': (0.5, 0.5), 'retrato': (0.5, 0.5)}
# ponto que o reprodutor preserva quando a tela corta o quadro de novo (cover); o ato do líquido tem o assunto no centro
FOCO = {'paisagem': [0.5, 0.5], 'retrato': [0.5, 0.46]}
TEMPO_FIM_INTRO = 3.0


def janela(lado, orientacao):
    cx, cy = CENTRO[orientacao]
    if PROPORCAO[orientacao] >= 1:
        w, h = lado, round(lado / PROPORCAO[orientacao])
    else:
        w, h = round(lado * PROPORCAO[orientacao]), lado
    return round((lado - w) * cx), round((lado - h) * cy), w, h


def exif():
    e = Image.Exif()
    e[0x013B] = 'RNCWEB'
    e[0x8298] = 'RNCWEB'
    e[0x0131] = 'RNCWEB · filme Cycles'
    return e.tobytes()


def codificar(tarefa):
    origem, cortes = tarefa
    mestre = Image.open(origem).convert('RGB')
    marca = exif()
    for (x0, y0, w, h), destinos in cortes:
        im = mestre.crop((x0, y0, x0 + w, y0 + h))
        for largura, caminho, q in destinos:
            alvo = im if largura == w else im.resize((largura, round(h * largura / w)), Image.LANCZOS)
            alvo.save(caminho, 'WEBP', quality=q, method=6, exif=marca)
    return origem


def assinatura(arquivos):
    h = hashlib.sha1()
    for a in arquivos:
        with open(a, 'rb') as f:
            h.update(f.read())
    return h.hexdigest()[:10]


def rotulos_no_corte(tabela, lado, corte):
    # âncoras do Blender vêm normalizadas no mestre com y para cima; passam para o quadro cortado no mesmo formato
    x0, y0, w, h = corte
    base = lado - y0 - h
    return {q: {n: [round((x * lado - x0) / w, 4), round((y * lado - base) / h, 4)] for n, (x, y) in nomes.items()}
            for q, nomes in tabela.items()}


def main():
    pngs = sorted(glob.glob(os.path.join(MESTRE, 'q*.png')))
    if not pngs:
        raise SystemExit('RNCWEB · sem quadros-mestre: rode renderizar.py antes')
    linha = json.load(open(os.path.join(MESTRE, 'mapa.json')))
    quadros = [int(re.search(r'q(\d+)\.png$', p).group(1)) for p in pngs]
    faltando = [q for q in quadros if str(q) not in linha]
    if faltando:
        raise SystemExit(f'RNCWEB · quadros sem tempo no mapa.json: {faltando[:5]}')
    lado, altura = Image.open(pngs[0]).size
    if lado != altura:
        raise SystemExit(f'RNCWEB · o mestre precisa ser quadrado, veio {lado}×{altura}')
    a, b = quadros[0], quadros[-1]
    qps = round((b - a) / (linha[str(b)]['s'] - linha[str(a)]['s'])) if b > a else 24
    mapa = [[linha[str(q)]['t'], q] for q in quadros]
    intro = [a, max(q for q in quadros if linha[str(q)]['t'] <= TEMPO_FIM_INTRO + 1e-9)]
    arquivo_rotulos = os.path.join(MESTRE, 'rotulos.json')
    rotulos = json.load(open(arquivo_rotulos)) if os.path.exists(arquivo_rotulos) else {}

    versao = assinatura(pngs)
    destino = os.path.join(PUBLICO, versao)
    orientacoes, cortes = {}, {}
    for orientacao, niveis in NIVEIS.items():
        corte = cortes[orientacao] = janela(lado, orientacao)
        if niveis[0] > corte[2]:
            raise SystemExit(f'RNCWEB · {orientacao} pede {niveis[0]} px de largura e o corte do mestre tem {corte[2]}')
        orientacoes[orientacao] = {'largura': niveis[0], 'altura': round(corte[3] * niveis[0] / corte[2]), 'niveis': sorted(niveis),
                                   'foco': FOCO[orientacao], 'quadros': quadros, 'rotulos': rotulos_no_corte(rotulos, lado, corte)}
        for nivel in niveis:
            os.makedirs(os.path.join(destino, orientacao, str(nivel)), exist_ok=True)
    tarefas = [(p, [(cortes[o], [(n, os.path.join(destino, o, str(n), f'q{q:04d}.webp'), QUALIDADE[k]) for k, n in enumerate(NIVEIS[o])])
                    for o in NIVEIS]) for p, q in zip(pngs, quadros)]
    with ProcessPoolExecutor() as ex:
        for k, _ in enumerate(ex.map(codificar, tarefas, chunksize=4)):
            if k % 40 == 0:
                print(f'RNCWEB · {k}/{len(tarefas)} quadros codificados', flush=True)
    for velha in os.listdir(PUBLICO):
        caminho = os.path.join(PUBLICO, velha)
        if os.path.isdir(caminho) and velha != versao:
            shutil.rmtree(caminho)
    pesos = {f'{o}-{n}': sum(os.path.getsize(x) for x in glob.glob(os.path.join(destino, o, str(n), '*.webp')))
             for o in NIVEIS for n in NIVEIS[o]}
    manifesto = {'autor': 'RNCWEB', 'versao': versao, 'base': f'/filme/{versao}/', 'fps': qps, 'mapa': mapa,
                 'intro': intro, 'fundo': '#f4e8db', 'orientacoes': orientacoes, 'bytes': pesos}
    json.dump(manifesto, open(os.path.join(PUBLICO, 'manifesto.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    for chave, n in pesos.items():
        print(f'RNCWEB · {chave}: {n / 1048576:.1f} MB')


if __name__ == '__main__':
    main()
