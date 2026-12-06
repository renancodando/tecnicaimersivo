# RNCWEB · física do celular saindo do óleo pesado (só numpy, cgs): filme arrastado (Landau–Levich–Derjaguin), filme que
# escorre (Jeffreys), cortina que cai da borda até a piscina (queda livre com conservação de massa), furos que abrem na
# cortina (viscoso no começo, Taylor–Culick como teto) e gotas penduradas na borda de baixo (Rayleigh–Taylor)
import math

import numpy as np

from fisica import G, RHO, SIGMA

# a coroa da R02 só existe com óleo fino (Re alto); as cortinas da R03 e as fitas da R04 só existem com óleo pesado.
# Não há um líquido que faça as duas coisas nas duas escalas, então os atos do celular usam o mesmo óleo escuro grosso
# como mel: com 10 000 cSt a fita achatada leva mais de um segundo para arredondar e o furo da cortina abre devagar
NU_PESADO = 100.0  # cm²/s
LC = math.sqrt(SIGMA / (RHO * G))  # comprimento capilar, cm
LAMBDA_RT = 2 * math.pi * math.sqrt(2.0) * LC  # gotas mais rápidas sob um teto molhado


def espessura_arrasto(U, nu=NU_PESADO):
    """filme que sai grudado numa placa puxada a U (cm/s): Landau–Levich (0,94 ℓc Ca^⅔) para Ca pequeno,
    Derjaguin (√(νU/g)) para Ca grande; o menor dos dois faz a passagem entre os regimes"""
    U = np.maximum(np.asarray(U, float), 0.0)
    ca = RHO * nu * U / SIGMA
    return np.minimum(0.94 * LC * ca ** (2 / 3), np.sqrt(nu * U / G))


def espessura_drenada(x, idade, h0, nu=NU_PESADO, g=G):
    """Jeffreys: filme numa parede escorrendo há `idade` s, a `x` cm abaixo do topo do filme: h = √(νx/(g t)),
    nunca mais grosso do que saiu do banho"""
    x = np.maximum(np.asarray(x, float), 0.0)
    t = np.maximum(np.asarray(idade, float), 1e-6)
    return np.minimum(h0, np.sqrt(nu * x / (g * t)))


def vazao(h, nu=NU_PESADO, g=G):
    """vazão por largura (cm²/s) de um filme de espessura h escorrendo numa parede: q = g h³ / (3ν)"""
    return g * np.asarray(h, float) ** 3 / (3 * nu)


def queda_da_cortina(q, h_borda, queda):
    """cortina em queda livre a partir da borda: v = √(v0² + 2 g Δz) e h = q / v (massa conservada)"""
    v0 = q / np.maximum(h_borda, 1e-6)
    v = np.sqrt(v0 * v0 + 2 * G * np.maximum(queda, 0.0))
    return q / v, v


def raio_do_furo(t, h, r0=0.02, nu=NU_PESADO):
    """furo numa lâmina viscosa: cresce exponencial com τ = μh/(2σ) até a velocidade de Taylor–Culick √(2σ/(ρh)),
    daí em diante linear. Devolve (raio, raio do aro), o aro guardando a massa varrida: π a² = R h / 2"""
    t = np.maximum(np.asarray(t, float), 0.0)
    h = np.maximum(np.asarray(h, float), 1e-5)
    tau = RHO * nu * h / (2 * SIGMA)
    v_tc = np.sqrt(2 * SIGMA / (RHO * h))
    r_troca = np.maximum(v_tc * tau, r0)
    t_troca = tau * np.log(r_troca / r0)
    r = np.where(t < t_troca, r0 * np.exp(np.minimum(t, t_troca) / tau), r_troca + v_tc * (t - t_troca))
    return r, np.sqrt(r * h / (2 * np.pi))


def gotas_na_borda(comprimento):
    """posições (cm, ao longo da borda) das gotas penduradas: uma a cada λ de Rayleigh–Taylor, centradas na borda"""
    n = max(1, int(comprimento / LAMBDA_RT) + 1)
    return (comprimento - (n - 1) * LAMBDA_RT) / 2 + LAMBDA_RT * np.arange(n)


class Cortina:
    """lâmina que o celular puxa do banho (como a colher saindo do mel): presa a uma borda do aparelho em cima e ao banho
    embaixo, caindo e afinando pela conservação de massa; furos nascem nela e abrem com aro"""

    def __init__(self, n=72, m=40, furos=()):
        self.n, self.m = n, m
        self.furos = list(furos)  # [(u, v, t0)]: posição no vão (0–1) e instante em que o furo nasce

    def forma(self, topo, pe, bojo, h_borda):
        """linha média (n, m, 3) e espessura (n, m): curva de Bézier quadrática do topo ao pé com a barriga `bojo`"""
        v = np.linspace(0, 1, self.m)[None, :, None]
        meio = 0.5 * (topo + pe) + bojo
        P = (1 - v) ** 2 * topo[:, None] + 2 * v * (1 - v) * meio[:, None] + v * v * pe[:, None]
        h, _ = queda_da_cortina(vazao(h_borda)[:, None], h_borda[:, None], topo[:, None, 2] - P[..., 2])
        return P, h

    def pecas(self, P, h, t, n_aro=40, n_tubo=10, idade_bordas=None):
        """(V, F) da lâmina com espessura e os furos já abertos no instante t, mais um tubo de aro por furo; com
        `idade_bordas` (s), as duas beiradas soltas ganham o aro de Taylor–Culick do trecho que já recuou"""
        du = np.gradient(P, axis=0)
        dv = np.gradient(P, axis=1)
        N = np.cross(du, dv)
        N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-12
        vivo = np.ones(P.shape[:2], bool)
        aros = []
        for u0, v0, t0 in self.furos:
            if t <= t0:
                continue
            i, j = int(round(u0 * (self.n - 1))), int(round(v0 * (self.m - 1)))
            c, hc = P[i, j], h[i, j]
            raio, a = raio_do_furo(t - t0, hc)
            # o furo não passa da borda da lâmina: ali ela vira fio solto, que fica para outra cena
            borda = min(np.linalg.norm(P[0] - c, axis=-1).min(), np.linalg.norm(P[-1] - c, axis=-1).min(),
                        np.linalg.norm(P[:, -1] - c, axis=-1).min(), np.linalg.norm(P[:, 0] - c, axis=-1).min())
            raio = float(min(raio, 0.9 * borda))
            vivo &= np.linalg.norm(P - c, axis=-1) > raio
            e1 = du[i, j] / (np.linalg.norm(du[i, j]) + 1e-12)
            e2 = np.cross(N[i, j], e1)
            aros.append(_tubo(c, e1, e2, raio, max(float(a), 0.6 * float(hc)), n_aro, n_tubo))
        n, m = self.n, self.m
        frente = (P + N * h[..., None] / 2).reshape(-1, 3)
        costas = (P - N * h[..., None] / 2).reshape(-1, 3)
        V = np.concatenate([frente, costas])
        k = np.arange(n * m).reshape(n, m)
        q = np.stack([k[:-1, :-1], k[1:, :-1], k[1:, 1:], k[:-1, 1:]], -1).reshape(-1, 4)
        ok = vivo.reshape(-1)[q].all(1)
        q = q[ok]
        F = [list(f) for f in q] + [list(f[::-1] + n * m) for f in q]
        # paredes nas duas beiradas soltas da lâmina (u = 0 e u = 1)
        for i in (0, n - 1):
            for j in range(m - 1):
                if vivo[i, j] and vivo[i, j + 1]:
                    a, b = k[i, j], k[i, j + 1]
                    F.append([a, b, b + n * m, a + n * m] if i == 0 else [b, a, a + n * m, b + n * m])
        if idade_bordas:
            for i in (0, n - 1):
                hb = h[i]
                recuo = np.minimum(np.sqrt(2 * SIGMA / (RHO * hb)) * idade_bordas, 0.5 * np.linalg.norm(P[-1] - P[0], axis=-1).mean())
                aros.append(_tubo_curva(P[i], np.maximum(np.sqrt(hb * recuo / np.pi), 0.6 * hb), n_tubo + 6))
        return [(V, F)] + aros


def _tubo_curva(C, raio, n_tubo):
    """tubo de raio variável ao longo da curva C (k, 3), referencial por transporte paralelo e pontas fechadas"""
    T = np.gradient(C, axis=0)
    T /= np.linalg.norm(T, axis=-1, keepdims=True) + 1e-12
    a = np.cross(T[0], [0.0, 0.0, 1.0] if abs(T[0][2]) < 0.9 else [1.0, 0.0, 0.0])
    a /= np.linalg.norm(a)
    E1 = [a]
    for k in range(1, len(C)):
        e = E1[-1] - np.dot(E1[-1], T[k]) * T[k]
        E1.append(e / (np.linalg.norm(e) + 1e-12))
    E1 = np.array(E1)
    E2 = np.cross(T, E1)
    fi = np.linspace(0, 2 * np.pi, n_tubo, endpoint=False)
    V = C[:, None] + raio[:, None, None] * (np.cos(fi)[None, :, None] * E1[:, None] + np.sin(fi)[None, :, None] * E2[:, None])
    k = len(C)
    i = np.arange(k - 1)[:, None]
    j = np.arange(n_tubo)[None, :]
    F = np.stack([i * n_tubo + j, i * n_tubo + (j + 1) % n_tubo, (i + 1) * n_tubo + (j + 1) % n_tubo, (i + 1) * n_tubo + j], -1).reshape(-1, 4).tolist()
    V = np.concatenate([V.reshape(-1, 3), C[:1], C[-1:]])
    F += [[(q + 1) % n_tubo, q, k * n_tubo] for q in range(n_tubo)]
    F += [[(k - 1) * n_tubo + q, (k - 1) * n_tubo + (q + 1) % n_tubo, k * n_tubo + 1] for q in range(n_tubo)]
    return V, F


def _tubo(c, e1, e2, raio, a, n_aro, n_tubo):
    """aro de um furo: toro de raio `raio` no plano (e1, e2) com seção de raio a"""
    e3 = np.cross(e1, e2)
    fi = np.linspace(0, 2 * np.pi, n_aro, endpoint=False)[:, None, None]
    ps = np.linspace(0, 2 * np.pi, n_tubo, endpoint=False)[None, :, None]
    radial = np.cos(fi) * e1 + np.sin(fi) * e2
    V = c + (raio + a * np.cos(ps)) * radial + a * np.sin(ps) * e3
    i = np.arange(n_aro)[:, None]
    j = np.arange(n_tubo)[None, :]
    a0 = i * n_tubo + j
    b0 = ((i + 1) % n_aro) * n_tubo + j
    F = np.stack([a0, b0, ((i + 1) % n_aro) * n_tubo + (j + 1) % n_tubo, i * n_tubo + (j + 1) % n_tubo], -1).reshape(-1, 4)
    return V.reshape(-1, 3), F.tolist()
