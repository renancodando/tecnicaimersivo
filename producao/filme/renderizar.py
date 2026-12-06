# RNCWEB · renderiza a sequência do filme em quadro-mestre quadrado (o corte 16:9 e o 9:16 saem dele em codificar.py)
# uso: blender -b --factory-startup --python producao/filme/renderizar.py -- --quadros 1-60 [--tamanho 1440] [--amostras 64] [--previa]
# a intro toca a 24 qps pelo relógio: segundo s → tempo narrativo t (ROTEIRO_INTRO, igual ao do site) → tempo físico τ
# (câmera lenta variável, monótona) e câmera interpolada entre as poses de referência
import json
import math
import os
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import cena as C  # noqa: E402  (monta a cena ao importar)
import estudio  # noqa: E402

ARGS = C.ARGS
QPS = 24
ROTEIRO_INTRO = [(0, 0), (0.8, 0.35), (2.0, 1), (2.5, 1.3), (3.8, 2), (5.8, 2.65), (7.0, 3)]
# (segundo, τ em s): pendurada → rompe → toca → coroa no auge (R02) → coroa desaba
_, _, _, TAU_R01 = C.enquadramento('R01')
_, _, _, TAU_R02 = C.enquadramento('R02')
CHAVES_TAU = [(0.0, TAU_R01), (0.8, C.T_CORTE), (1.25, 0.0), (2.0, TAU_R02), (2.5, 0.014)]
# a câmera segue a gota caindo: fica na R01 até o rompimento e chega à R02 no auge da coroa
CHAVES_CAMERA = [(0.0, 'R01'), (0.8, 'R01'), (2.0, 'R02'), (2.5, 'R02')]


def tempo_narrativo(s):
    for (s0, t0), (s1, t1) in zip(ROTEIRO_INTRO, ROTEIRO_INTRO[1:]):
        if s <= s1:
            return t0 + (t1 - t0) * (s - s0) / (s1 - s0)
    return ROTEIRO_INTRO[-1][1]


def monotona(xs, ys):
    """interpolação cúbica monótona (Fritsch–Carlson): τ(s) sem voltar no tempo nem passar das chaves"""
    xs, ys = np.asarray(xs, float), np.asarray(ys, float)
    d = np.diff(ys) / np.diff(xs)
    m = np.r_[d[0], 0.5 * (d[:-1] + d[1:]), d[-1]]
    for k in range(len(d)):
        if d[k] == 0:
            m[k] = m[k + 1] = 0
        else:
            a, b = m[k] / d[k], m[k + 1] / d[k]
            h = math.hypot(a, b)
            if h > 3:
                m[k], m[k + 1] = 3 * a / h * d[k], 3 * b / h * d[k]

    def f(x):
        k = int(np.clip(np.searchsorted(xs, x) - 1, 0, len(d) - 1))
        hk = xs[k + 1] - xs[k]
        u = (x - xs[k]) / hk
        return (ys[k] * (2 * u**3 - 3 * u**2 + 1) + m[k] * hk * (u**3 - 2 * u**2 + u)
                + ys[k + 1] * (-2 * u**3 + 3 * u**2) + m[k + 1] * hk * (u**3 - u**2))
    return f


tau_de = monotona(*zip(*CHAVES_TAU))
POSES = {n: C.enquadramento(n) for n in {'R01', 'R02'}}


def camera_em(s):
    for (s0, a), (s1, b) in zip(CHAVES_CAMERA, CHAVES_CAMERA[1:]):
        if s <= s1:
            u = 0.0 if s1 == s0 else (s - s0) / (s1 - s0)
            u = u * u * (3 - 2 * u)
            pa, aa, la, _ = POSES[a]
            pb, ab, lb, _ = POSES[b]
            mix = lambda x, y: tuple(x[i] + (y[i] - x[i]) * u for i in range(3))  # noqa: E731
            # a lente interpola em ângulo de visão, não em milímetros: o zoom anda em ritmo constante na tela
            fa, fb = math.atan(18 / la), math.atan(18 / lb)
            return mix(pa, pb), mix(aa, ab), 18 / math.tan(fa + (fb - fa) * u)
    pa, aa, la, _ = POSES[CHAVES_CAMERA[-1][1]]
    return pa, aa, la


def quadros_pedidos():
    lista = []
    for trecho in C.arg('--quadros', '1-60').split(','):
        faixa, _, passo = trecho.partition(':')
        a, _, b = faixa.partition('-')
        lista += list(range(int(a), int(b or a) + 1, int(passo or 1)))
    return lista


if __name__ == '__main__':
    previa = '--previa' in ARGS
    lado = C.arg('--tamanho', 480 if previa else 1440, int)
    estudio.configurar(C.cena, lado, lado, amostras=C.arg('--amostras', 16 if previa else 64, int), ruido=0.05 if previa else 0.02)
    pasta = os.path.abspath(os.path.join(AQUI, '..', 'saida', 'previa' if previa else 'quadros', 'mestre'))
    os.makedirs(pasta, exist_ok=True)
    cam = estudio.camera(C.cena, (0, -20, 0), (0, 0, 0))
    mapa = {}
    for q in quadros_pedidos():
        s = (q - 1) / QPS
        tau = float(tau_de(min(s, CHAVES_TAU[-1][0])))
        pos, alvo, lente = camera_em(s)
        cam.location = pos
        cam.rotation_quaternion = (estudio.Vector(alvo) - estudio.Vector(pos)).to_track_quat('-Z', 'Y')
        cam.data.lens = lente
        C.atualizar(tau)
        mapa[q] = {'s': round(s, 4), 't': round(tempo_narrativo(s), 4), 'tau_ms': round(tau * 1e3, 4)}
        destino = os.path.join(pasta, f'q{q:04d}.png')
        if os.path.exists(destino) and '--refazer' not in ARGS:
            continue
        C.cena.render.filepath = destino
        import bpy
        bpy.ops.render.render(write_still=True)
        print(f'RNCWEB · quadro {q}: s = {s:.3f} · t = {mapa[q]["t"]:.3f} · τ = {tau * 1e3:.3f} ms', flush=True)
    arquivo = os.path.join(pasta, 'mapa.json')
    antigo = json.load(open(arquivo)) if os.path.exists(arquivo) else {}
    antigo.update({str(k): v for k, v in mapa.items()})
    json.dump(antigo, open(arquivo, 'w'), indent=0)
