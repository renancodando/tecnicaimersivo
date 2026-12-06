# RNCWEB · física do líquido do filme: Young–Laplace, estrangulamento e oscilação da gota, coroa balística com aro de
# Rayleigh–Plateau, ondas anelares de Cauchy–Poisson e ondulação de águas profundas. Só numpy: roda dentro e fora do Blender.
"""Unidades físicas: cm, g, s. A gota tem 1,5 mm (macro); a cena multiplica comprimentos por ESCALA e mostra o tempo
físico em câmera lenta variável (cena.py), como uma câmera de alta velocidade."""
import math
import numpy as np

G = 981.0
RHO = 1.3        # óleo escuro
SIGMA = 60.0
NU = 0.025       # 2,5× a água: Re ≈ 10³ no impacto, regime de coroa
TENSAO = SIGMA / RHO
RAIO_GOTA = 0.075
# o numpy embutido no Blender 4.2 ainda não tem trapezoid
_trap = getattr(np, 'trapezoid', None) or np.trapz


def legendre(lmax, x):
    """P_0..P_lmax em x (recorrência de Bonnet)"""
    p = [np.ones_like(x), x]
    for l in range(1, lmax):
        p.append(((2 * l + 1) * x * p[l] - l * p[l - 1]) / (l + 1))
    return np.array(p[:lmax + 1])


def j0(x):
    """Bessel J0 (Abramowitz–Stegun 9.4.1 e 9.4.3, erro < 5e-8)"""
    x = np.abs(np.asarray(x, float))
    y = np.empty_like(x)
    p = x <= 3
    u = (x[p] / 3) ** 2
    y[p] = 1 + u * (-2.2499997 + u * (1.2656208 + u * (-0.3163866 + u * (0.0444479 + u * (-0.0039444 + u * 0.00021)))))
    q = ~p
    u = 3 / x[q]
    f0 = 0.79788456 + u * (-7.7e-7 + u * (-0.0055274 + u * (-9.512e-5 + u * (0.00137237 + u * (-0.00072805 + u * 0.00014476)))))
    t0 = x[q] - 0.78539816 + u * (-0.04166397 + u * (-3.954e-5 + u * (0.00262573 + u * (-0.00054125 + u * (-0.00029333 + u * 0.00013558)))))
    y[q] = f0 * np.cos(t0) / np.sqrt(x[q])
    return y


def suave(a, b, x):
    u = np.clip((x - a) / (b - a), 0.0, 1.0)
    return u * u * (3 - 2 * u)


# ── gota pendente ─────────────────────────────────────────────────────────────────────────────

def perfil_pendente(beta, passo=2e-3, s_max=30.0):
    """gota pendente adimensional (raio do ápice = 1, z para cima a partir do ápice):
    x' = cos φ, z' = sen φ, φ' = 2 − β z − sen φ / x. RK4 do ápice até o pescoço (φ volta a 90°)."""
    def f(y):
        return np.array((math.cos(y[2]), math.sin(y[2]), 2.0 - beta * y[1] - math.sin(y[2]) / y[0]))
    e = 1e-3
    y = np.array((e, e * e / 2, e))
    pts = [(0.0, 0.0, 0.0), tuple(y)]
    equador = False
    for _ in range(int(s_max / passo)):
        k1 = f(y); k2 = f(y + 0.5 * passo * k1); k3 = f(y + 0.5 * passo * k2); k4 = f(y + passo * k3)
        y = y + (passo / 6) * (k1 + 2 * k2 + 2 * k3 + k4)
        if y[0] <= 1e-6:
            break
        pts.append(tuple(y))
        if y[2] > math.pi / 2:
            equador = True
        elif equador:
            break
    a = np.array(pts)
    return a[:, 0], a[:, 1], a[:, 2]


# número de Bond do ápice: sai das constantes, não de ajuste (o bulbo medido cabe em β ∈ [0,05; 0,13], ver testar_fisica.py)
BETA = G * RAIO_GOTA**2 / TENSAO
_CACHE = {}


def _bulbo(beta):
    if beta not in _CACHE:
        x, z, p = perfil_pendente(beta)
        _CACHE[beta] = (x / x.max(), z / x.max(), p)
    return _CACHE[beta]


def perfil_gota(raio_eq, raio_fio, altura, estrangula=0.0, ombro=0.78, afina=1.05, beta=BETA, n=240):
    """perfil (z, r) da gota presa ao fio, z a partir do ápice: bulbo de Young–Laplace até o ombro, afinamento C¹ até o
    fio e fio que engrossa devagar até o topo. estrangula ∈ [0, 1] fecha o pescoço até o rompimento (raio zero)."""
    x, z, p = _bulbo(beta)
    eq = int(np.argmax(x))
    j = eq + int(np.argmax(x[eq:] <= ombro)) if (x[eq:] <= ombro).any() else len(x) - 1
    xb, zb = x[:j + 1] * raio_eq, z[:j + 1] * raio_eq
    rj, zj = xb[-1], zb[-1]
    mj = math.cos(p[j]) / max(1e-6, math.sin(p[j]))
    L = afina * raio_eq
    u = np.linspace(0, 1, n // 3)[1:]
    h00, h10, h01 = 2 * u**3 - 3 * u**2 + 1, u**3 - 2 * u**2 + u, -2 * u**3 + 3 * u**2
    rc = np.maximum(h00 * rj + h10 * L * mj + h01 * raio_fio, 0.9 * raio_fio)
    zc = zj + u * L
    zf = zj + L
    w = np.linspace(0, 1, n // 4)[1:]
    zt = zf + w * (altura - zf)
    rt = raio_fio * (1 + 0.6 * w * w)
    zs = np.concatenate([zb, zc, zt])
    rs = np.concatenate([xb, rc, rt])
    if estrangula > 0:
        zp = zf - 0.12 * L
        largura = raio_fio * (1.6 - 0.9 * estrangula) + 0.25 * L * (1 - estrangula)
        rs = rs * (1 - estrangula * np.exp(-((zs - zp) / largura) ** 2))
    return zs, rs


def volume_revolucao(z, r):
    return float(np.pi * _trap(r * r, z))


class GotaLivre:
    """gota solta no rompimento: o centro de volume cai balístico; a forma relaxa pelos modos de Rayleigh
    (ω_l² = l(l−1)(l+2)σ/(ρR³), γ_l = (l−1)(2l+1)ν/R²), saindo do repouso a partir do perfil no instante do corte"""

    def __init__(self, z, r, z_base, v0=0.0, lmax=16):
        corte = int(np.argmax(r[1:] < 1e-6)) + 1 if (r[1:] < 1e-6).any() else len(r) - 1
        z, r = z[:corte + 1], r[:corte + 1]
        self.volume = volume_revolucao(z, r)
        self.raio = (3 * self.volume / (4 * np.pi)) ** (1 / 3)
        self.zc0 = z_base + float(_trap(z * r * r, z) / _trap(r * r, z))
        self.v0 = v0
        th = np.arctan2(r, z + z_base - self.zc0)
        rho = np.hypot(r, z + z_base - self.zc0)
        ordem = np.argsort(th)
        self.theta = np.linspace(0, np.pi, 181)
        rho = np.interp(self.theta, th[ordem], rho[ordem])
        P = legendre(lmax, np.cos(self.theta))
        f = rho / self.raio - 1
        self.l = np.arange(2, lmax + 1)
        self.a0 = np.array([(2 * l + 1) / 2 * _trap(f * P[l] * np.sin(self.theta), self.theta) for l in self.l])
        R = self.raio
        self.w = np.sqrt(self.l * (self.l - 1) * (self.l + 2) * TENSAO / R**3)
        self.g = (self.l - 1) * (2 * self.l + 1) * NU / R**2
        self.P = P[2:]

    def centro(self, t):
        return self.zc0 + self.v0 * t - 0.5 * G * t * t

    def velocidade(self, t):
        return self.v0 - G * t

    def forma(self, t):
        """ρ(θ) no tempo t depois do corte (θ = 0 aponta para cima)"""
        a = self.a0 * np.exp(-self.g * t) * (np.cos(self.w * t) + (self.g / self.w) * np.sin(self.w * t))
        return self.raio * (1 + a @ self.P)


class FioRompendo:
    """o fio que sobra no rompimento: a ponta recolhe a v_TC = √(σ/ρr) juntando massa numa conta, enquanto o modo mais
    instável de Rayleigh–Plateau (k r = 0,697, ω = 0,343 √(σ/ρr³)) cresce a partir de um ruído ε0 até estrangular; aí o fio
    vira um colar de gotas de raio 1,89 r (volume de um comprimento de onda). O fio é o rabo do derramamento: desce com a
    velocidade que tinha no corte (v_base) e cai livre, então as contas seguem a gota e entram na cratera uma a uma"""

    def __init__(self, z, r, eps0=0.02, semente=3, v_base=0.0):
        self.z, self.r = np.asarray(z, float), np.asarray(r, float)
        self.v_base = float(v_base)
        corpo = self.r[len(self.r) // 3:]
        self.r_med = float(np.median(corpo[corpo > 0]))
        self.k = 0.697 / self.r_med
        self.w = 0.343 * math.sqrt(TENSAO / self.r_med**3)
        self.eps0 = eps0
        self.t_quebra = math.log(0.9 / eps0) / self.w
        self.v_recuo = math.sqrt(TENSAO / self.r_med)
        rng = np.random.default_rng(semente)
        self.fase = rng.uniform(0, 2 * np.pi)
        lam = 2 * np.pi / self.k
        topo = self.z[-1]
        n = int((topo - self.z[0]) / lam)
        self.zc = topo - (np.arange(n) + 0.5) * lam + self.fase / self.k * 0.0
        self.jitter = rng.normal(0, 1.5, (n, 2))

    def ponta(self, t):
        """ponta que recolhe, na coordenada do fio (sem a queda)"""
        return self.z[0] + self.v_recuo * t

    def queda(self, t):
        return -self.v_base * t - 0.5 * G * t * t

    def perfil(self, t, n=480):
        """(z, r) do fio ainda inteiro: varicoso com amplitude ε0·e^{ωt}, conta na ponta que recolhe"""
        base = self.ponta(t)
        zz = np.linspace(base, self.z[-1], n)
        r0 = np.interp(zz, self.z, self.r)
        eps = min(self.eps0 * math.exp(self.w * t), 0.9)
        r = r0 * (1 + eps * np.cos(self.k * (zz - self.z[-1]))) * math.sqrt(max(1 - eps * eps / 2, 0.1))
        conta = 1.6 * self.r_med * (1 + 0.6 * min(t / self.t_quebra, 1.0))
        bulbo = np.sqrt(np.maximum(conta**2 - (zz - base - conta) ** 2, 0))
        r = np.where(zz < base + 2 * conta, np.maximum(bulbo, r * (zz > base + conta)), r)
        r[0] = r[-1] = 0
        return zz + self.queda(t), r

    def gotas(self, t):
        """depois do estrangulamento: [(centro, raio)] em cm (eixo do fio em x = y = 0)"""
        if t < self.t_quebra:
            return []
        dt = t - self.t_quebra
        base = self.ponta(self.t_quebra)
        out = []
        for j, zc in enumerate(self.zc):
            if zc <= base:
                continue
            raio = 1.89 * float(np.interp(zc, self.z, self.r))
            dx, dy = self.jitter[j] * dt
            out.append((np.array([dx, dy, zc + self.queda(t)]), raio))
        # a conta da ponta solta também, ainda recolhendo um pouco
        c = 1.6 * self.r_med * 1.6
        out.append((np.array([0.0, 0.0, base + c + self.v_recuo * 0.3 * dt + self.queda(t)]), c))
        return out


# ── piscina: ondulação e ondas anelares ─────────────────────────────────────────────────────

def omega(k):
    """dispersão capilar-gravitacional em águas profundas"""
    return np.sqrt(G * k + TENSAO * k**3)


def ondulacao(x, y, t, componentes, q=0.45):
    """soma de Gerstner com ω² = g k + (σ/ρ) k³: cristas arredondadas, cavados largos; (dx, dy, dz)"""
    dx, dy, dz = np.zeros_like(x), np.zeros_like(x), np.zeros_like(x)
    for amp, comprimento, angulo, fase in componentes:
        k = 2 * np.pi / comprimento
        cx, cy = math.cos(math.radians(angulo)), math.sin(math.radians(angulo))
        th = k * (cx * x + cy * y) - omega(k) * t + fase
        s, c = np.sin(th), np.cos(th)
        dz += amp * c
        dx -= q * amp * cx * s
        dy -= q * amp * cy * s
    return dx, dy, dz


class OndasAnelares:
    """Cauchy–Poisson linear com amortecimento viscoso, ω² = g k + (σ/ρ) k³.
    impulso (impacto): pressão impulsiva gaussiana de raio w; η(r, τ) = −A ∫ k² e^{−k²w²/4} (sen ωτ / ω) e^{−2νk²τ} J0(kr) dk —
    a mesma solução cava a cratera, devolve o centro para cima e solta o trem de ondas anelares.
    deslocamento: depressão gaussiana de volume V solta do repouso (cos ωτ)."""

    def __init__(self, largura, profundidade=None, volume=None, n_k=384, nu=NU):
        self.k = np.linspace(0, 9 / largura, n_k + 1)[1:]
        dk = self.k[1] - self.k[0]
        g = np.exp(-(self.k * largura) ** 2 / 4)
        self.w = omega(self.k)
        self.amort = 2 * nu * self.k**2
        self.impulso = profundidade is not None
        if self.impulso:
            base = self.k**2 * g * dk
            # escala: a cratera linear chega a `profundidade` no pico (procura numérica no centro)
            ts = np.linspace(1e-5, 0.02, 400)
            centro = np.array([np.sum(base * np.sin(self.w * t) / self.w * np.exp(-self.amort * t)) for t in ts])
            self.base = -base * profundidade / centro.max()
        else:
            self.base = self.k * (-(volume / (2 * np.pi)) * g) * dk

    def perfil(self, r, tau):
        if tau <= 0:
            return np.zeros_like(r) if self.impulso else j0(np.outer(r, self.k)) @ self.base
        f = np.sin(self.w * tau) / self.w if self.impulso else np.cos(self.w * tau)
        return j0(np.outer(r, self.k)) @ (self.base * f * np.exp(-self.amort * tau))


# ── coroa: lâmina de ejeção, aro, dedos e gotas ──────────────────────────────────────────────

# coroa do filme: lâmina de 52 mm³ (quase toda do líquido da piscina) que sobe ~14 mm nas laterais até ~10 ms e
# desaba sozinha até ~24 ms pelo Taylor–Culick da espessura local; laterais altas, fundo médio, frente baixa
# (velocidade, ângulos, tempos, raio da cratera, volume e assimetria saíram do ajuste da R02 contra a silhueta medida,
# com a dinâmica presa: pico entre 4 e 12 ms e menos de 10% da altura aos 24 ms)
COROA_FILME = {'u0': 498.31, 'alfa0': 49.12, 'alfa1': 31.06, 't_alfa': 0.00365, 't_u': 0.00209, 'raio_max': 0.12776, 'volume_lamina': 0.0523,
               'harmonicos': ((0.55, 0, 0.0), (0.39091, 2, 0.0), (0.12, 1, -math.pi / 2), (0.06, 3, 1.1), (0.05, 5, 2.3), (0.04, 7, 0.4))}


class Coroa:
    """cada elemento sai da borda da cratera no instante τe com velocidade U(θ, τe) num ângulo α(θ, τe) e segue balístico
    (lâmina cinemática de Yarin/Roisman). O aro come a lâmina a v_TC = √(2σ/ρh) (Taylor–Culick), junta massa (b ∝ √τ) e
    se rompe em dedos (Rayleigh–Plateau, λ ≈ 9b) que soltam gotas balísticas com cauda que recolhe."""

    def __init__(self, raio0=RAIO_GOTA, raio_max=0.24, t_cratera=0.0012, u0=300.0, t_u=0.0024, alfa0=40.0, alfa1=80.0,
                 t_alfa=0.0018, v_tc=55.0, harmonicos=((0.44, 0, 0.0), (0.36, 2, 0.0), (0.10, 3, 1.1), (0.07, 5, 2.3), (0.05, 7, 0.4)),
                 giro=0.0, h_topo=0.0012, h_base=0.011, b0=0.0025, b1=0.085, profundidade=0.2, t_fundo=0.003, t_volta=0.012,
                 n_dedos=26, semente=5, volume_lamina=None, t_q=0.0024):
        self.__dict__.update({k: v for k, v in locals().items() if k != 'self'})
        rng = np.random.default_rng(semente)
        n = n_dedos
        self.dedo_theta = (np.arange(n) + rng.uniform(-0.35, 0.35, n)) * 2 * np.pi / n
        self.dedo_v = rng.uniform(0.10, 0.22, n)
        self.dedo_t0 = rng.uniform(0.0006, 0.0016, n)
        self.dedo_crit = rng.uniform(5.0, 8.5, n)
        self.dedo_cv = rng.uniform(-0.35, 0.35, (n, 2))

    def amplitude(self, theta):
        a = np.zeros_like(theta, dtype=float) + self.harmonicos[0][0]
        for amp, n, fase in self.harmonicos[1:]:
            a = a + amp * np.cos(n * theta + fase)
        return np.clip(a, 0.08, None)

    def raio_cratera(self, te):
        return self.raio0 + (self.raio_max - self.raio0) * (1 - np.exp(-te / self.t_cratera))

    def elementos(self, theta, te, tau):
        """posições (Nθ, M, 3) dos elementos ejetados em te (M,) vistos em tau"""
        te = np.minimum(te, tau)[None, :]
        U = self.u0 * self.amplitude(theta)[:, None] * np.exp(-te / self.t_u)
        a = np.radians(self.alfa0 + (self.alfa1 - self.alfa0) * (1 - np.exp(-te / self.t_alfa)))
        dt = tau - te
        rr = self.raio_cratera(te) + U * np.cos(a) * dt
        z = U * np.sin(a) * dt - 0.5 * G * dt * dt
        ph = theta[:, None] + self.giro * dt
        return np.stack([rr * np.cos(ph), rr * np.sin(ph), z], -1)

    def aro(self, tau):
        """raio do aro: a massa recolhida cresce com √τ"""
        return self.b0 + self.b1 * math.sqrt(max(tau, 0.0))

    def material_do_aro(self, theta, tau, passos=96):
        """rótulo τe do material que está no aro: o aro avança na lâmina a v_TC em relação ao material,
        dτe/dτ = v_TC / |∂X/∂τe| (o estiramento da lâmina freia o avanço); RK2 em τ"""
        te = np.zeros(len(theta))
        if tau <= 0:
            return te
        h = tau / passos

        if self.volume_lamina:
            # Taylor–Culick com a espessura local da lâmina (conservação de massa, ver espessura)
            def taxa(te, t):
                S = self._estiramento(theta, te, t) + 1e-9
                return np.minimum(np.sqrt(2 * TENSAO / self.espessura(theta, te, t)) / S, 1.0)
        else:
            def taxa(te, t):
                return np.minimum(self.v_tc / (self._estiramento(theta, te, t) + 1e-9), 1.0)

        t = 0.0
        for _ in range(passos):
            k1 = taxa(te, t)
            k2 = taxa(np.minimum(te + h * k1, t + h), t + h)
            te = np.minimum(te + 0.5 * h * (k1 + k2), t + h)
            t += h
        return te

    def espessura(self, theta, te, tau):
        """h = q/(r·|∂X/∂τe|): a vazão ejetada por radiano em τe, q = q0·A(θ)·e^{−τe/t_q}, espalhada pela área que a lâmina
        ocupa agora (raio × estiramento)"""
        if not hasattr(self, '_q0'):
            media = float(np.mean(self.amplitude(np.linspace(0, 2 * np.pi, 360, endpoint=False))))
            self._q0 = self.volume_lamina / (2 * np.pi * self.t_q * media)
        S = self._estiramento(theta, te, tau) + 1e-9
        P = self._pontos(theta, te, tau)
        r = np.hypot(P[..., 0], P[..., 1])
        return np.maximum(self._q0 * self.amplitude(theta) * np.exp(-te / self.t_q) / (r * S), 1e-5)

    def _estiramento(self, theta, te, tau):
        """|∂X/∂τe| analítico (plano r–z): borda da cratera que anda, U e α que mudam com τe e o tempo de voo"""
        dt = tau - te
        U = self.u0 * self.amplitude(theta) * np.exp(-te / self.t_u)
        da = np.radians(self.alfa1 - self.alfa0)
        a = np.radians(self.alfa0) + da * (1 - np.exp(-te / self.t_alfa))
        dU = -U / self.t_u
        dA = da / self.t_alfa * np.exp(-te / self.t_alfa)
        dR = (self.raio_max - self.raio0) / self.t_cratera * np.exp(-te / self.t_cratera)
        ca, sa = np.cos(a), np.sin(a)
        r = dR + (dU * ca - U * dA * sa) * dt - U * ca
        z = (dU * sa + U * dA * ca) * dt - U * sa + G * dt
        return np.hypot(r, z)

    def _pontos(self, theta, te, tau):
        """elementos com um τe por azimute: (Nθ, 3)"""
        te = np.minimum(te, tau)
        U = self.u0 * self.amplitude(theta) * np.exp(-te / self.t_u)
        a = np.radians(self.alfa0 + (self.alfa1 - self.alfa0) * (1 - np.exp(-te / self.t_alfa)))
        dt = tau - te
        rr = self.raio_cratera(te) + U * np.cos(a) * dt
        z = U * np.sin(a) * dt - 0.5 * G * dt * dt
        ph = theta + self.giro * dt
        return np.stack([rr * np.cos(ph), rr * np.sin(ph), z], -1)

    def lamina(self, theta, tau, m=96, fino=360):
        """lâmina visível, do aro (u = 0) até onde entra na piscina (u = 1): (Nθ, m, 3) e comprimento visível"""
        n = len(theta)
        te_aro = self.material_do_aro(theta, tau)
        u = np.linspace(0, 1, fino)[None, :]
        te = te_aro[:, None] + u * (max(tau, 1e-9) - te_aro[:, None])
        X = np.stack([self._pontos(theta, te[:, k], tau) for k in range(fino)], 1)
        acima = X[..., 2] > 0.0
        fim = np.maximum(np.where(acima.all(1), fino - 1, np.argmin(acima, 1)), 1)
        valido = np.arange(fino)[None, :] <= fim[:, None]
        seg = np.linalg.norm(np.diff(X, axis=1), axis=-1) * valido[:, 1:]
        s = np.concatenate([np.zeros((n, 1)), np.cumsum(seg, 1)], 1)
        total = s[np.arange(n), fim]
        out = np.empty((n, m, 3))
        self.ultimo_te = np.empty((n, m))
        alvo = np.linspace(0, 1, m)
        for i in range(n):
            k = fim[i] + 1
            for c in range(3):
                out[i, :, c] = np.interp(alvo * total[i], s[i, :k], X[i, :k, c])
            self.ultimo_te[i] = np.interp(alvo * total[i], s[i, :k], te[i, :k])
        # sem nada acima da piscina, a lâmina vira um ponto na borda (a coroa desabou)
        sem = ~acima[:, 0]
        out[sem] = out[sem, -1:, :]
        out[:, :, 2] = np.where(sem[:, None], 0.0, out[:, :, 2])
        out[:, -1, 2] = np.minimum(out[:, -1, 2], 0.0)
        return out, np.where(sem, 0.0, total)

    def borda(self, th, t, e=2e-6):
        """aro no azimute th: posição, tangente para fora ao longo da lâmina e velocidade"""
        def ponto(tt):
            L, _ = self.lamina(np.array([th]), tt, m=8, fino=64)
            return L[0, 0], L[0, 0] - L[0, 1]
        p, d = ponto(t)
        p2, _ = ponto(t + e)
        return p, d / (np.linalg.norm(d) + 1e-12), (p2 - p) / e

    def cratera(self, r, r_borda, tau):
        """fundo da cratera: afunda até `profundidade` e volta; perfil liso que encontra a borda em z = 0"""
        if tau < self.t_fundo:
            d = self.profundidade * math.sin(0.5 * math.pi * tau / self.t_fundo)
        else:
            d = self.profundidade * max(0.0, math.cos(0.5 * math.pi * min(1.0, (tau - self.t_fundo) / (self.t_volta - self.t_fundo))))
        u = np.clip(r / np.maximum(r_borda, 1e-9), 0, 1)
        return -d * (1 - u * u) ** 1.5

    def _direcao(self, j, tang):
        lado = np.cross(tang, [0.0, 0.0, 1.0])
        lado /= np.linalg.norm(lado) + 1e-12
        d = tang + 0.6 * self.dedo_cv[j, 0] * lado + 0.3 * self.dedo_cv[j, 1] * np.array([0.0, 0.0, 1.0])
        return d / np.linalg.norm(d)

    def dedos(self, tau):
        """dedos do aro e gotas soltas: [(base, ponta, raio_base, raio_ponta)], [(centro, direção, raio, cauda)]"""
        dedos, gotas = [], []
        for j, th in enumerate(self.dedo_theta):
            t0 = self.dedo_t0[j]
            if tau <= t0:
                continue
            vf = self.dedo_v[j] * self.u0 * float(self.amplitude(np.array([th]))[0])
            # cada gota sai quando o dedo passa do comprimento crítico (≈ λ de Rayleigh–Plateau); o dedo recua e volta a crescer
            for k in range(2):
                td = t0 + self.dedo_crit[j] * self.aro(t0) * (k + 1) / vf
                if td >= tau:
                    break
                p, tang, vrim = self.borda(th, td)
                if p[2] <= 0:
                    break
                d = self._direcao(j, tang)
                b = self.aro(td)
                v = vrim + d * vf
                dt = tau - td
                c = p + d * self.dedo_crit[j] * b + v * dt + np.array([0.0, 0.0, -0.5 * G * dt * dt])
                if c[2] < -0.03:
                    continue
                vel = v + np.array([0.0, 0.0, -G * dt])
                raio = 1.89 * b * (1.0 if k == 0 else 0.62)
                gotas.append((c, vel / (np.linalg.norm(vel) + 1e-9), raio, 3.2 * raio * math.exp(-dt / 0.0012)))
            p, tang, _ = self.borda(th, tau)
            if p[2] <= 0:
                continue
            b = self.aro(tau)
            crit = self.dedo_crit[j] * b
            L = vf * (tau - t0)
            n_soltas = int(L // crit)
            L = L - n_soltas * crit * 0.55 if n_soltas else L
            dedos.append((p, p + self._direcao(j, tang) * min(L, crit), b, 1.35 * b))
        return dedos, gotas
