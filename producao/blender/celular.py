# RNCWEB · smartphone premium modelado por script no Blender 4.2 — exterior, internos e variantes da vitrine
# uso: blender -b --factory-startup --python producao/blender/celular.py -- <pasta-de-saida> [--render]
# eixos: x largura, y altura, z espessura (frente em +z); 1 unidade = 49,65 mm (71,5 × 147,6 × 7,8 mm)
import math
import os
import random
import sys

import bpy
import bmesh

sys.path.append(os.path.dirname(__file__))
from base import (GANCHOS, cena_limpa, material, colecao, vazio, objeto, prisma, anel, caixa, cilindro, toro, coroa, fita,  # noqa: E402
                  poligono_extrudado, unir, subtrair, uv_planar)

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv and __name__ == '__main__' else []
SAIDA = os.path.abspath(ARGS[0] if ARGS else 'producao/saida')
RENDER = '--render' in ARGS
os.makedirs(SAIDA, exist_ok=True)

L, A, P, R = 1.44, 3.0, 0.16, 0.21
Z = {'vidro': 0.071, 'moldura': 0.0, 'cameras': 0.004, 'placa': -0.012, 'bateria': -0.022, 'carcaca': -0.066}
CAM = (L * 0.22, A * 0.34)  # centro do módulo traseiro visto pela frente (canto superior direito)

cena_limpa()

# ── materiais (o navegador troca por equivalentes PBR pelo nome) ─────────────────────────────
material('bronze', (0.62, 0.40, 0.27), metal=1, rug=0.2, verniz=0.4)
material('bronzeEscovado', (0.52, 0.34, 0.23), metal=1, rug=0.36, anis=0.6)
material('titanio', (0.62, 0.60, 0.58), metal=1, rug=0.3)
material('vidro', (0.02, 0.02, 0.02), rug=0.02, transm=1.0, ior=1.52)
material('vidroTraseiro', (0.06, 0.05, 0.045), metal=0.1, rug=0.22, verniz=1)
material('tela', (0.004, 0.004, 0.004), rug=0.08)
material('preto', (0.008, 0.007, 0.007), metal=0.2, rug=0.45)
material('lente', (0.01, 0.012, 0.016), metal=0.2, rug=0.02, verniz=1, verniz_rug=0.0)
material('luzFlash', (0.93, 0.86, 0.74), rug=0.3)
material('plastico', (0.05, 0.045, 0.04), rug=0.6)
material('pcb', (0.04, 0.03, 0.025), metal=0.1, rug=0.45, verniz=0.6, verniz_rug=0.2)
material('encapsulamento', (0.015, 0.014, 0.013), rug=0.62)
material('ouro', (0.78, 0.55, 0.3), metal=1, rug=0.26)
material('estanho', (0.74, 0.73, 0.71), metal=1, rug=0.22)
material('ceramica', (0.42, 0.31, 0.2), rug=0.5)
material('resistor', (0.02, 0.02, 0.02), rug=0.55)
material('tantalo', (0.58, 0.32, 0.08), rug=0.4)
material('blindagem', (0.7, 0.69, 0.67), metal=1, rug=0.34)
material('grafite', (0.03, 0.028, 0.026), metal=0.25, rug=0.32, verniz=0.6)
material('flexivel', (0.72, 0.36, 0.1), metal=0.15, rug=0.42)
material('bateria', (0.035, 0.034, 0.036), metal=0.1, rug=0.5, verniz=0.3)
material('adesivo', (0.82, 0.79, 0.73), rug=0.7)
material('cobre', (0.84, 0.44, 0.25), metal=1, rug=0.24)
material('parafuso', (0.56, 0.55, 0.53), metal=1, rug=0.25)

EXT = colecao('exterior')
INT = colecao('interno')
camadas = {}


def camada(nome, col):
    camadas[nome] = vazio(nome, col, (0, 0, Z.get(nome.replace('_interna', ''), 0)))
    return camadas[nome]


# ── VIDRO FRONTAL + DISPLAY ───────────────────────────────────────────────────────────────────
g = camada('vidro', EXT)
objeto('vidro_frontal', prisma(L - 0.012, A - 0.012, 0.014, R - 0.006, bisel=0.005, segb=3, seg=14), 'vidro', EXT, g)
objeto('borda_display', prisma(L - 0.014, A - 0.014, 0.001, R - 0.008, seg=14, z=-0.0095), 'preto', EXT, g)
objeto('display', prisma(L - 0.07, A - 0.07, 0.0008, R - 0.035, seg=14, z=-0.0085), 'tela', EXT, g)
objeto('ilha', prisma(0.24, 0.072, 0.0012, 0.036, seg=8, y=A / 2 - 0.12, z=-0.0078), 'preto', EXT, g)
objeto('auricular', prisma(0.2, 0.01, 0.004, 0.005, seg=4, y=A / 2 - 0.034, z=-0.004), 'preto', EXT, g)

# ── MOLDURA (estrutura) ──────────────────────────────────────────────────────────────────────
g = camada('moldura', EXT)
moldura = objeto('moldura_metal', anel(L, A, R, 0.034, P - 0.012, bisel_ext=0.014, bisel_int=0.003, seg=16), 'bronze', EXT, g)
cortes = []
cortes.append(objeto('_usbc', prisma(0.17, 0.056, 0.2, 0.028, seg=8), 'preto', EXT))
cortes[-1].rotation_euler = (math.pi / 2, 0, 0)
cortes[-1].location = (0, -A / 2, 0)
for lado in (-1, 1):
    for k in range(6):
        c = objeto('_furo', cilindro(0.0115, 0.2, seg=12, eixo='Y'), 'preto', EXT)
        c.location = (lado * (0.24 + k * 0.042), -A / 2, 0)
        cortes.append(c)
c = objeto('_mic', cilindro(0.009, 0.2, seg=10, eixo='Y'), 'preto', EXT)
c.location = (0, A / 2, 0.02)
cortes.append(c)
bpy.context.view_layer.update()
subtrair(moldura, cortes)
# fundo do conector e da grade do alto-falante: sem isso os furos mostram o vazio
objeto('usbc_interno', unir(caixa(0.16, 0.03, 0.05, 0.012, y=-A / 2 + 0.032), caixa(0.1, 0.03, 0.012, 0.004, y=-A / 2 + 0.018)), 'preto', EXT, g)
objeto('grade_fundo', unir(*[caixa(0.25, 0.02, 0.04, 0.006, x=s * 0.345, y=-A / 2 + 0.03) for s in (-1, 1)]), 'preto', EXT, g)
botoes = [caixa(0.026, 0.36, 0.058, 0.012, x=L / 2 + 0.006, y=A * 0.17, segb=3)]
for y, h in ((A * 0.35, 0.1), (A * 0.25, 0.2), (A * 0.14, 0.2)):
    botoes.append(caixa(0.026, h, 0.058, 0.012, x=-L / 2 - 0.006, y=y, segb=3))
objeto('botoes', unir(*botoes), 'bronze', EXT, g)
faixas = [caixa(0.012, 0.0365, P - 0.05, x=L * 0.3, y=A / 2 - 0.0177), caixa(0.012, 0.0365, P - 0.05, x=-L * 0.3, y=-A / 2 + 0.0177),
          caixa(0.0365, 0.012, P - 0.05, x=L / 2 - 0.0177, y=A * 0.38), caixa(0.0365, 0.012, P - 0.05, x=-L / 2 + 0.0177, y=-A * 0.38)]
objeto('antenas', unir(*faixas), 'plastico', EXT, g)

# ── CARCAÇA EXTERNA: vidro traseiro ──────────────────────────────────────────────────────────
g = camada('carcaca', EXT)
objeto('vidro_traseiro', prisma(L - 0.012, A - 0.012, 0.014, R - 0.006, bisel=0.004, segb=3, seg=14, z=-0.004), 'vidroTraseiro', EXT, g)


def torre(x, y, z0, raio, partes):
    """lente traseira em degraus: anel metálico, anel preto, vidro de safira e elementos internos"""
    if 'lente' in GANCHOS:
        return GANCHOS['lente'](x, y, z0, raio, partes)
    alt = 0.038
    partes.setdefault('bronze', []).append(cilindro(raio, alt, seg=40, x=x, y=y, z=z0 - alt / 2, bisel=0.008, segb=3))
    partes.setdefault('preto', []).append(cilindro(raio * 0.86, 0.004, seg=40, x=x, y=y, z=z0 - alt - 0.0005))
    partes.setdefault('lente', []).append(cilindro(raio * 0.76, 0.003, seg=40, x=x, y=y, z=z0 - alt - 0.002))
    partes.setdefault('titanio', []).append(toro(raio * 0.5, 0.004, seg=32, segt=6, x=x, y=y, z=z0 - alt - 0.0035))
    partes.setdefault('preto', []).append(cilindro(raio * 0.3, 0.002, seg=24, x=x, y=y, z=z0 - alt - 0.0042))


def modulo(nome, forma):
    """o módulo de câmeras é a assinatura de cada família da vitrine"""
    no = vazio(f'modulo_{forma}', EXT)
    partes = {}
    cx, cy = CAM
    base = -0.011
    if forma == 'prisma':
        partes['vidroTraseiro'] = [prisma(0.62, 0.62, 0.02, 0.135, bisel=0.008, segb=3, x=cx, y=cy, z=base - 0.01)]
        topo = base - 0.02
        for dx, dy in ((0.135, 0.135), (0.135, -0.135), (-0.135, 0.0)):
            torre(cx + dx, cy + dy, topo, 0.104, partes)
        partes['luzFlash'] = [cilindro(0.034, 0.004, seg=24, x=cx - 0.16, y=cy + 0.18, z=topo - 0.002)]
        partes['lente'].append(cilindro(0.028, 0.004, seg=24, x=cx - 0.16, y=cy - 0.18, z=topo - 0.002))
    elif forma == 'coluna':
        for k in range(3):
            torre(L * 0.3, A * 0.4 - k * 0.25, base, 0.09, partes)
        partes['luzFlash'] = [cilindro(0.03, 0.006, seg=24, x=L * 0.18, y=A * 0.4, z=base - 0.003)]
    elif forma == 'placa':
        partes['vidroTraseiro'] = [prisma(0.8, 0.5, 0.022, 0.13, bisel=0.008, segb=3, x=L * 0.14, y=A * 0.36, z=base - 0.011)]
        topo = base - 0.022
        torre(L * 0.14 + 0.18, A * 0.36, topo, 0.15, partes)
        torre(L * 0.14 - 0.18, A * 0.36, topo, 0.11, partes)
    else:
        partes['vidroTraseiro'] = [cilindro(0.36, 0.022, seg=64, x=0, y=A * 0.3, z=base - 0.011, bisel=0.008, segb=3)]
        topo = base - 0.022
        for dx, dy in ((-0.13, 0.1), (0.13, 0.1), (0.0, -0.13)):
            torre(dx, A * 0.3 + dy, topo, 0.1, partes)
    for mat, lista in partes.items():
        objeto(f'{nome}_{mat}', unir(*lista), mat, EXT, no)
    return no


for forma in ('prisma', 'coluna', 'placa', 'disco'):
    modulo(f'modulo_{forma}', forma)

# ── CÂMERAS INTERNAS ─────────────────────────────────────────────────────────────────────────
g = camada('cameras', INT)
cx, cy = CAM
blocos, barris, vidros, fitas_cam, rotulos = [], [], [], [], []
for dx, dy, s in ((0.135, 0.135, 1.0), (0.135, -0.135, 0.92), (-0.135, 0.0, 0.85)):
    x, y = cx + dx, cy + dy
    blocos.append(caixa(0.2 * s, 0.2 * s, 0.05, 0.012, x=x, y=y, z=0.004))
    rotulos.append(caixa(0.12 * s, 0.07 * s, 0.002, 0.002, x=x, y=y + 0.02, z=0.03))
    barris.append(cilindro(0.075 * s, 0.05, seg=32, x=x, y=y, z=-0.042, bisel=0.006))
    vidros.append(cilindro(0.06 * s, 0.003, seg=32, x=x, y=y, z=-0.068))
    fitas_cam.append(fita([(x - 0.1 * s, y, 0.01), (x - 0.2, y - 0.04, 0.03), (cx - 0.36, cy - 0.2, 0.02), (cx - 0.42, cy - 0.32, -0.005)], 0.05, 0.004))
objeto('camera_corpos', unir(*blocos), 'blindagem', INT, g)
objeto('camera_rotulos', unir(*rotulos), 'grafite', INT, g)
objeto('camera_barris', unir(*barris), 'grafite', INT, g)
objeto('camera_vidros', unir(*vidros), 'lente', INT, g)
objeto('camera_fitas', unir(*fitas_cam), 'flexivel', INT, g)
objeto('camera_suporte', anel(0.64, 0.64, 0.12, 0.03, 0.03, bisel_ext=0.004, seg=10, z=0.0), 'titanio', INT, g).location = (cx, cy, 0)
objeto('camera_frontal', unir(caixa(0.09, 0.09, 0.05, 0.01, x=0.05, y=A / 2 - 0.12, z=0.01), caixa(0.07, 0.07, 0.04, 0.008, x=-0.07, y=A / 2 - 0.12, z=0.01)), 'blindagem', INT, g)
objeto('camera_frontal_lentes', unir(cilindro(0.028, 0.012, seg=24, x=0.05, y=A / 2 - 0.12, z=0.04), cilindro(0.02, 0.012, seg=24, x=-0.07, y=A / 2 - 0.12, z=0.035)), 'lente', INT, g)

# ── PLACA PRINCIPAL ──────────────────────────────────────────────────────────────────────────
g = camada('placa', INT)
BL, BA, BY = L * 0.86, A * 0.4, A * 0.26
TOPO = 0.011
placa = objeto('placa_pcb', prisma(BL, BA, 0.022, 0.06, bisel=0.003, seg=8, y=BY), 'pcb', INT, g)
uv_planar(placa, -BL / 2, BY - BA / 2, BL, BA)
SOC = (0.06, BY + 0.01)
objeto('soc', caixa(0.28, 0.28, 0.03, 0.006, x=SOC[0], y=SOC[1], z=TOPO + 0.016), 'encapsulamento', INT, g)
objeto('soc_marca', cilindro(0.012, 0.002, seg=16, x=SOC[0] - 0.1, y=SOC[1] + 0.1, z=TOPO + 0.031), 'grafite', INT, g)

pino = bpy.data.meshes.new('pino_qfp')
bm = fita([(0.137, 0, 0.022), (0.148, 0, 0.022), (0.156, 0, 0.004), (0.18, 0, 0.0015)], 0.0075, 0.0022, passos=2)
bm.to_mesh(pino)
bm.free()
pino.materials.append(bpy.data.materials['ouro'])
for lado in range(4):
    ang = lado * math.pi / 2
    for i in range(18):
        u = (i - 8.5) * 0.0155
        o = objeto('pino', None, None, INT, g, malha=pino)
        o.rotation_euler = (0, 0, ang)
        o.location = (SOC[0] - math.sin(ang) * u, SOC[1] + math.cos(ang) * u, TOPO)

ESCUDOS = [(-0.4 * L, BY + 0.06, 0.34, 0.2), (0.34 * L, BY + 0.02, 0.22, 0.3), (-0.08, BY + 0.21, 0.3, 0.12)]
objeto('blindagens', unir(*[prisma(w, h, 0.028, 0.012, bisel=0.004, segb=2, seg=4, x=x, y=y, z=TOPO + 0.014) for x, y, w, h in ESCUDOS]
                         + [prisma(w - 0.03, h - 0.03, 0.003, 0.008, seg=4, x=x, y=y, z=TOPO + 0.0295) for x, y, w, h in ESCUDOS]), 'blindagem', INT, g)
CONECTORES = [(SOC[0] - 0.06, BY - 0.17, 0.2, 0.13), (-0.3 * L, BY - 0.13, 0.16, 0.05), (0.3 * L, BY - 0.15, 0.16, 0.05)]
objeto('conectores', unir(*[caixa(w, h, 0.026, 0.006, x=x, y=y, z=TOPO + 0.013) for x, y, w, h in CONECTORES]), 'plastico', INT, g)
contato = bpy.data.meshes.new('contato')
bm = caixa(0.004, 0.012, 0.004, 0.0)
bm.to_mesh(contato)
bm.free()
contato.materials.append(bpy.data.materials['ouro'])
for x, y, w, h in CONECTORES[1:]:
    for fila in (-1, 1):
        for k in range(16):
            o = objeto('contato', None, None, INT, g, malha=contato)
            o.location = (x - w * 0.42 + k * w * 0.84 / 15, y + fila * h * 0.28, TOPO + 0.027)

# passivos SMD: corpo + terminais estanhados, amostrados com rejeição em volta dos chips
def tipo_smd(nome, comp, larg, alt, corpo):
    me = bpy.data.meshes.new(nome)
    # chanfro de um segmento só no corpo: no macro ele pega luz, e o custo fica em ~44 triângulos
    b = caixa(comp * 0.72, larg, alt * 0.96, min(larg, alt) * 0.14, z=alt / 2, segb=1)
    t = unir(caixa(comp * 0.16, larg * 1.02, alt, x=-comp * 0.42, z=alt / 2), caixa(comp * 0.16, larg * 1.02, alt, x=comp * 0.42, z=alt / 2))
    junto = bmesh.new()
    tmp = bpy.data.meshes.new('_t')
    for bmx, idx in ((b, 0), (t, 1)):
        bmx.to_mesh(tmp)
        n0 = len(junto.faces)
        junto.from_mesh(tmp)
        junto.faces.ensure_lookup_table()
        for f in list(junto.faces)[n0:]:
            f.material_index = idx
        bmx.free()
    bpy.data.meshes.remove(tmp)
    for f in junto.faces:
        f.smooth = False
    junto.to_mesh(me)
    junto.free()
    me.materials.append(bpy.data.materials[corpo])
    me.materials.append(bpy.data.materials['estanho'])
    return me


TIPOS = [(tipo_smd('c0402', 0.02, 0.01, 0.01, 'ceramica'), 0.45), (tipo_smd('r0402', 0.02, 0.01, 0.006, 'resistor'), 0.25),
         (tipo_smd('c0603', 0.032, 0.016, 0.016, 'ceramica'), 0.18), (tipo_smd('t1206', 0.06, 0.034, 0.028, 'tantalo'), 0.04)]
indutor = bpy.data.meshes.new('indutor')
bm = caixa(0.05, 0.05, 0.026, 0.008, z=0.013)
bm.to_mesh(indutor)
bm.free()
indutor.materials.append(bpy.data.materials['grafite'])
rnd = random.Random(5)
ocupado = [(SOC[0], SOC[1], 0.2, 0.2)] + [(x, y, w / 2 + 0.015, h / 2 + 0.015) for x, y, w, h in ESCUDOS + CONECTORES]


def livre(x, y, folga):
    if abs(x) > BL / 2 - 0.05 or abs(y - BY) > BA / 2 - 0.05:
        return False
    return all(abs(x - ox) > ow + folga or abs(y - oy) > oh + folga for ox, oy, ow, oh in ocupado)


def colocar(me, x, y, rot):
    o = objeto(me.name, None, None, INT, g, malha=me)
    o.location = (x, y, TOPO)
    o.rotation_euler = (0, 0, rot)


# anel de desacoplamento em volta do processador
for k in range(44):
    ang = 2 * math.pi * k / 44
    d = 0.225 + 0.012 * (k % 2)
    colocar(TIPOS[0][0] if k % 3 else TIPOS[1][0], SOC[0] + math.cos(ang) * d * 1.05, SOC[1] + math.sin(ang) * d, ang + math.pi / 2)
for x, y in ((-0.22, BY - 0.32), (0.44, BY - 0.36), (-0.52, BY + 0.38)):
    colocar(indutor, x, y, 0)
colocados, tentativas = 0, 0
while colocados < 300 and tentativas < 20000:
    tentativas += 1
    x, y = rnd.uniform(-BL / 2, BL / 2), rnd.uniform(BY - BA / 2, BY + BA / 2)
    if not livre(x, y, 0.02):
        continue
    sorteio, acumulado = rnd.random(), 0.0
    for me, peso in TIPOS:
        acumulado += peso
        if sorteio <= acumulado:
            break
    # passivos chegam em fileiras, como na montagem SMT real
    rot = 0 if rnd.random() < 0.5 else math.pi / 2
    for k in range(1 + int(rnd.random() * 4)):
        xx = x + (0 if rot else k * 0.03)
        yy = y + (k * 0.03 if rot == 0 else 0)
        if livre(xx, yy, 0.012):
            colocar(me, xx, yy, rot)
            colocados += 1
            ocupado.append((xx, yy, 0.014, 0.014))
objeto('placa_fita', fita([(0.3 * L, BY - 0.15, TOPO + 0.02), (0.3 * L, BY - 0.33, 0.05), (0.22 * L, -A * 0.02, 0.02)], 0.05, 0.004), 'flexivel', INT, g)
objeto('placa_parafusos', unir(*[cilindro(0.02, 0.012, seg=20, x=x, y=y, z=TOPO + 0.006, bisel=0.003) for x, y in
                                 ((-BL / 2 + 0.06, BY + BA / 2 - 0.06), (BL / 2 - 0.06, BY + BA / 2 - 0.06), (-BL / 2 + 0.06, BY - BA / 2 + 0.06), (BL / 2 - 0.06, BY - BA / 2 + 0.06))]),
       'parafuso', INT, g)

# ── BATERIA ──────────────────────────────────────────────────────────────────────────────────
g = camada('bateria', INT)
BY2 = -A * 0.2
objeto('bateria_celula', prisma(L * 0.74, A * 0.44, 0.05, 0.05, bisel=0.016, segb=4, seg=10, y=BY2), 'bateria', INT, g)
raio = [(0.02, 0.12), (-0.06, -0.01), (-0.005, -0.01), (-0.03, -0.12), (0.06, 0.02), (0.005, 0.02)]
objeto('bateria_raio', poligono_extrudado([(x * 1.6, y * 1.6) for x, y in raio], 0.003, y=BY2 + 0.08, z=0.025), 'cobre', INT, g)
objeto('bateria_linhas', unir(caixa(L * 0.5, 0.012, 0.002, x=0, y=BY2 - 0.24, z=0.0255), caixa(L * 0.36, 0.012, 0.002, x=0, y=BY2 - 0.29, z=0.0255)), 'titanio', INT, g)
objeto('bateria_abas', unir(*[caixa(0.12, 0.2, 0.002, 0.004, x=s * 0.25, y=BY2 - A * 0.22 - 0.06, z=-0.024) for s in (-1, 1)]), 'adesivo', INT, g)
objeto('bateria_fita', fita([(L * 0.28, BY2 + A * 0.22 - 0.02, 0.01), (L * 0.34, BY2 + A * 0.26, 0.05), (L * 0.36, BY2 + A * 0.32, 0.1), (L * 0.3, BY2 + A * 0.37, 0.18)], 0.055, 0.004), 'flexivel', INT, g)
objeto('bateria_conector', caixa(0.1, 0.06, 0.02, 0.005, x=L * 0.3, y=BY2 + A * 0.37, z=0.19), 'plastico', INT, g)

# ── CARCAÇA INTERNA: chapa usinada, bobina de carga, ímãs, motor de vibração, alto-falante ───
g = camada('carcaca_interna', INT)
chapa = objeto('chapa', prisma(L - 0.08, A - 0.08, 0.006, R - 0.04, bisel=0.002, seg=12, z=0.007), 'titanio', INT, g)
uv_planar(chapa, -(L - 0.08) / 2, -(A - 0.08) / 2, L - 0.08, A - 0.08)
objeto('parede', anel(L - 0.03, A - 0.03, R - 0.015, 0.02, 0.05, bisel_ext=0.004, bisel_int=0.002, seg=12, z=0.03), 'bronze', INT, g)
BOB = (0, -A * 0.06)
objeto('ferrite', cilindro(0.39, 0.003, seg=64, x=BOB[0], y=BOB[1], z=0.0115), 'preto', INT, g)
espiras = [coroa(0.15 + k * 0.016, 0.15 + k * 0.016 + 0.011, 0.002, seg=48, x=BOB[0], y=BOB[1], z=0.0142) for k in range(14)]
objeto('bobina', unir(*espiras), 'cobre', INT, g)
objeto('imas', unir(*[coroa(0.405, 0.445, 0.004, seg=6, x=BOB[0], y=BOB[1], z=0.0125, a0=2 * math.pi * k / 18 + 0.02, a1=2 * math.pi * (k + 1) / 18 - 0.02) for k in range(18)]), 'grafite', INT, g)
objeto('vibracao', unir(caixa(0.46, 0.16, 0.04, 0.02, x=-L * 0.18, y=-A * 0.43, z=0.03), caixa(0.5, 0.03, 0.006, 0.002, x=-L * 0.18, y=-A * 0.43 + 0.09, z=0.012)), 'grafite', INT, g)
objeto('alto_falante', caixa(0.22, 0.12, 0.04, 0.03, x=L * 0.25, y=-A * 0.43, z=0.03), 'blindagem', INT, g)
objeto('chapa_parafusos', unir(*[cilindro(0.02, 0.012, seg=20, x=x, y=y, z=0.016, bisel=0.003) for x, y in
                                 ((-L * 0.4, A * 0.44), (L * 0.4, A * 0.44), (-L * 0.4, -A * 0.36), (L * 0.4, -A * 0.36))]), 'parafuso', INT, g)

bpy.context.view_layer.update()


if __name__ == '__main__':
    # ── OCLUSÃO AMBIENTE assada no Cycles (placa e chapa), uma camada por vez ────────────────────
    def assar_ao(obj, nome_img, tam):
        cena = bpy.context.scene
        cena.render.engine = 'CYCLES'
        cena.cycles.device = 'CPU'
        cena.cycles.samples = 96
        if not cena.world:
            cena.world = bpy.data.worlds.new('mundo')
        cena.world.use_nodes = True
        cena.world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
        cena.world.light_settings.distance = 0.12
        pai = obj.parent
        for o in bpy.data.objects:
            o.hide_render = o.type == 'MESH' and o.parent is not pai
        img = bpy.data.images.new(nome_img, tam, tam, alpha=False, float_buffer=False)
        mat = obj.data.materials[0]
        no = mat.node_tree.nodes.new('ShaderNodeTexImage')
        no.image = img
        mat.node_tree.nodes.active = no
        for o in bpy.context.view_layer.objects:
            o.select_set(False)
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        cena.render.bake.target = 'IMAGE_TEXTURES'
        cena.render.bake.margin = 8
        bpy.ops.object.bake(type='AO')
        img.file_format = 'WEBP'
        img.save(filepath=os.path.join(SAIDA, f'{nome_img}.webp'), quality=82)
        mat.node_tree.nodes.remove(no)
        for o in bpy.data.objects:
            o.hide_render = False


    assar_ao(placa, 'placa-ao', 512)
    assar_ao(chapa, 'chapa-ao', 256)


    # ── EXPORTAÇÃO ───────────────────────────────────────────────────────────────────────────────
    def exportar(col, arquivo):
        for o in bpy.context.view_layer.objects:
            o.select_set(o.name in col.all_objects and not o.name.startswith('_'))
        bpy.ops.export_scene.gltf(filepath=os.path.join(SAIDA, arquivo), export_format='GLB', use_selection=True, export_yup=False,
                                  export_apply=True, export_materials='EXPORT', export_vertex_color='NONE', export_normals=True,
                                  export_texcoords=True, export_extras=True, export_copyright='RNCWEB', export_cameras=False, export_lights=False)


    bpy.context.scene['copyright'] = 'RNCWEB'
    exportar(EXT, 'celular-exterior.glb')
    exportar(INT, 'celular-interno.glb')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SAIDA, 'celular.blend'), compress=True)

    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith('_'))
    print(f'RNCWEB · objetos {len(bpy.data.objects)} · triângulos (com instâncias) {tris}')

if __name__ == '__main__' and RENDER:
    exec(open(os.path.join(os.path.dirname(__file__), 'estudio.py')).read())
