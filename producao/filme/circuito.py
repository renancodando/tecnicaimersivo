# RNCWEB · arte da placa para o Cycles: máscara de solda, trilhas de cobre em 45°, vias, ilhas e serigrafia
# uso: python3 producao/filme/circuito.py <pasta-de-saida>   (precisa de Pillow)
import math
import os
import random
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

SAIDA = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else 'producao/saida')
os.makedirs(SAIDA, exist_ok=True)
L, A = 1.44, 3.0
BL, BA, BY = L * 0.86, A * 0.4, A * 0.26
X0, Y0 = -BL / 2, BY - BA / 2
TAM = 4096
ESC = TAM / BL
random.seed(30)

cor = Image.new('RGB', (TAM, round(BA * ESC)), (17, 13, 11))
metal = Image.new('L', cor.size, 0)
dc, dm = ImageDraw.Draw(cor), ImageDraw.Draw(metal)
H = cor.size[1]


def px(x, y):
    return ((x - X0) * ESC, (1 - (y - Y0) / BA) * H)


COBRE, OURO, PRATA = (196, 104, 52), (214, 160, 84), (190, 188, 182)


def trilha(pts, larg=0.0042, c=COBRE):
    p = [px(*q) for q in pts]
    w = max(2, round(larg * ESC))
    dc.line(p, fill=c, width=w, joint='curve')
    dm.line(p, fill=235, width=w, joint='curve')
    for q in p:
        dc.ellipse((q[0] - w / 2, q[1] - w / 2, q[0] + w / 2, q[1] + w / 2), fill=c)
        dm.ellipse((q[0] - w / 2, q[1] - w / 2, q[0] + w / 2, q[1] + w / 2), fill=235)


def via(x, y, r=0.0062):
    cx, cy = px(x, y)
    R, r2 = r * ESC, r * ESC * 0.45
    dc.ellipse((cx - R, cy - R, cx + R, cy + R), fill=OURO)
    dm.ellipse((cx - R, cy - R, cx + R, cy + R), fill=255)
    dc.ellipse((cx - r2, cy - r2, cx + r2, cy + r2), fill=(6, 5, 4))
    dm.ellipse((cx - r2, cy - r2, cx + r2, cy + r2), fill=0)


def ilha(x, y, w, h, c=OURO):
    a, b = px(x - w / 2, y + h / 2), px(x + w / 2, y - h / 2)
    dc.rectangle((*a, *b), fill=c)
    dm.rectangle((*a, *b), fill=255)


def dentro(x, y, m=0.03):
    return X0 + m < x < -X0 - m and Y0 + m < y < Y0 + BA - m


SOC = (0.06, BY + 0.01)
ESCUDOS = [(-0.4 * L, BY + 0.06, 0.34, 0.2), (0.34 * L, BY + 0.02, 0.22, 0.3), (-0.08, BY + 0.21, 0.3, 0.12)]
CONECTORES = [(SOC[0] - 0.06, BY - 0.17, 0.2, 0.13), (-0.3 * L, BY - 0.13, 0.16, 0.05), (0.3 * L, BY - 0.15, 0.16, 0.05)]

# leque do QFP: sai do pino, dobra a 45° e termina numa via
for lado in range(4):
    ang = lado * math.pi / 2
    nx, ny = math.cos(ang + math.pi / 2), math.sin(ang + math.pi / 2)
    tx, ty = -ny, nx
    for i in range(18):
        u = (i - 8.5) * 0.0155
        bx, by = SOC[0] + nx * 0.168 + tx * u, SOC[1] + ny * 0.168 + ty * u
        ilha(bx, by, 0.012 if lado % 2 else 0.026, 0.026 if lado % 2 else 0.012)
        a1 = 0.02 + abs(u) * 0.35 + random.uniform(0, 0.02)
        p1 = (bx + nx * a1, by + ny * a1)
        s = 1 if u > 0 else -1
        d2 = random.uniform(0.04, 0.16)
        p2 = (p1[0] + (nx + tx * s) * d2 * 0.7071, p1[1] + (ny + ty * s) * d2 * 0.7071)
        d3 = random.uniform(0.02, 0.12)
        p3 = (p2[0] + nx * d3, p2[1] + ny * d3)
        if dentro(*p3):
            trilha([(bx, by), p1, p2, p3])
            via(*p3)

# barramentos paralelos entre o processador, as blindagens e os conectores
for (ax, ay), (bx, by), n in (((SOC[0] - 0.2, SOC[1] - 0.05), (-0.4 * L + 0.1, BY + 0.06), 9), ((SOC[0] + 0.2, SOC[1] + 0.02), (0.34 * L - 0.08, BY + 0.05), 8),
                               ((SOC[0] - 0.03, SOC[1] - 0.2), (CONECTORES[0][0], CONECTORES[0][1] + 0.08), 10), ((SOC[0] - 0.08, SOC[1] + 0.2), (-0.08, BY + 0.16), 7),
                               ((-0.4 * L, BY - 0.05), (-0.3 * L, BY - 0.1), 8), ((0.34 * L, BY - 0.14), (0.3 * L, BY - 0.12), 6)):
    for k in range(n):
        o = (k - n / 2) * 0.011
        meio = (ax + (bx - ax) * 0.5 + o, ay + o)
        trilha([(ax + o * 0.3, ay + o), meio, (meio[0] + (by - ay), by + o) if abs(by - ay) < abs(bx - meio[0]) else (bx + o, meio[1] + (bx - meio[0])), (bx + o, by + o)], 0.0034)

# trilhas avulsas, vias de costura e pontos de teste espalhados
for _ in range(110):
    x, y = random.uniform(X0 + 0.05, -X0 - 0.05), random.uniform(Y0 + 0.05, Y0 + BA - 0.05)
    if math.hypot(x - SOC[0], y - SOC[1]) < 0.22:
        continue
    pts = [(x, y)]
    for _ in range(random.randint(1, 3)):
        d = random.uniform(0.06, 0.2)
        a = random.choice((0, 0, 90, 90, 180, 270, 45, 135))
        x, y = x + math.cos(math.radians(a)) * d, y + math.sin(math.radians(a)) * d
        pts.append((x, y))
    if all(dentro(*q) for q in pts):
        trilha(pts, random.choice((0.003, 0.0042, 0.006)))
        via(*pts[-1], random.choice((0.005, 0.0062)))
for _ in range(140):
    via(random.uniform(X0 + 0.03, -X0 - 0.03), random.uniform(Y0 + 0.03, Y0 + BA - 0.03), 0.0045)
for _ in range(8):
    x, y = random.uniform(X0 + 0.06, -X0 - 0.06), random.uniform(Y0 + 0.04, Y0 + 0.2)
    cx, cy = px(x, y)
    R = 0.011 * ESC
    dc.ellipse((cx - R, cy - R, cx + R, cy + R), fill=PRATA)
    dm.ellipse((cx - R, cy - R, cx + R, cy + R), fill=255)

# ilhas dos conectores e das blindagens
for x, y, w, h in CONECTORES:
    for k in range(16):
        for f in (-1, 1):
            ilha(x - w * 0.42 + k * w * 0.84 / 15, y + f * h * 0.28, 0.006, 0.02)
for x, y, w, h in ESCUDOS:
    a, b = px(x - w / 2 - 0.006, y + h / 2 + 0.006), px(x + w / 2 + 0.006, y - h / 2 - 0.006)
    dc.rectangle((*a, *b), outline=PRATA, width=round(0.007 * ESC))
    dm.rectangle((*a, *b), outline=255, width=round(0.007 * ESC))

# serigrafia: contornos e a marca da placa
branco = (226, 220, 208)
for x, y, w, h in ESCUDOS + CONECTORES:
    a, b = px(x - w / 2 - 0.016, y + h / 2 + 0.016), px(x + w / 2 + 0.016, y - h / 2 - 0.016)
    dc.rectangle((*a, *b), outline=branco, width=4)
try:
    fonte = ImageFont.truetype('DejaVuSans.ttf', round(0.03 * ESC))
except OSError:
    fonte = ImageFont.load_default()
dc.text(px(X0 + 0.07, Y0 + 0.09), 'RNCWEB  ·  RW-01  ·  REV 3.0', fill=branco, font=fonte)
dc.text(px(SOC[0] - 0.09, SOC[1] - 0.2), 'U1', fill=branco, font=fonte)

# a máscara de solda não é chapada: leve variação de tom e o cobre levemente difuso por baixo do verniz
ruido = Image.effect_noise(cor.size, 18).filter(ImageFilter.GaussianBlur(6)).convert('RGB')
cor = Image.blend(cor, Image.blend(cor, ruido, 0.5), 0.12)
cor.save(os.path.join(SAIDA, 'circuito-cor.png'), optimize=True)
metal.filter(ImageFilter.GaussianBlur(1.2)).save(os.path.join(SAIDA, 'circuito-metal.png'), optimize=True)
print('RNCWEB · circuito', cor.size)
