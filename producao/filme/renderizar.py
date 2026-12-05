# RNCWEB · renderiza quadros do filme por orientação, retomável, e projeta as âncoras dos rótulos na tela
# uso: blender -b producao/saida/filme.blend --python producao/filme/renderizar.py -- --orientacao paisagem --quadros 1-112:1,113-330:2 [--previa]
import json
import os
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.append(AQUI)
import estudio  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def arg(nome, padrao):
    return ARGS[ARGS.index(nome) + 1] if nome in ARGS else padrao


ORIENTACAO = arg('--orientacao', 'paisagem')
PREVIA = '--previa' in ARGS
REFAZER = '--refazer' in ARGS
TAMANHOS = {'paisagem': (1440, 810), 'retrato': (810, 1440)}
SAIDA = os.path.abspath(os.path.join(AQUI, '..', 'saida'))
PASTA = os.path.join(SAIDA, arg('--pasta', 'previa' if PREVIA else 'quadros'), ORIENTACAO)
os.makedirs(PASTA, exist_ok=True)

quadros = []
for trecho in arg('--quadros', '1-330:1').split(','):
    faixa, _, passo = trecho.partition(':')
    a, _, b = faixa.partition('-')
    quadros += list(range(int(a), int(b or a) + 1, int(passo or 1)))

cena = bpy.context.scene
camera = bpy.data.objects[f'camera_{ORIENTACAO}']
cena.camera = camera
largura, altura = TAMANHOS[ORIENTACAO]
if PREVIA:
    divisor = int(arg('--divisor', '3'))
    estudio.configurar(cena, largura // divisor, altura // divisor, amostras=12, limiar=0.08)
    cena.render.use_motion_blur = False
else:
    estudio.configurar(cena, largura, altura, amostras=int(arg('--amostras', '40')), limiar=float(arg('--limiar', '0.03')))

ancoras = {o.name.removeprefix('ancora_'): o for o in bpy.data.objects if o.name.startswith('ancora_') and o.name != 'ancora_soc'}
arquivo_rotulos = os.path.join(SAIDA, f'rotulos-{ORIENTACAO}.json')
rotulos = json.load(open(arquivo_rotulos)) if os.path.exists(arquivo_rotulos) else {}
# rótulos em todo quadro da explosão, renderizado ou não: o site interpola entre eles e a seta não pode pular
for q in range(128, 181):
    cena.frame_set(q)
    rotulos[str(q)] = {n: [round(v, 4) for v in world_to_camera_view(cena, camera, o.matrix_world.translation)[:2]] for n, o in ancoras.items()}
json.dump(rotulos, open(arquivo_rotulos, 'w'))
for q in quadros:
    destino = os.path.join(PASTA, f'q{q:04d}.png')
    if os.path.exists(destino) and not REFAZER:
        continue
    cena.frame_set(q)
    cena.render.filepath = destino
    bpy.ops.render.render(write_still=True)
    print(f'RNCWEB · quadro {q} ({ORIENTACAO})', flush=True)
