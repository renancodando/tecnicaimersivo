# RNCWEB · estúdio de validação no Cycles: mesma luz do site (céu marfim, softbox, recortes cobre, piso de petróleo)
# executado por celular.py com --render; grava validacao-hero.png e validacao-explodida.png na pasta de saída
import math
import os

import bpy
from mathutils import Euler, Vector

cena = bpy.context.scene
cena.render.engine = 'CYCLES'
cena.cycles.device = 'CPU'
cena.cycles.samples = int(os.environ.get('RNCWEB_AMOSTRAS', '96'))
cena.cycles.use_denoising = True
cena.render.resolution_x, cena.render.resolution_y = 1280, 720
cena.view_settings.view_transform = 'AgX'
cena.view_settings.look = 'AgX - Base Contrast'
cena.render.film_transparent = False

# céu: gradiente marfim por cima, escuro abaixo do horizonte (o líquido), faixa cobre rasante — igual ao AMBIENTE do GLSL
mundo = bpy.data.worlds.get('mundo') or bpy.data.worlds.new('mundo')
cena.world = mundo
mundo.use_nodes = True
nt = mundo.node_tree
nt.nodes.clear()
coord = nt.nodes.new('ShaderNodeTexCoord')
sep = nt.nodes.new('ShaderNodeSeparateXYZ')
rampa = nt.nodes.new('ShaderNodeValToRGB')
fundo = nt.nodes.new('ShaderNodeBackground')
saida = nt.nodes.new('ShaderNodeOutputWorld')
nt.links.new(coord.outputs['Generated'], sep.inputs[0])
nt.links.new(sep.outputs['Y'], rampa.inputs['Fac'])
r = rampa.color_ramp
r.elements[0].position, r.elements[0].color = 0.44, (0.012, 0.01, 0.009, 1)
r.elements[1].position, r.elements[1].color = 0.53, (0.58, 0.5, 0.44, 1)
r.elements.new(0.522).color = (3.4, 1.28, 0.4, 1)
r.elements.new(0.8).color = (1.05, 0.97, 0.89, 1)
nt.links.new(rampa.outputs['Color'], fundo.inputs['Color'])
fundo.inputs['Strength'].default_value = 0.85
nt.links.new(fundo.outputs[0], saida.inputs[0])


def luz_area(nome, direcao, cor, forca, tam, dist=9.0, forma=('RECTANGLE', 1.0)):
    d = Vector(direcao).normalized()
    dados = bpy.data.lights.new(nome, 'AREA')
    dados.shape = forma[0]
    dados.size = tam
    dados.size_y = tam * forma[1]
    dados.color = cor
    dados.energy = forca
    o = bpy.data.objects.new(nome, dados)
    cena.collection.objects.link(o)
    o.location = d * dist
    o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    return o


luz_area('softbox', (-0.35, 0.82, 0.45), (1.0, 0.93, 0.85), 2600, 3.2)
luz_area('recorte_direita', (0.95, 0.12, -0.35), (1.0, 0.42, 0.13), 1400, 0.6, forma=('RECTANGLE', 6))
luz_area('recorte_esquerda', (-0.92, 0.06, 0.15), (1.0, 0.4, 0.12), 900, 0.5, forma=('RECTANGLE', 6))
luz_area('frontal_quente', (0.2, -0.02, 1.0), (1.0, 0.45, 0.15), 300, 1.2, forma=('RECTANGLE', 0.3))

# piso de petróleo: preto profundo, verniz quase espelhado
piso_me = bpy.data.meshes.new('piso')
piso_me.from_pydata([(-20, -1.8, -14), (20, -1.8, -14), (20, -1.8, 8), (-20, -1.8, 8)], [], [(0, 3, 2, 1)])
piso_mat = bpy.data.materials.new('petroleo')
piso_mat.use_nodes = True
b = piso_mat.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0.004, 0.0035, 0.003, 1)
b.inputs['Roughness'].default_value = 0.06
b.inputs['Coat Weight'].default_value = 1.0
b.inputs['Coat Roughness'].default_value = 0.02
piso_me.materials.append(piso_mat)
piso = bpy.data.objects.new('piso', piso_me)
cena.collection.objects.link(piso)

camera_dados = bpy.data.cameras.new('camera')
camera_dados.angle_y = math.radians(30)
camera_dados.sensor_fit = 'VERTICAL'
camera = bpy.data.objects.new('camera', camera_dados)
cena.collection.objects.link(camera)
camera.location = (0, 0.35, 10.5)
camera.rotation_euler = (Vector((0, 0.2, 0)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
cena.camera = camera

# o aparelho montado: exterior + interno sob um pivô, na pose do hero do site
pivo = bpy.data.objects.new('pivo', None)
cena.collection.objects.link(pivo)
for nome, o in camadas.items():  # noqa: F821 — camadas vem de celular.py
    o.parent = pivo
for f in ('coluna', 'placa', 'disco'):
    for o in bpy.data.objects[f'modulo_{f}'].children:
        o.hide_render = True
bpy.data.objects['modulo_prisma'].parent = camadas['carcaca']  # noqa: F821
bpy.data.objects['modulo_prisma'].location = (0, 0, 0)
# display: preto espelhado com leve emissão cobre, como a tela em repouso do site
tela = bpy.data.materials['tela'].node_tree.nodes['Principled BSDF']
tela.inputs['Emission Color'].default_value = (0.75, 0.27, 0.07, 1)
tela.inputs['Emission Strength'].default_value = 0.04


def pose(pos, escala, rx, ry, rz):
    pivo.location = pos
    pivo.scale = (escala,) * 3
    pivo.rotation_euler = Euler((rx, ry, rz), 'XYZ')


def render(arquivo):
    cena.render.filepath = os.path.join(SAIDA, arquivo)  # noqa: F821
    bpy.ops.render.render(write_still=True)


EXPLODE = {'vidro': 1.62, 'moldura': 1.0, 'cameras': 0.6, 'placa': 0.14, 'bateria': -0.42, 'carcaca': -1.0, 'carcaca_interna': -1.0}
BASE = {n: o.location.z for n, o in camadas.items()}  # noqa: F821

pose((1.75, -0.05, 0), 0.9, 0.1, -0.42, -0.36)
render('validacao-hero.png')

for n, o in camadas.items():  # noqa: F821
    o.location.z = BASE[n] + EXPLODE[n]
    o.location.x = EXPLODE[n] * 0.07
pose((1.35, -0.05, 0), 0.62, -1.02, 0.0, 0.42)
render('validacao-explodida.png')
print('RNCWEB · renders de validação gravados')
