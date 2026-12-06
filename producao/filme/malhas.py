# RNCWEB · malhas do filme a partir dos arrays da física: grade polar estanque, sólidos de revolução com topologia fixa
# (só os vértices mudam por quadro) e uma malha livre para dedos e gotas, que nascem e somem
import numpy as np

import bpy


def faces_grade(n_theta, n_s):
    i = np.arange(n_theta)[:, None]
    j = np.arange(n_s - 1)[None, :]
    a = i * n_s + j
    d = ((i + 1) % n_theta) * n_s + j
    return np.stack([a, a + 1, d + 1, d], -1).reshape(-1, 4)


def _objeto(nome, V, F, material):
    me = bpy.data.meshes.new(nome)
    me.from_pydata(np.asarray(V, float).reshape(-1, 3).tolist(), [], F if isinstance(F, list) else np.asarray(F).tolist())
    me.shade_smooth()
    if material is not None:
        me.materials.append(material)
    o = bpy.data.objects.new(nome, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def mover(obj, V, escala=1.0):
    me = obj.data
    me.vertices.foreach_set('co', (np.asarray(V, np.float32) * escala).ravel())
    me.update()


def grade(nome, V, material):
    n_theta, n_s = V.shape[:2]
    return _objeto(nome, V, faces_grade(n_theta, n_s), material)


def perfil_uniforme(s, r, n):
    """reamostra o perfil (s ao longo do eixo, r) por comprimento de arco: topologia fixa entre quadros"""
    d = np.hypot(np.diff(s), np.diff(r))
    c = np.concatenate([[0.0], np.cumsum(d)])
    u = np.linspace(0.0, c[-1], n)
    return np.interp(u, c, s), np.interp(u, c, r)


def _base(eixo):
    e = np.asarray(eixo, float)
    e = e / np.linalg.norm(e)
    a = np.array([1.0, 0.0, 0.0]) if abs(e[0]) < 0.9 else np.array([0.0, 1.0, 0.0])
    u = np.cross(e, a)
    u /= np.linalg.norm(u)
    return e, u, np.cross(e, u)


def revolucao(s, r, origem=(0, 0, 0), eixo=(0, 0, 1), n_phi=96):
    """sólido fechado de revolução: perfil com r = 0 nas pontas (polos); normais para fora"""
    e, u, v = _base(eixo)
    phi = np.linspace(0, 2 * np.pi, n_phi, endpoint=False)
    anel = np.cos(phi)[:, None] * u + np.sin(phi)[:, None] * v
    o = np.asarray(origem, float)
    meio = o + s[1:-1, None, None] * e + r[1:-1, None, None] * anel[None]
    V = np.concatenate([(o + s[0] * e)[None], meio.reshape(-1, 3), (o + s[-1] * e)[None]])
    return V


def faces_revolucao(n_perfil, n_phi):
    k = n_perfil - 2
    F = []
    i = np.arange(n_phi)
    j = (i + 1) % n_phi
    F += [[0, 1 + j[q], 1 + i[q]] for q in range(n_phi)]
    for a in range(k - 1):
        b0, b1 = 1 + a * n_phi, 1 + (a + 1) * n_phi
        F += [[b0 + i[q], b0 + j[q], b1 + j[q], b1 + i[q]] for q in range(n_phi)]
    topo = 1 + k * n_phi
    b0 = 1 + (k - 1) * n_phi
    F += [[b0 + i[q], b0 + j[q], topo] for q in range(n_phi)]
    return F


class Revolucao:
    """objeto de revolução com topologia fixa: perfil reamostrado sempre com n pontos"""

    def __init__(self, nome, n, n_phi, material):
        self.n, self.n_phi = n, n_phi
        V = revolucao(np.linspace(0, 1, n), np.r_[0, np.full(n - 2, 0.1), 0], n_phi=n_phi)
        self.obj = _objeto(nome, V, faces_revolucao(n, n_phi), material)

    def atualizar(self, s, r, origem=(0, 0, 0), eixo=(0, 0, 1), escala=1.0, recorte=None):
        s, r = perfil_uniforme(s, r, self.n)
        r = np.maximum(r, 0)
        r[0] = r[-1] = 0
        V = revolucao(s, r, origem, eixo, self.n_phi)
        if recorte is not None:
            V = recorte(V)
        mover(self.obj, V, escala)
        self.obj.hide_render = False

    def esconder(self):
        self.obj.hide_render = True


class Livre:
    """malha refeita a cada quadro (dedos e gotas nascem e somem)"""

    def __init__(self, nome, material):
        me = bpy.data.meshes.new(nome)
        if material is not None:
            me.materials.append(material)
        self.obj = bpy.data.objects.new(nome, me)
        bpy.context.scene.collection.objects.link(self.obj)

    def atualizar(self, pecas, escala=1.0):
        Vs, Fs, base = [], [], 0
        for V, F in pecas:
            Vs.append(np.asarray(V) * escala)
            Fs += [[base + k for k in f] for f in F]
            base += len(V)
        me = self.obj.data
        me.clear_geometry()
        if Vs:
            me.from_pydata(np.concatenate(Vs).tolist(), [], Fs)
            me.shade_smooth()
        me.update()


def gota_com_cauda(centro, direcao, raio, cauda, n=40, n_phi=32):
    """cabeça esférica com cauda afilada para trás da velocidade (a cauda recolhe com o tempo)"""
    s_cab = np.linspace(-0.55 * raio, raio, n // 2)
    r_cab = np.sqrt(np.maximum(raio**2 - s_cab**2, 0))
    rj = r_cab[0]
    s_cau = np.linspace(-0.55 * raio - cauda, -0.55 * raio, n // 2)[:-1]
    w = (s_cau - s_cau[0]) / max(s_cau[-1] - s_cau[0], 1e-9) if len(s_cau) > 1 else s_cau * 0
    r_cau = rj * w**1.6
    s = np.concatenate([s_cau, s_cab])
    r = np.concatenate([r_cau, r_cab])
    s, r = perfil_uniforme(s, r, n)
    r[0] = r[-1] = 0
    return revolucao(s, r, centro, direcao, n_phi), faces_revolucao(n, n_phi)


def dedo(base, ponta, raio_base, raio_ponta, n=36, n_phi=24):
    """dedo do aro: corpo que afina e termina num bulbo (a gota que vai se soltar)"""
    eixo = np.asarray(ponta) - np.asarray(base)
    L = float(np.linalg.norm(eixo))
    if L < 1e-9:
        eixo, L = np.array([0, 0, 1.0]), 0.0
    s = np.linspace(-raio_base, L + raio_ponta, n)
    corpo = np.where(s < 0, np.sqrt(np.maximum(raio_base**2 - s**2, 0)), raio_base * (1 - 0.35 * np.clip(s / max(L, 1e-9), 0, 1)))
    bulbo = np.sqrt(np.maximum(raio_ponta**2 - (s - L) ** 2, 0))
    r = np.maximum(corpo * (s <= L), bulbo)
    r[0] = r[-1] = 0
    return revolucao(s, r, base, eixo, n_phi), faces_revolucao(n, n_phi)
