# RNCWEB · filme, ato do líquido: gota presa ao fio → rompimento → queda → cratera e coroa → ondas, tudo recalculado pela
# física a cada quadro (fisica.py) e escrito nas malhas; o resto do filme (aparelho) entra nas próximas cenas
# uso: blender -b --factory-startup --python producao/filme/cena.py -- --pose R01 --saida /caminho/r01.png [--largura 960]
import json
import math
import os
import sys

import bpy
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import estudio  # noqa: E402
import fisica  # noqa: E402
import malhas  # noqa: E402
from superficie import Superficie  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def arg(nome, padrao, tipo=str):
    return tipo(ARGS[ARGS.index(nome) + 1]) if nome in ARGS else padrao


ESCALA = 10.0  # 1 cm físico = 10 unidades de cena (a gota tem 1,5 mm: é macro)
V0 = 200.0  # a gota puxa o fio a 2 m/s, como no fim de um derramamento
T_ESTRANGULA = -0.0015
T_CORTE = -0.0010
RAIO_FIO = fisica.RAIO_GOTA * 13 / 126
ALTURA_FIO = 1.2
# ondulação de fundo, cm físicos: (amplitude, comprimento, direção°, fase). Saiu de evolução diferencial contra a borda
# superior da piscina medida na R01 (calibrar_r01.py, erro médio 8,3 px em 1672×941): câmera num cavado, cristas
# próximas subindo dos dois lados, horizonte logo abaixo do quadro
ONDULACAO = [(0.1231, 4.387, 59.97, 4.763), (0.16, 3.467, 0.57, 2.893), (0.0506, 2.983, 45.48, 1.911)]
Q_GERSTNER = 0.45

# enquadramento medido na referência (fração da altura, de cima): horizonte da piscina e centro do bulbo da gota
POSES = {
    'R01': {'camera': ((0.0, -23.3, 0.0), (0.0, 0.0, 1.87)), 'lente': 85.0, 'folga': 0.356, 'horizonte': 1.0203, 'gota': 290 / 941},
    # R02 saiu de evolução diferencial contra a abertura da coroa e o topo do líquido medidos (ajuste_r02, erro 36 px)
    'R02': {'tau': 0.00389, 'distancia': 12.371, 'altura': 3.293, 'inclinacao': 5.782, 'lente': 22.63},
}

ESTUDIO = {'mundo': {}, 'luzes': {}, 'material': {}}

cena = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
estudio.configurar(cena, arg('--largura', 960, int), arg('--altura', 540, int), arg('--amostras', 64, int))
# ajustes de estúdio por linha de comando (JSON), para varrer luz e material contra a referência sem editar o código
estudio.mundo(cena, **{**estudio.AMBIENTE, **ESTUDIO['mundo'], **json.loads(arg('--mundo', '{}'))})
luzes = estudio.iluminar(cena, {**ESTUDIO['luzes'], **json.loads(arg('--luzes', '{}'))})
LIQUIDO = estudio.material_liquido(**{**ESTUDIO['material'], **json.loads(arg('--material', '{}'))})
estudio.fundo_da_piscina(cena)

coroa = fisica.Coroa(**{**fisica.COROA_FILME, **json.loads(arg('--coroa', '{}'))})
impacto = fisica.OndasAnelares(0.12, profundidade=0.2)
if '--ondulacao' in ARGS:
    ONDULACAO = [tuple(c) for c in json.loads(arg('--ondulacao', '[]'))]
Q_GERSTNER = arg('--q', Q_GERSTNER, float)
POSES[arg('--pose', 'R01')].update(json.loads(arg('--pose-ajustes', '{}')))
sup = Superficie(n_theta=arg('--azimutes', 720, int), r_longe=60.0, componentes=ONDULACAO, coroa=coroa, q=Q_GERSTNER,
                 ondas=[(impacto, 0.0, (0.0, 0.0))])
liquido = malhas.grade('liquido', sup.vertices(-1.0) * ESCALA, LIQUIDO)
gota = malhas.Revolucao('gota', 220, 128, LIQUIDO)
fio = malhas.Revolucao('fio', 480, 40, LIQUIDO)
respingos = malhas.Livre('respingos', LIQUIDO)
Z0 = float(sup.altura(np.zeros(1), np.zeros(1), 0.0)[2][0])  # nível da piscina sob a gota no instante do toque


def apice(tau):
    return Z0 - V0 * tau - 0.5 * fisica.G * tau * tau


_corte = {}


def _no_corte():
    """perfil no instante do rompimento, dividido no pescoço: bulbo (vira gota livre) e fio (recua)"""
    if not _corte:
        z, r = fisica.perfil_gota(fisica.RAIO_GOTA, RAIO_FIO, ALTURA_FIO, estrangula=1.0)
        meio = (z > 1.5 * fisica.RAIO_GOTA) & (z < 3.2 * fisica.RAIO_GOTA)
        k = int(np.flatnonzero(meio)[np.argmin(r[meio])])
        rb = r[:k + 1].copy()
        rb[-1] = 0.0
        zc = apice(T_CORTE)
        _corte['livre'] = fisica.GotaLivre(z[:k + 1], rb, zc, v0=-V0 - fisica.G * T_CORTE)
        _corte['fio'] = fisica.FioRompendo(z[k:] + zc, r[k:].copy(), v_base=V0 + fisica.G * T_CORTE)
    return _corte['livre'], _corte['fio']


def _abaixo_da_piscina(tau):
    def recorte(V):
        x, y = V[:, 0] / ESCALA, V[:, 1] / ESCALA
        h = sup.altura(x, y, tau)[2] * ESCALA
        V[:, 2] = np.maximum(V[:, 2], h - 0.004)
        return V
    return recorte


def atualizar(tau):
    """estado completo do líquido no tempo físico tau (s; 0 = toque da gota na piscina)"""
    malhas.mover(liquido, sup.vertices(tau, tau if tau > 0 else None), ESCALA)
    if tau < T_CORTE:
        e = float(fisica.suave(T_ESTRANGULA, T_CORTE, np.array(tau)))
        z, r = fisica.perfil_gota(fisica.RAIO_GOTA, RAIO_FIO, ALTURA_FIO, estrangula=e)
        gota.atualizar(z + apice(tau), r, escala=ESCALA)
        fio.esconder()
    else:
        livre, resto = _no_corte()
        t = tau - T_CORTE
        rho = livre.forma(t)
        th = livre.theta
        s = livre.centro(t) + rho * np.cos(th)
        rr = rho * np.sin(th)
        if s.max() < Z0 - 0.3:
            gota.esconder()
        else:
            gota.atualizar(s[::-1], rr[::-1], escala=ESCALA, recorte=_abaixo_da_piscina(tau))
        # o fio que sobrou recolhe e se parte em contas (Rayleigh–Plateau)
        if t < resto.t_quebra:
            fio.atualizar(*resto.perfil(t), escala=ESCALA)
        else:
            fio.esconder()
    pecas = []
    if tau >= T_CORTE:
        for c, raio in _no_corte()[1].gotas(tau - T_CORTE):
            # conta que encosta na piscina (ou no fundo da cratera) coalesce e some
            if c[2] - raio < sup.altura(c[:1], c[1:2], tau)[2][0]:
                continue
            pecas.append(malhas.gota_com_cauda(c, np.array([0.0, 0.0, -1.0]), raio, 0.0, n=24, n_phi=20))
    if tau > 0:
        dedos, gotas = coroa.dedos(tau)
        z0 = Z0
        for b, p, rb, rp in dedos:
            pecas.append(malhas.dedo(b + [0, 0, z0], p + [0, 0, z0], rb, rp))
        for c, d, raio, cauda in gotas:
            pecas.append(malhas.gota_com_cauda(c + [0, 0, z0], d, raio, cauda))
    respingos.atualizar(pecas, ESCALA)


def acima_da_piscina(pos, alvo, tau, folga, raio=2.0):
    """a câmera nunca fica dentro do líquido: sobe até `folga` acima da crista mais alta em volta dela; o alvo sobe junto"""
    x, y = np.meshgrid(np.linspace(-raio, raio, 41) + pos[0], np.linspace(-raio, raio, 41) + pos[1])
    dx, dy, dz = sup.altura(x.ravel() / ESCALA, y.ravel() / ESCALA, tau)
    topo = float(dz.max()) * ESCALA + folga
    return (pos[0], pos[1], pos[2] + topo), (alvo[0], alvo[1], alvo[2] + topo)


def resolver_r01(p, aspecto=1672 / 941):
    """o horizonte medido dá a inclinação da câmera; a posição do bulbo no quadro dá a altura da gota e, pela queda
    (z = Z0 − V0·τ − g τ²/2), o instante τ da pose"""
    meia = math.atan(18.0 / p['lente'] / aspecto)
    incl = math.atan((2 * p['horizonte'] - 1) * math.tan(meia))
    pos, _ = acima_da_piscina(p['camera'][0], p['camera'][1], -0.0013, p['folga'])
    d = -pos[1]
    elev = incl + math.atan((1 - 2 * p['gota']) * math.tan(meia))
    centro = pos[2] + d * math.tan(elev)
    apice_alvo = (centro - 0.94 * fisica.RAIO_GOTA * ESCALA) / ESCALA
    a, b, c = -0.5 * fisica.G, -V0, Z0 - apice_alvo
    tau = (-b - math.sqrt(b * b - 4 * a * c)) / (2 * a)
    alvo = (0.0, 0.0, pos[2] + d * math.tan(incl))
    return pos, alvo, tau


def enquadramento(nome):
    """(posição, alvo, lente, τ) da pose, sem mexer na cena"""
    p = POSES[nome]
    if nome == 'R01':
        pos, alvo, tau = resolver_r01(p)
    elif 'distancia' in p:
        # câmera no eixo −y a `altura` acima do nível da piscina no ponto do impacto, inclinada para cima
        tau = p['tau']
        pos = (0.0, -p['distancia'], Z0 * ESCALA + p['altura'])
        alvo = (0.0, 0.0, pos[2] + p['distancia'] * math.tan(math.radians(p['inclinacao'])))
    else:
        tau = p['tau']
        pos, alvo = acima_da_piscina(*p['camera'], tau, p['folga'])
    return pos, alvo, p['lente'], tau


def posar(nome):
    pos, alvo, lente, tau = enquadramento(nome)
    estudio.camera(cena, pos, alvo, lente=lente)
    atualizar(tau)
    print('RNCWEB · pose', nome, 'τ =', round(tau * 1e3, 3), 'ms')
    print('RNCWEB · câmera', [round(v, 3) for v in pos])


if __name__ == '__main__':
    pose = arg('--pose', 'R01')
    posar(pose)
    saida = arg('--saida', os.path.join(AQUI, '..', 'saida', f'pose-{pose}.png'))
    if '--blend' in ARGS:
        bpy.ops.wm.save_as_mainfile(filepath=arg('--blend', ''))
        if '--so-blend' in ARGS:
            sys.exit(0)
    if '--recorte' in ARGS:
        x0, y0, x1, y1 = (float(v) for v in arg('--recorte', '0,0,1,1').split(','))
        r = cena.render
        r.use_border, r.use_crop_to_border = True, True
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
    cena.render.filepath = saida
    bpy.ops.render.render(write_still=True)
    print('RNCWEB · pose', pose, 'em', saida)
