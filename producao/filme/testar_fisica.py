# RNCWEB · testes da física do filme (só numpy): rode com `python3 producao/filme/testar_fisica.py`
# cada teste confere uma propriedade física ou numérica que as cenas assumem; falha = código de saída 1
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fisica  # noqa: E402
from superficie import NS, Superficie  # noqa: E402

FALHAS = []


def confere(nome, ok, detalhe=''):
    print(('ok   ' if ok else 'FALHA') + ' · ' + nome + (f' ({detalhe})' if detalhe else ''))
    if not ok:
        FALHAS.append(nome)


def bessel():
    tabela = {0.0: 1.0, 1.0: 0.7651976865579666, 2.404825557695773: 0.0, 5.0: -0.1775967713143383, 10.0: -0.2459357644513483,
              30.0: -0.0863679835810403}
    x = np.array(list(tabela))
    erro = np.abs(fisica.j0(x) - np.array(list(tabela.values()))).max()
    confere('J0 contra a tabela', erro < 1e-6, f'erro máx {erro:.1e}')


def gota_pendente():
    confere('β = g R² ρ/σ', abs(fisica.BETA - fisica.G * fisica.RAIO_GOTA**2 * fisica.RHO / fisica.SIGMA) < 1e-12, f'{fisica.BETA:.4f}')
    x, z, phi = fisica.perfil_pendente(fisica.BETA)
    s = np.concatenate([[0.0], np.cumsum(np.hypot(np.diff(x), np.diff(z)))])
    # Young–Laplace adimensional: dφ/ds = 2 − βz − sen φ / x, conferido longe do eixo
    meio = slice(50, len(s) - 5)
    lado = 2 - fisica.BETA * z - np.sin(phi) / np.maximum(x, 1e-9)
    erro = np.abs(np.gradient(phi, s)[meio] - lado[meio]).max()
    confere('perfil pendente satisfaz Young–Laplace', erro < 5e-3, f'resíduo máx {erro:.1e}')
    confere('perfil pendente fecha no pescoço (φ volta abaixo de 90°)', bool(phi.max() > math.pi / 2 and phi[-1] < phi.max()))
    z, r = fisica.perfil_gota(fisica.RAIO_GOTA, fisica.RAIO_GOTA * 13 / 126, 1.2)
    confere('perfil da gota sem raio negativo nem NaN', bool(np.isfinite(r).all() and (r >= 0).all()))
    confere('perfil da gota com eixo monótono', bool((np.diff(z) >= -1e-12).all()))


def gota_livre():
    z, r = fisica.perfil_gota(fisica.RAIO_GOTA, fisica.RAIO_GOTA * 13 / 126, 1.2, estrangula=1.0)
    meio = (z > 1.5 * fisica.RAIO_GOTA) & (z < 3.2 * fisica.RAIO_GOTA)
    k = int(np.flatnonzero(meio)[np.argmin(r[meio])])
    rb = r[:k + 1].copy()
    rb[-1] = 0.0
    g = fisica.GotaLivre(z[:k + 1], rb, 0.0, v0=-200.0)
    vols = []
    for t in np.linspace(0, 0.004, 9):
        rho = g.forma(t)
        th = g.theta
        # volume da forma polar ρ(θ): V = (2π/3) ∫ ρ³ sen θ dθ
        vols.append(2 * np.pi / 3 * np.trapezoid(rho**3 * np.sin(th), th))
    desvio = np.abs(np.array(vols) / g.volume - 1).max()
    confere('gota livre conserva volume (modos de Rayleigh)', desvio < 0.03, f'desvio máx {desvio * 100:.2f}%')
    t = 0.003
    confere('centro da gota é balístico', abs(g.centro(t) - (g.zc0 - 200 * t - 0.5 * fisica.G * t * t)) < 1e-12)
    w2 = math.sqrt(8 * fisica.TENSAO / g.raio**3)
    confere('ω₂ de Rayleigh', abs(g.w[0] - w2) / w2 < 1e-12, f'{g.w[0]:.0f} rad/s')
    amort = np.exp(-g.g * 0.02)
    confere('oscilação amortece (viscosidade)', bool((amort < 1).all()))


def fio():
    z, r = fisica.perfil_gota(fisica.RAIO_GOTA, fisica.RAIO_GOTA * 13 / 126, 1.2, estrangula=1.0)
    meio = (z > 1.5 * fisica.RAIO_GOTA) & (z < 3.2 * fisica.RAIO_GOTA)
    k = int(np.flatnonzero(meio)[np.argmin(r[meio])])
    f = fisica.FioRompendo(z[k:], r[k:])
    lam = 2 * np.pi / f.k
    confere('Rayleigh–Plateau: λ = 9,02 r', abs(lam / f.r_med - 9.015) < 0.01, f'λ = {lam * 10:.2f} mm')
    confere('fio estrangula em 0,5–3 ms', 0.0005 < f.t_quebra < 0.003, f'{f.t_quebra * 1e3:.2f} ms')
    # cada gota guarda o volume de um comprimento de onda do fio: R = (¾ r² λ)^⅓ = 1,89 r
    confere('gota do colar com o volume de um λ', abs((0.75 * lam) ** (1 / 3) * f.r_med ** (2 / 3) / f.r_med - 1.89) < 0.01)
    zz, rr = f.perfil(0.5 * f.t_quebra)
    confere('fio varicoso antes de romper, sem raio negativo', bool((rr >= 0).all() and rr.max() > 1.2 * f.r_med))
    confere('fio vira colar de gotas depois de romper', len(f.gotas(f.t_quebra + 1e-4)) >= 5)
    # rabo do derramamento: o colar desce com a velocidade do corte e cai livre, sem parar no ar
    g = fisica.FioRompendo(z[k:], r[k:], v_base=200.0)
    t1, t2 = g.t_quebra + 1e-4, g.t_quebra + 2e-3
    dz = g.gotas(t2)[0][0][2] - g.gotas(t1)[0][0][2]
    esperado = -200.0 * (t2 - t1) - 0.5 * fisica.G * (t2 * t2 - t1 * t1)
    confere('colar acompanha a queda do fio (v_base + g)', abs(dz - esperado) < 1e-9, f'{dz * 10:.2f} mm em {(t2 - t1) * 1e3:.1f} ms')


def ondas():
    imp = fisica.OndasAnelares(0.12, profundidade=0.2)
    ts = np.linspace(1e-5, 0.02, 400)
    centro = np.array([imp.perfil(np.zeros(1), t)[0] for t in ts])
    confere('cratera chega à profundidade pedida', abs(-centro.min() - 0.2) < 0.01, f'{-centro.min():.3f} cm')
    longo = np.linspace(1e-5, 0.08, 800)
    c = np.array([imp.perfil(np.zeros(1), t)[0] for t in longo])
    confere('cratera relaxa (|η| < 25% do pico aos 20 ms)', abs(c[np.searchsorted(longo, 0.02)]) < 0.05, f'{c[np.searchsorted(longo, 0.02)]:.3f} cm')
    confere('centro passa do nível (rebote linear)', bool(c[np.argmin(c):].max() > 0), f'{c[np.argmin(c):].max() * 1e4:.0f} µm')
    r = np.linspace(0, 3, 600)
    eta = imp.perfil(r, 0.06)
    confere('ondas anelares finitas e amortecidas', bool(np.isfinite(eta).all() and np.abs(eta).max() < 0.2))
    # velocidade de fase mínima das ondas capilares-gravitacionais: c_min = (4 g σ/ρ)^¼ em k = √(g ρ/σ)
    k = np.geomspace(0.5, 200, 20000)
    c_fase = fisica.omega(k) / k
    teoria = (4 * fisica.G * fisica.TENSAO) ** 0.25
    confere('dispersão: velocidade de fase mínima', abs(c_fase.min() / teoria - 1) < 1e-4 and abs(k[np.argmin(c_fase)] / math.sqrt(fisica.G / fisica.TENSAO) - 1) < 1e-2,
            f'c_min = {c_fase.min():.2f} cm/s, λ = {2 * np.pi / k[np.argmin(c_fase)]:.2f} cm')


def coroa():
    c = fisica.Coroa(**fisica.COROA_FILME)
    th = np.array([0.0, np.pi / 2, -np.pi / 2])
    ts = [0.002, 0.004, 0.006, 0.008, 0.010, 0.014, 0.018, 0.024]
    z = np.array([c.lamina(th, t, m=12, fino=160)[0][:, 0, 2] for t in ts])
    lado = z[:, 0]
    pico = int(np.argmax(lado))
    confere('coroa sobe e desaba (pico lateral entre 4 e 12 ms)', 0.004 <= ts[pico] <= 0.012, f'pico {lado.max() * 10:.1f} mm aos {ts[pico] * 1e3:.0f} ms')
    confere('coroa desaba sozinha até 24 ms (Taylor–Culick)', lado[-1] < 0.1 * lado.max(), f'{lado[-1] * 10:.2f} mm')
    confere('assimetria: laterais > fundo > frente', bool(z[1, 0] > z[1, 1] > z[1, 2]))
    a = c.dedos(0.005)
    b = c.dedos(0.005)
    confere('dedos e gotas determinísticos', len(a[0]) == len(b[0]) and all(np.array_equal(x[0], y[0]) for x, y in zip(a[1], b[1])))


def drenagem():
    import drenagem as d
    confere('comprimento capilar ℓc = √(σ/ρg)', abs(d.LC - math.sqrt(fisica.SIGMA / (fisica.RHO * fisica.G))) < 1e-12, f'{d.LC * 10:.2f} mm')
    u = np.array([0.01, 0.02])
    h = d.espessura_arrasto(u)
    confere('Landau–Levich: h ∝ U^⅔ com Ca pequeno', abs(h[1] / h[0] - 2 ** (2 / 3)) < 1e-9)
    u = np.array([400.0, 800.0])
    h = d.espessura_arrasto(u)
    confere('Derjaguin: h ∝ √U com Ca grande', abs(h[1] / h[0] - math.sqrt(2)) < 1e-9, f'{h[0] * 10:.1f} mm a 4 m/s')
    x = np.array([1.0, 4.0])
    h = d.espessura_drenada(x, 0.5, 1.0)
    confere('Jeffreys: h ∝ √x e nunca acima do que saiu do banho', abs(h[1] / h[0] - 2) < 1e-9 and d.espessura_drenada(50.0, 1e-4, 0.1) == 0.1)
    q = d.vazao(0.2)
    hc, v = d.queda_da_cortina(q, 0.2, np.array([0.0, 1.0, 4.0]))
    confere('cortina conserva a vazão (h·v constante) e afina caindo', bool(np.allclose(hc * v, q) and (np.diff(hc) < 0).all()),
            f'{hc[0] * 1e4:.0f} → {hc[-1] * 1e4:.0f} µm em 4 cm')
    t = np.linspace(0, 0.2, 2001)
    r, a = d.raio_do_furo(t, 0.01)
    confere('furo cresce sem saltos e o aro guarda a massa varrida', bool((np.diff(r) >= 0).all() and np.abs(np.diff(r)).max() < 0.02
            and np.allclose(np.pi * a * a * 2 * np.pi * r, np.pi * r * r * 0.01)))
    v_fim = (r[-1] - r[-2]) / (t[-1] - t[-2])
    confere('furo chega à velocidade de Taylor–Culick', abs(v_fim / math.sqrt(2 * fisica.SIGMA / (fisica.RHO * 0.01)) - 1) < 1e-6,
            f'{v_fim:.0f} cm/s')
    g = d.gotas_na_borda(7.0)
    confere('gotas da borda espaçadas pelo λ de Rayleigh–Taylor', bool(np.allclose(np.diff(g), d.LAMBDA_RT) and g[0] > 0 and g[-1] < 7.0),
            f'λ = {d.LAMBDA_RT * 10:.1f} mm, {len(g)} gotas em 7 cm')
    import atos_celular as ac
    p = [-40.0, 30.0, 18.0, 24.0, -6.0, 4.0, 6.0, 10.0, 0.5, 0.45, 0.8]
    c, P, hc, idade = ac.cortina(np.array([0.0, 0.0, 60.0]), np.eye(3), 1, p, 0.05, n=24, m=16)
    confere('cortina presa na borda do aparelho e com o pé no banho', bool(np.allclose(P[:, 0, 0], ac.MEIO[0]) and np.allclose(P[:, -1, 2], 0.0)))
    pecas = ac.cortina_pecas(c, P, hc, idade, idade_bordas=0.15)
    fechados = []
    for V, F in pecas[-2:]:
        arestas = {}
        for face in F:
            for a, b in zip(face, face[1:] + face[:1]):
                arestas[(min(a, b), max(a, b))] = arestas.get((min(a, b), max(a, b)), 0) + 1
        fechados.append(bool(np.isfinite(V).all()) and set(arestas.values()) == {2})
    # o aro recolhe a lâmina que recuou: π a² = h·recuo, com recuo na velocidade de Taylor–Culick
    j = hc.shape[1] // 2
    hb = hc[0, j]
    recuo = min(math.sqrt(2 * fisica.SIGMA / (fisica.RHO * hb)) * 0.15, 0.5 * float(np.linalg.norm(P[-1] / 10 - P[0] / 10, axis=-1).mean()))
    raio = np.linalg.norm(pecas[-2][0][j * 16] - P[0, j]) / 10
    confere('aros das beiradas fechados e com a massa da lâmina recolhida', all(fechados) and abs(math.pi * raio ** 2 / (hb * recuo) - 1) < 0.02,
            f'a = {raio * 10:.2f} mm, recuo {recuo * 10:.1f} mm')


def fitas():
    import fitas as f
    v = f.Vortice(900.0, 0.4, 6.0, 1.2, origem=(0.5, -0.3, 0.0), inclinacao=(0.2, -0.1))
    P = np.random.default_rng(1).normal(0, 6, (50, 3))
    h = 1e-4
    div = sum((v.velocidade(P + h * e)[:, k] - v.velocidade(P - h * e)[:, k]) / (2 * h) for k, e in enumerate(np.eye(3)))
    confere('vórtice sem divergência (massa conservada)', float(np.abs(div).max()) < 1e-6, f'máx {np.abs(div).max():.1e} 1/s')
    # Burgers resolve Navier–Stokes estacionário: −(αr/2)ω' − αω = ν(ω'' + ω'/r) com ν = α rc²/4
    r = np.linspace(0.2, 4.0, 4001)
    dr = r[1] - r[0]
    w = np.gradient(r * r * v.omega(r), dr) / r
    w1 = np.gradient(w, dr)
    w2 = np.gradient(w1, dr)
    nu = v.alfa * v.rc ** 2 / 4
    res = -(v.alfa * r / 2) * w1 - v.alfa * w - nu * (w2 + w1 / r)
    confere('vórtice de Burgers satisfaz Navier–Stokes (vorticidade)', float(np.abs(res[5:-5]).max() / np.abs(v.alfa * w).max()) < 1e-4,
            f'resíduo relativo {np.abs(res[5:-5]).max() / np.abs(v.alfa * w).max():.1e}')
    fita = f.Fita(v, 7.0, 0.4, 0.3, 2.5, 1.0, 0.3)
    T = 2.0
    X = fita.eixo(T, 4000)[0]
    p, dt = fita.v.mundo(7.0, 0.4, 0.3), T / 4000
    for _ in range(4000):
        k1 = v.velocidade(p); k2 = v.velocidade(p + dt / 2 * k1); k3 = v.velocidade(p + dt / 2 * k2); k4 = v.velocidade(p + dt * k3)
        p = p + dt / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
    confere('fita segue o escoamento (caminho fechado = Runge–Kutta)', float(np.linalg.norm(X[-1] - p)) < 0.01, f'{np.linalg.norm(X[-1] - p) * 10:.3f} mm')
    vol = fita.volume(T)
    confere('fita conserva o volume solto (vazão × tempo)', abs(vol / (2.5 * T) - 1) < 0.005, f'{vol:.3f} cm³')
    # sem esticar (α = 0) e numa órbita rígida, só a tensão superficial mexe na seção: ela volta para o círculo
    giro = f.Fita(f.Vortice(400.0, 0.0, 0.0, 0.01), 6.0, 0.0, 0.5, 2.0, 3.0, 0.0)
    _, _, _, sw, sh = giro.eixo(3.0, 3000)
    confere('seção achatada relaxa para o círculo (σ contra μ)', bool(sw[-1] / sh[-1] < sw[0] / sh[0] and (np.diff(sw / sh) <= 1e-12).all()),
            f'largura/espessura {sw[0] / sh[0]:.2f} → {sw[-1] / sh[-1]:.2f} em 3 s')
    V, F = fita.malha(T, n=200, m=12)
    arestas = {}
    for face in F:
        for a, b in zip(face, face[1:] + face[:1]):
            arestas[(min(a, b), max(a, b))] = arestas.get((min(a, b), max(a, b)), 0) + 1
    confere('malha da fita fechada e finita', bool(np.isfinite(V).all()) and set(arestas.values()) == {2})


def superficie():
    imp = fisica.OndasAnelares(0.12, profundidade=0.2)
    s = Superficie(n_theta=96, r_longe=60.0, componentes=[(0.07, 1.4, 0.0, 2.99)], coroa=fisica.Coroa(), ondas=[(imp, 0.0, (0.0, 0.0))])
    for tau in (-0.001, 0.003):
        V = s.vertices(tau, tau if tau > 0 else None)
        confere(f'superfície τ={tau * 1e3:.0f} ms com forma (Nθ, {NS}, 3) e finita', V.shape == (96, NS, 3) and bool(np.isfinite(V).all()))
    a = s.vertices(0.003, 0.003)
    b = s.vertices(0.003, 0.003)
    confere('superfície determinística', bool(np.array_equal(a, b)))


if __name__ == '__main__':
    for teste in (bessel, gota_pendente, gota_livre, fio, ondas, coroa, drenagem, fitas, superficie):
        teste()
    print(f'{len(FALHAS)} falha(s)')
    sys.exit(1 if FALHAS else 0)
