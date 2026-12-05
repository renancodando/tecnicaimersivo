# RNCWEB · codifica os quadros do Cycles em WebP por nível de tela e escreve o manifesto que o reprodutor do site lê
# uso: python3 producao/filme/codificar.py   (depois de renderizar.py nas duas orientações)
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
SAIDA = os.path.join(RAIZ, 'producao', 'saida')
PUBLICO = os.path.join(RAIZ, 'public', 'filme')
# larguras de arquivo por orientação, do maior para o menor; a qualidade cai um pouco nos níveis de celular antigo
NIVEIS = {'paisagem': (1440, 960, 640), 'retrato': (810, 540, 360)}
QUALIDADE = (82, 80, 76)
# ponto do quadro que o corte de tela preserva: a paisagem guarda o assunto à direita, o retrato o meio-baixo
FOCO = {'paisagem': [0.64, 0.5], 'retrato': [0.5, 0.46]}
INTRO = [1, 112]


def exif():
    e = Image.Exif()
    e[0x013B] = 'RNCWEB'
    e[0x8298] = 'RNCWEB'
    e[0x0131] = 'RNCWEB · filme Cycles'
    return e.tobytes()


def codificar(tarefa):
    origem, destinos = tarefa
    im = Image.open(origem).convert('RGB')
    w, h = im.size
    marca = exif()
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


def main():
    roteiro = json.load(open(os.path.join(SAIDA, 'roteiro.json')))
    orientacoes, tarefas, todos = {}, [], []
    for orientacao in NIVEIS:
        pngs = sorted(glob.glob(os.path.join(SAIDA, 'quadros', orientacao, 'q*.png')))
        if not pngs:
            raise SystemExit(f'RNCWEB · sem quadros de {orientacao}: rode renderizar.py antes')
        todos += pngs
        quadros = [int(re.search(r'q(\d+)\.png$', p).group(1)) for p in pngs]
        largura, altura = Image.open(pngs[0]).size
        rotulos = os.path.join(SAIDA, f'rotulos-{orientacao}.json')
        orientacoes[orientacao] = {'largura': largura, 'altura': altura, 'niveis': sorted(NIVEIS[orientacao]), 'foco': FOCO[orientacao],
                                   'quadros': quadros, 'rotulos': json.load(open(rotulos)) if os.path.exists(rotulos) else {}}
    versao = assinatura(todos)
    destino = os.path.join(PUBLICO, versao)
    for orientacao, dados in orientacoes.items():
        for nivel in NIVEIS[orientacao]:
            os.makedirs(os.path.join(destino, orientacao, str(nivel)), exist_ok=True)
        for q in dados['quadros']:
            origem = os.path.join(SAIDA, 'quadros', orientacao, f'q{q:04d}.png')
            tarefas.append((origem, [(n, os.path.join(destino, orientacao, str(n), f'q{q:04d}.webp'), QUALIDADE[k])
                                     for k, n in enumerate(NIVEIS[orientacao])]))
    with ProcessPoolExecutor() as ex:
        for k, _ in enumerate(ex.map(codificar, tarefas, chunksize=4)):
            if k % 40 == 0:
                print(f'RNCWEB · {k}/{len(tarefas)} quadros codificados', flush=True)
    for velha in os.listdir(PUBLICO) if os.path.isdir(PUBLICO) else []:
        caminho = os.path.join(PUBLICO, velha)
        if os.path.isdir(caminho) and velha != versao:
            shutil.rmtree(caminho)
    pesos = {}
    for orientacao in NIVEIS:
        for nivel in NIVEIS[orientacao]:
            arquivos = glob.glob(os.path.join(destino, orientacao, str(nivel), '*.webp'))
            pesos[f'{orientacao}-{nivel}'] = sum(os.path.getsize(a) for a in arquivos)
    manifesto = {'autor': 'RNCWEB', 'versao': versao, 'base': f'/filme/{versao}/', 'fps': roteiro['fps'], 'mapa': roteiro['mapa'],
                 'intro': INTRO, 'fundo': '#f4e8db', 'orientacoes': orientacoes, 'bytes': pesos}
    json.dump(manifesto, open(os.path.join(PUBLICO, 'manifesto.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    for chave, b in pesos.items():
        print(f'RNCWEB · {chave}: {b / 1048576:.1f} MB')


if __name__ == '__main__':
    main()
