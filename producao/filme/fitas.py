# RNCWEB · fitas do ato do celular: o óleo pesado sobe da piscina girando em volta do aparelho, puxado por um redemoinho.
# O redemoinho é um vórtice de Burgers (solução exata e estacionária de Navier–Stokes): núcleo viscoso de Lamb–Oseen,
# afluxo −αr/2 e subida w0 + αz. Cada fita é a linha de emissão de uma fonte na piscina; a seção conserva o volume
# (área = vazão / velocidade com que a fita se alonga) e gira junto com o elemento material que atravessa a fita; a tensão
# superficial puxa a seção achatada de volta para o círculo contra a viscosidade do óleo.
# É cinemática num escoamento exato, não uma simulação de lâmina viscosa: a fita não empurra o ar nem o redemoinho
import math

import numpy as np

from drenagem import NU_PESADO
from fisica import RHO as RHO_OLEO, SIGMA


class Vortice:
    """u_r = −αr/2, u_z = w0 + αz, v_θ = Γ/(2πr)(1 − e^{−r²/rc²}) no referencial do eixo; cgs"""

    def __init__(self, gamma, alfa, w0, raio_nucleo, origem=(0.0, 0.0, 0.0), inclinacao=(0.0, 0.0)):
        self.gamma, self.alfa, self.w0, self.rc = float(gamma), float(alfa), float(w0), float(raio_nucleo)
        self.origem = np.asarray(origem, float)
        cx, sx, cy, sy = math.cos(inclinacao[0]), math.sin(inclinacao[0]), math.cos(inclinacao[1]), math.sin(inclinacao[1])
        self.R = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])

    def omega(self, r):
        r2 = np.maximum(np.asarray(r, float) ** 2, 1e-12)
        return self.gamma / (2 * math.pi * r2) * -np.expm1(-r2 / self.rc ** 2)

    def velocidade(self, X):
        """campo no mundo (para os testes: divergência nula, estacionário)"""
        q = (np.asarray(X, float) - self.origem) @ self.R
        r = np.hypot(q[..., 0], q[..., 1])
        vt = self.omega(r) * r
        c, s = q[..., 0] / np.maximum(r, 1e-12), q[..., 1] / np.maximum(r, 1e-12)
        ur = -0.5 * self.alfa * r
        u = np.stack([ur * c - vt * s, ur * s + vt * c, self.w0 + self.alfa * q[..., 2]], -1)
        return u @ self.R.T

    def caminho(self, r0, th0, z0, idades):
        """(r, θ, z) de uma parcela solta em (r0, θ0, z0) depois de cada idade (vetor crescente a partir de 0). r e z
        saem fechados; θ pela integral de Ω ao longo do caminho"""
        a = np.asarray(idades, float)
        x = self.alfa * a
        r = r0 * np.exp(-0.5 * x)
        cresce = np.where(np.abs(x) < 1e-9, 1.0 + 0.5 * x, np.expm1(x) / np.where(x == 0, 1.0, x))
        z = z0 * np.exp(x) + self.w0 * a * cresce
        w = self.omega(r)
        th = th0 + np.concatenate([[0.0], np.cumsum(0.5 * (w[1:] + w[:-1]) * np.diff(a))])
        return r, th, z

    def mundo(self, r, th, z):
        return self.origem + np.stack([r * np.cos(th), r * np.sin(th), z], -1) @ self.R.T


class Fita:
    """fonte em (r0, θ0, z0) do vórtice soltando `vazao` cm³/s com seção elíptica de largura/espessura `achatamento`, a
    largura inclinada `giro` rad da vertical para fora; `nu` é a viscosidade cinemática do óleo (None: sem relaxação)"""

    def __init__(self, vortice, r0, th0, z0, vazao, achatamento=2.0, giro=0.0, nu=NU_PESADO):
        self.v = vortice
        self.r0, self.th0, self.z0 = float(r0), float(th0), float(z0)
        self.vazao, self.achatamento, self.giro = float(vazao), float(achatamento), float(giro)
        self.nu = nu

    def eixo(self, T, n=1200):
        """linha central (n, 3), tangente, direção da largura e semi-eixos (W/2, H/2) em cm, da fonte (idade 0) à ponta"""
        a = np.linspace(0.0, T, n)
        X = self.v.mundo(*self.v.caminho(self.r0, self.th0, self.z0, a))
        eps = 1e-3
        dr, dz = eps * math.sin(self.giro), eps * math.cos(self.giro)
        Xa = self.v.mundo(*self.v.caminho(self.r0 + dr, self.th0, self.z0 + dz, a))
        Xb = self.v.mundo(*self.v.caminho(self.r0 - dr, self.th0, self.z0 - dz, a))
        d = (Xa - Xb) / (2 * eps)
        dX = np.gradient(X, a, axis=0)
        vel = np.linalg.norm(dX, axis=-1)
        t = dX / np.maximum(vel, 1e-12)[:, None]
        dp = d - (d * t).sum(-1, keepdims=True) * t
        estica = np.linalg.norm(dp, axis=-1)
        ew = dp / np.maximum(estica, 1e-12)[:, None]
        # a fita se alonga à velocidade local (escoamento estacionário): área = vazão / velocidade
        area = self.vazao / np.maximum(vel, 1e-9)
        W = math.sqrt(4 * area[0] * self.achatamento / math.pi) * estica
        H = 4 * area / (math.pi * np.maximum(W, 1e-9))
        m_cin = (W - H) / (W + H)
        m = m_cin.copy()
        if self.nu:
            # seção a(1 ± m) de área π a²(1 − m²); o modo elíptico de um fio viscoso relaxa a σ/(2μR)
            taxa = SIGMA / (2 * RHO_OLEO * self.nu * np.sqrt(area / math.pi))
            da = np.diff(a)
            for k in range(n - 1):
                m[k + 1] = np.clip(m[k] + (m_cin[k + 1] - m_cin[k]) - taxa[k] * m[k] * da[k], -0.95, 0.95)
        semi = np.sqrt(area / (math.pi * (1 - m * m)))
        return X, t, ew, semi * (1 + m), semi * (1 - m)

    def malha(self, T, n=600, m=20, escala=10.0, n_calota=6):
        """(V, F) do tubo de seção elíptica, ponta arredondada e base fechada (a base fica dentro da piscina)"""
        X, t, ew, sw, sh = self.eixo(T, n)
        eh = np.cross(t, ew)
        fi = np.linspace(0, 2 * math.pi, m, endpoint=False)
        anel = lambda c, a, b, i: c + a * np.cos(fi)[:, None] * ew[i] + b * np.sin(fi)[:, None] * eh[i]  # noqa: E731
        aneis = [anel(X[i], sw[i], sh[i], i) for i in range(n)]
        # calota: meio elipsoide com o menor semi-eixo como profundidade, como a gota que o fio deixa na ponta
        prof = min(sw[-1], sh[-1])
        for k in range(1, n_calota):
            b = 0.5 * math.pi * k / n_calota
            aneis.append(anel(X[-1] + t[-1] * prof * math.sin(b), sw[-1] * math.cos(b), sh[-1] * math.cos(b), -1))
        V = np.concatenate(aneis + [X[-1:] + t[-1:] * prof, X[:1]])
        nr = len(aneis)
        i = np.arange(nr - 1)[:, None]
        j = np.arange(m)[None, :]
        F = np.stack([i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j], -1).reshape(-1, 4).tolist()
        ponta, base = nr * m, nr * m + 1
        F += [[(nr - 1) * m + q, (nr - 1) * m + (q + 1) % m, ponta] for q in range(m)]
        F += [[(q + 1) % m, q, base] for q in range(m)]
        return V * escala, F

    def volume(self, T, n=1200):
        """volume da fita pela integral da seção (tem de dar vazão × T)"""
        X, t, ew, sw, sh = self.eixo(T, n)
        area = math.pi * sw * sh
        ds = np.linalg.norm(np.diff(X, axis=0), axis=-1)
        return float((0.5 * (area[1:] + area[:-1]) * ds).sum())
