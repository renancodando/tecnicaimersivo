# RNCWEB · superfície única do líquido em polares em volta do impacto: fundo da cratera, face interna da lâmina, aro,
# face externa e piscina (ondulação + ondas anelares). Uma malha só, estanque, para o Cycles refratar certo; só numpy
import numpy as np

from fisica import ondulacao, suave

NA, NB, NC, ND, NE = 44, 72, 12, 72, 236
NS = NA + NB + NC + ND + NE


class Superficie:
    def __init__(self, n_theta=720, r_longe=60.0, componentes=(), coroa=None, ondas=(), q=0.45):
        self.theta = np.linspace(0, 2 * np.pi, n_theta, endpoint=False)
        self.n = n_theta
        self.r_longe = r_longe
        self.componentes = componentes
        self.coroa = coroa
        self.ondas = list(ondas)  # [(OndasAnelares, τ0, (x, y))]
        self.q = q
        self.u_e = np.linspace(0, 1, NE)

    def altura(self, x, y, tau, perto=None):
        """nível da piscina em (x, y): ondulação de Gerstner (deslocamento horizontal some perto da coroa) e ondas anelares"""
        dx, dy, dz = ondulacao(x, y, tau, self.componentes, self.q)
        if perto is not None:
            dx, dy = dx * perto, dy * perto
        for ondas, t0, (cx, cy) in self.ondas:
            if tau > t0:
                r = np.hypot(x - cx, y - cy)
                rr = np.linspace(0, r.max() + 1e-6, 1500)
                dz = dz + np.interp(r, rr, ondas.perfil(rr, tau - t0))
        return dx, dy, dz

    def vertices(self, tau, tau_coroa=None):
        """(Nθ, NS, 3) em cm físicos, impacto na origem"""
        th = self.theta
        c, s = np.cos(th)[:, None], np.sin(th)[:, None]
        V = np.empty((self.n, NS, 3))
        coroa = self.coroa if (self.coroa is not None and tau_coroa is not None and tau_coroa > 0) else None
        if coroa is not None:
            L, visivel = coroa.lamina(th, tau_coroa, m=NB)
            r_x = np.hypot(L[:, -1, 0], L[:, -1, 1])
            b = coroa.aro(tau_coroa)
        else:
            visivel = np.zeros(self.n)
            r_x = np.full(self.n, 0.02)
            b = 0.0
        tem = visivel > 1e-4
        # A: fundo, do centro até a base da lâmina
        ua = np.linspace(0, 1, NA)[None, :]
        ra = r_x[:, None] * ua
        # E: piscina, da base até longe (espaçamento geométrico)
        r0 = r_x[:, None] + 1e-4
        re = r0 * (self.r_longe / r0) ** (self.u_e[None, :] ** 1.0)
        perto_a = np.zeros_like(ra)
        perto_e = suave(1.2, 3.0, re / np.maximum(r_x[:, None], 0.05))
        for seg, rr, perto in (('A', ra, perto_a), ('E', re, perto_e)):
            x, y = rr * c, rr * s
            dx, dy, dz = self.altura(x, y, tau, perto)
            P = np.stack([x + dx, y + dy, dz], -1)
            if seg == 'A':
                V[:, :NA] = P
            else:
                V[:, NS - NE:] = P
        base_z = V[:, NA - 1, 2]
        if coroa is not None:
            # a lâmina nasce no nível local da piscina
            L = L.copy()
            L[..., 2] += base_z[:, None]
            nrm, tan = self._normais(L)
            u = np.linspace(0, 1, NB)[None, :, None]
            if coroa.volume_lamina:
                # espessura física da lâmina (a mesma que dita o Taylor–Culick), limitada ao que a malha aguenta
                te = coroa.ultimo_te
                h = np.stack([coroa.espessura(th, te[:, k], tau_coroa) for k in range(te.shape[1])], 1)
                h = np.clip(h, coroa.h_topo, 0.06)[..., None]
            else:
                h = coroa.h_topo + (coroa.h_base - coroa.h_topo) * u**1.5
            off = h / 2 + (b - coroa.h_topo / 2) * np.exp(-u / 0.035)
            interna = L - off * nrm
            externa = L + off * nrm
            ph = np.linspace(0, np.pi, NC + 2)[1:-1][None, :, None]
            aro = L[:, :1] + b * (-np.cos(ph) * nrm[:, :1] + np.sin(ph) * tan[:, :1])
            V[:, NA:NA + NB] = interna[:, ::-1]
            V[:, NA + NB:NA + NB + NC] = aro
            V[:, NA + NB + NC:NA + NB + NC + ND] = externa
            V[:, NA - 1] = interna[:, -1]
            V[:, NS - NE] = externa[:, -1]
        # azimutes sem lâmina: os segmentos do meio deitam na piscina, entre o fundo e o começo da piscina (nada degenerado)
        sem = ~tem
        if sem.any():
            a, e = V[sem, NA - 1], V[sem, NS - NE]
            k = np.linspace(0, 1, NB + NC + ND + 2)[1:-1][None, :, None]
            V[sem, NA:NS - NE] = a[:, None] + (e - a)[:, None] * k
        self._filete(V)
        return V

    @staticmethod
    def _normais(L):
        """normal da lâmina (para fora da cratera) e tangente no sentido do aro"""
        dth = np.roll(L, -1, 0) - np.roll(L, 1, 0)
        du = np.gradient(L, axis=1)
        n = np.cross(du, dth)
        radial = L[..., :2] / (np.linalg.norm(L[..., :2], axis=-1, keepdims=True) + 1e-12)
        sinal = np.sign(np.sum(n[..., :2] * radial, -1, keepdims=True) + 1e-12)
        n = n * sinal
        n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12
        t = -du / (np.linalg.norm(du, axis=-1, keepdims=True) + 1e-12)
        return n, t

    @staticmethod
    def _filete(V, raio=4, passadas=6):
        """menisco: alisa a polilinha radial em volta das duas emendas lâmina–piscina (laplaciano 1D local)"""
        for j in (NA - 1, NS - NE):
            a, b = j - raio, j + raio + 1
            for _ in range(passadas):
                V[:, a + 1:b - 1] = 0.5 * V[:, a + 1:b - 1] + 0.25 * (V[:, a:b - 2] + V[:, a + 2:b])
