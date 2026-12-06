# RNCWEB · geometria dos atos do celular sem bpy: cortinas presas às bordas do aparelho (R03) e fitas do redemoinho (R04),
# montadas a partir dos parâmetros calibrados. A calibração e o render chamam as mesmas funções, então o que foi medido é
# o que vai para o Cycles. Cena em mm; a física (drenagem, fitas) fica em cgs
import numpy as np

import drenagem
import fitas

MEIO = np.array([36.0, 75.0, 4.0])  # meia largura, meia altura e meia espessura do aparelho (mm)


def _horiz(v):
    v = np.array([v[0], v[1], 0.0])
    return v / np.linalg.norm(v)


def cortina(centro, R, lado, p, h_borda, n=48, m=28):
    """cortina de Bézier presa à borda lateral (lado −1 esquerda, +1 direita) do aparelho com centro `centro` (mm) e eixos
    nas colunas de R; o pé fica no banho. p: ya, yb (trecho da borda, mm), da, db (afastamento do pé), sa, sb (deslize do
    pé ao longo do aparelho), bojo_fora, bojo_cima (mm), u_furo, v_furo (0–1), idade_furo (s).
    Devolve a Cortina, a linha média (mm), a espessura (cm) e o instante do furo"""
    ya, yb, da, db, sa, sb, bo, bu, u0, v0, idade = p
    y = np.linspace(min(ya, yb), max(ya, yb), n)
    topo = centro + lado * MEIO[0] * R[:, 0] + y[:, None] * R[:, 1]
    fora, ao_longo = _horiz(lado * R[:, 0]), _horiz(R[:, 1])
    s = np.linspace(0, 1, n)[:, None]
    pe = topo * [1, 1, 0] + ((1 - s) * da + s * db) * fora + ((1 - s) * sa + s * sb) * ao_longo
    bojo = (bo * fora + bu * np.array([0, 0, 1.0])) * np.ones((n, 1))
    c = drenagem.Cortina(n=n, m=m, furos=[(u0, v0, 0.0)])
    P, h = c.forma(topo / 10, pe / 10, bojo / 10, np.full(n, h_borda))
    return c, P * 10, h, idade


def vivo(c, P, h, idade):
    """máscara dos pontos que o furo ainda não comeu (mesma regra de Cortina.pecas, em mm)"""
    u0, v0, _ = c.furos[0]
    i, j = int(round(u0 * (c.n - 1))), int(round(v0 * (c.m - 1)))
    raio, _ = drenagem.raio_do_furo(idade, h[i, j])
    return np.linalg.norm(P - P[i, j], axis=-1) > 10 * float(raio)


def cortina_pecas(c, P, h, idade, idade_bordas=None):
    """peças (V, F) em mm: lâmina com espessura, furo aberto com aro e, com `idade_bordas`, aros nas beiradas soltas"""
    pecas = c.pecas(P / 10, h, idade, idade_bordas=idade_bordas)
    return [(V * 10, F) for V, F in pecas]


def fita(pf):
    """Fita calibrada (cgs) a partir do dicionário salvo pela calibração"""
    v = fitas.Vortice(pf['gamma'], pf['alfa'], pf['w0'], pf['raio_nucleo'], origem=(pf['ax'], pf['ay'], 0.0), inclinacao=(pf['tx'], pf['ty']))
    return fitas.Fita(v, pf['r0'], pf['th0'], pf['z0'], pf['vazao'], pf['achatamento'], pf['giro'])
