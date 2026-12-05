# RNCWEB · roteiro do filme: gota → respingo (Mantaflow) → aparelho emerge → explosão → macro da placa → vitrine → logo
# uso: blender -b --factory-startup --python producao/filme/cena.py -- [--assar] [--resolucao 180]
# eixos do filme: z para cima, piscina em z = 0, câmera olhando para +y
import json
import math
import os
import sys

import bpy
from mathutils import Euler, Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.append(AQUI)
import aparelho  # noqa: E402  — importa o modelo (limpa a cena e constrói o aparelho)
import estudio  # noqa: E402
from aparelho import base, celular  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ASSAR = '--assar' in ARGS
RESOLUCAO = int(ARGS[ARGS.index('--resolucao') + 1]) if '--resolucao' in ARGS else 196
ARQUIVO = ARGS[ARGS.index('--arquivo') + 1] if '--arquivo' in ARGS else 'filme.blend'
SAIDA = aparelho.SAIDA
CACHE = os.path.join(SAIDA, ARGS[ARGS.index('--cache') + 1] if '--cache' in ARGS else 'liquido')
G = 9.81
FPS = 24
QUADRO_FINAL = 330
ESCALA_TEMPO = float(ARGS[ARGS.index('--escala-tempo') + 1]) if '--escala-tempo' in ARGS else 0.5
SIM = (35, int(ARGS[ARGS.index('--fim') + 1]) if '--fim' in ARGS else 140)  # janela em que a piscina é a simulação
# domínio justo em volta do impacto e da emersão (a gota cai em cima do aparelho submerso); o teto alto deixa o líquido
# acompanhar o aparelho em pé; o resto da piscina é a grade com ondas
DOMINIO = ((-1.0, -1.4, -0.9), (5.0, 3.4, 3.6))

# t da página → quadro do filme; a densidade varia: transições com mais quadros, pausas de leitura com poucos
MAPA = [(0, 1), (0.72, 12), (1.0, 30), (1.32, 40), (1.8, 56), (2.0, 64), (2.45, 84), (2.86, 104), (3.0, 112), (3.62, 124), (4.04, 144),
        (4.74, 156), (5.04, 176), (5.74, 188), (6.04, 204), (6.74, 216), (7.04, 232), (7.74, 244), (8.04, 256), (9, 266), (10, 276),
        (11, 286), (12, 296), (13, 306), (14, 318), (15, 330)]

cena = bpy.context.scene
cena.frame_start, cena.frame_end = 1, QUADRO_FINAL
cena.render.fps = FPS
cena['rncweb'] = 'RNCWEB · Técnica Imersiva — filme'


def chaves(obj, quadros, **props):
    """quadros: {quadro: valor}; interpolação Bézier com alças auto-clampadas"""
    for prop, valores in props.items():
        for q, v in valores.items():
            setattr(obj, prop, v)
            obj.keyframe_insert(prop, frame=q)
    if obj.animation_data and obj.animation_data.action:
        for fc in obj.animation_data.action.fcurves:
            for k in fc.keyframe_points:
                k.handle_left_type = k.handle_right_type = 'AUTO_CLAMPED'


def constante(obj, prop, valores, caminho=None):
    for q, v in valores.items():
        setattr(obj, prop, v)
        obj.keyframe_insert(caminho or prop, frame=q)
    for fc in obj.animation_data.action.fcurves:
        if fc.data_path == (caminho or prop):
            for k in fc.keyframe_points:
                k.interpolation = 'CONSTANT'


def graus(*a):
    return Euler(tuple(math.radians(v) for v in a), 'XYZ')


# ── estúdio ─────────────────────────────────────────────────────────────────────────────────
aparelho.materiais_cycles()
estudio.mundo(cena)
estudio.nevoa(cena)
liquido = estudio.liquido()
rig = bpy.data.objects.new('rig', None)
cena.collection.objects.link(rig)
luzes = estudio.iluminar(cena)
for o in luzes.values():
    o.parent = rig

# ── aparelho principal ──────────────────────────────────────────────────────────────────────
raiz = aparelho.montar(cena)
camadas = celular.camadas
ancoras = {}
for nome, (ax, ay) in {'vidro': (-0.36, 0.34), 'moldura': (0.5, -0.05), 'cameras': (0.36, 0.42), 'placa': (-0.38, 0.3),
                       'bateria': (-0.37, -0.2), 'carcaca': (0.47, -0.38)}.items():
    e = bpy.data.objects.new(f'ancora_{nome}', None)
    cena.collection.objects.link(e)
    e.parent, e.location = camadas[nome], (ax * celular.L, ay * celular.A, 0.02)
    ancoras[nome] = e
soc = bpy.data.objects.new('ancora_soc', None)
cena.collection.objects.link(soc)
soc.parent, soc.location = camadas['placa'], (celular.SOC[0], celular.SOC[1], 0.05)

# pose do aparelho ao longo do filme: submerso → emergindo → flutuando → deitado para a explosão → de costas → vitrine
POSES = {
    1: ((2.0, 1.0, -0.5), (0, 0, -10)), 60: ((2.0, 1.0, -0.5), (0, 0, -10)), 72: ((2.0, 1.0, -0.14), (24, -4, -12)),
    88: ((1.95, 0.85, 0.78), (62, 4, -18)), 104: ((1.85, 0.5, 1.86), (83, 10, -32)), 112: ((1.8, 0.42, 2.0), (83, 13, -36)),
    124: ((1.8, 0.4, 2.06), (83, 11, -30)), 144: ((1.6, 1.0, 1.42), (22, 0, -32)), 156: ((1.6, 1.0, 1.44), (22, 0, -24)),
    176: ((1.6, 1.0, 1.44), (22, 0, -24)), 188: ((1.6, 1.0, 1.44), (22, 0, -22)), 216: ((1.9, 0.6, 1.95), (88, 8, 205)),
    232: ((2.1, 0.9, 1.8), (90, 4, 214)), 244: ((2.1, 0.9, 1.8), (90, 4, 218)), 330: ((2.1, 0.9, 1.8), (90, 4, 228)),
}
chaves(raiz, None, location={q: p for q, (p, _) in POSES.items()}, rotation_euler={q: graus(*r) for q, (_, r) in POSES.items()})
EXPLODE = {'vidro': 1.65, 'moldura': 1.05, 'cameras': 0.62, 'placa': 0.15, 'bateria': -0.45, 'carcaca': -1.05, 'carcaca_interna': -1.05}
MACRO = {'vidro': 5.0, 'moldura': 4.2, 'cameras': 3.6, 'placa': 0.15, 'bateria': -2.2, 'carcaca': -3.0, 'carcaca_interna': -3.0}
for nome, o in camadas.items():
    z0 = o.location.z
    k = list(EXPLODE).index(nome)
    chaves(o, None, location={130 + k * 2: Vector((0, 0, z0)), 146 + k: Vector((EXPLODE[nome] * 0.07, 0, z0 + EXPLODE[nome])),
                              158: Vector((EXPLODE[nome] * 0.07, 0, z0 + EXPLODE[nome])), 172: Vector((0, 0, z0 + MACRO[nome])),
                              194: Vector((0, 0, z0 + MACRO[nome])), 204 + k: Vector((EXPLODE[nome] * 0.05, 0, z0 + EXPLODE[nome] * 0.5)),
                              213 + k: Vector((0, 0, z0))})
# os internos só existem para a câmera enquanto o aparelho está aberto
for nome in ('cameras', 'placa', 'bateria', 'carcaca_interna'):
    for o in camadas[nome].children_recursive:
        if o.type == 'MESH':
            constante(o, 'hide_render', {1: True, 128: False, 214: True})

# ── ferro de solda (macro da placa) ─────────────────────────────────────────────────────────
ferro, brasa, solda = aparelho.ferro(cena)
constante(ferro, 'hide_render', {1: True, 160: False, 200: True})
for o in ferro.children:
    constante(o, 'hide_render', {1: True, 160: False, 200: True})

# ── piscina: grade com ondulação longa (soma de ondas direcionais + ruído lento); abre um buraco onde a simulação assume ──
# [comprimento, direção (graus), amplitude relativa, velocidade angular (rad/s), fase]
ONDULACAO = [(11.0, 84, 0.55, 0.32, 0.0), (6.6, 103, 0.33, 0.41, 1.7), (4.1, 71, 0.18, 0.55, 4.1), (2.7, 118, 0.08, 0.72, 2.6)]


def piscina():
    ng = bpy.data.node_groups.new('piscina', 'GeometryNodeTree')
    io = ng.interface
    io.new_socket('Geometria', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    for nome in ('Amplitude', 'Buraco', 'Calma', 'Nivel'):
        io.new_socket(nome, in_out='INPUT', socket_type='NodeSocketFloat')
    n, ln = ng.nodes.new, ng.links.new

    def mat(op, a=None, b=None, c=None):
        m = n('ShaderNodeMath')
        m.operation = op
        for k, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                m.inputs[k].default_value = v
            else:
                ln(v, m.inputs[k])
        return m.outputs[0]

    entrada, saida = n('NodeGroupInput'), n('NodeGroupOutput')
    grade = n('GeometryNodeMeshGrid')
    grade.inputs['Size X'].default_value, grade.inputs['Size Y'].default_value = 76.0, 54.0
    grade.inputs['Vertices X'].default_value, grade.inputs['Vertices Y'].default_value = 760, 540
    mover = n('GeometryNodeTransform')
    mover.inputs['Translation'].default_value = (9.0, 16.0, 0.0)
    ln(grade.outputs['Mesh'], mover.inputs['Geometry'])
    pos, tempo = n('GeometryNodeInputPosition'), n('GeometryNodeInputSceneTime')
    segundos = tempo.outputs['Seconds']
    soma = None
    for comprimento, direcao, amp, omega, fase in ONDULACAO:
        k = 2 * math.pi / comprimento
        d = n('ShaderNodeVectorMath')
        d.operation = 'DOT_PRODUCT'
        d.inputs[1].default_value = (k * math.cos(math.radians(direcao)), k * math.sin(math.radians(direcao)), 0)
        ln(pos.outputs['Position'], d.inputs[0])
        onda = mat('MULTIPLY', mat('SINE', mat('ADD', mat('MULTIPLY_ADD', segundos, -omega, d.outputs['Value']), fase)), amp)
        soma = onda if soma is None else mat('ADD', soma, onda)
    # ruído largo e lento quebra a regularidade das senoides sem criar textura miúda
    escala = n('ShaderNodeVectorMath')
    escala.operation, escala.inputs['Scale'].default_value = 'SCALE', 0.055
    ln(pos.outputs['Position'], escala.inputs[0])
    ruido = n('ShaderNodeTexNoise')
    ruido.noise_dimensions = '4D'
    ruido.inputs['Scale'].default_value, ruido.inputs['Detail'].default_value, ruido.inputs['Roughness'].default_value = 1.0, 0.0, 0.5
    ln(escala.outputs['Vector'], ruido.inputs['Vector'])
    ln(mat('MULTIPLY', segundos, 0.035), ruido.inputs['W'])
    soma = mat('MULTIPLY_ADD', mat('SUBTRACT', ruido.outputs['Fac'], 0.5), 0.6, soma)
    (x0, y0, _), (x1, y1, _) = DOMINIO
    rel = n('ShaderNodeVectorMath')
    rel.operation, rel.inputs[1].default_value = 'SUBTRACT', ((x0 + x1) / 2, (y0 + y1) / 2, 0)
    ln(pos.outputs['Position'], rel.inputs[0])
    absoluto = n('ShaderNodeVectorMath')
    absoluto.operation = 'ABSOLUTE'
    ln(rel.outputs['Vector'], absoluto.inputs[0])

    def distancia(folga):
        sub, mx, comp = n('ShaderNodeVectorMath'), n('ShaderNodeVectorMath'), n('ShaderNodeVectorMath')
        sub.operation, sub.inputs[1].default_value = 'SUBTRACT', ((x1 - x0) / 2 - folga, (y1 - y0) / 2 - folga, 1e5)
        ln(absoluto.outputs['Vector'], sub.inputs[0])
        mx.operation, mx.inputs[1].default_value = 'MAXIMUM', (0, 0, 0)
        ln(sub.outputs['Vector'], mx.inputs[0])
        comp.operation = 'LENGTH'
        ln(mx.outputs['Vector'], comp.inputs[0])
        return comp.outputs['Value']

    # calma: perto do domínio a ondulação morre suave, para a emenda com a simulação ficar plana
    perto = n('ShaderNodeMapRange')
    perto.interpolation_type = 'SMOOTHSTEP'
    perto.inputs['From Min'].default_value, perto.inputs['From Max'].default_value = 0.0, 5.0
    ln(distancia(0.0), perto.inputs['Value'])
    calma = mat('MULTIPLY', mat('SUBTRACT', 1.0, perto.outputs['Result']), entrada.outputs['Calma'])
    amp = mat('MULTIPLY', mat('SUBTRACT', 1.0, calma), entrada.outputs['Amplitude'])
    altura = mat('MULTIPLY_ADD', soma, amp, entrada.outputs['Nivel'])
    desloca = n('ShaderNodeCombineXYZ')
    ln(altura, desloca.inputs['Z'])
    posicionar = n('GeometryNodeSetPosition')
    ln(mover.outputs['Geometry'], posicionar.inputs['Geometry'])
    ln(desloca.outputs['Vector'], posicionar.inputs['Offset'])
    # buraco: pontos a mais de 0,1 da borda do domínio saem; a piscina sobrepõe a simulação nessa faixa e esconde a parede
    dentro = n('FunctionNodeCompare')
    dentro.data_type, dentro.operation, dentro.inputs['B'].default_value = 'FLOAT', 'LESS_EQUAL', 1e-5
    ln(distancia(0.1), dentro.inputs['A'])
    aberto = n('FunctionNodeCompare')
    aberto.data_type, aberto.operation, aberto.inputs['B'].default_value = 'FLOAT', 'GREATER_THAN', 0.5
    ln(entrada.outputs['Buraco'], aberto.inputs['A'])
    ambos = n('FunctionNodeBooleanMath')
    ambos.operation = 'AND'
    ln(dentro.outputs['Result'], ambos.inputs[0])
    ln(aberto.outputs['Result'], ambos.inputs[1])
    apagar = n('GeometryNodeDeleteGeometry')
    apagar.domain = 'POINT'
    ln(posicionar.outputs['Geometry'], apagar.inputs['Geometry'])
    ln(ambos.outputs['Boolean'], apagar.inputs['Selection'])
    liso, material = n('GeometryNodeSetShadeSmooth'), n('GeometryNodeSetMaterial')
    material.inputs['Material'].default_value = liquido
    ln(apagar.outputs['Geometry'], liso.inputs['Geometry'])
    ln(liso.outputs['Geometry'], material.inputs['Geometry'])
    ln(material.outputs['Geometry'], saida.inputs['Geometria'])
    me = bpy.data.meshes.new('piscina')
    o = bpy.data.objects.new('piscina', me)
    cena.collection.objects.link(o)
    mod = o.modifiers.new('ondas', 'NODES')
    mod.node_group = ng
    return o, mod


piso, ondas = piscina()
ids = {item.name: item.identifier for item in ondas.node_group.interface.items_tree if item.item_type == 'SOCKET' and item.in_out == 'INPUT'}


def entrada_piso(nome, valores, degrau=False):
    for q, v in valores.items():
        ondas[ids[nome]] = v
        ondas.keyframe_insert(f'["{ids[nome]}"]', frame=q)
    for fc in piso.animation_data.action.fcurves:
        if ids[nome] in fc.data_path:
            for k in fc.keyframe_points:
                k.interpolation = 'CONSTANT' if degrau else 'BEZIER'


entrada_piso('Amplitude', {1: 0.36, 140: 0.36, 200: 0.42})
entrada_piso('Calma', {1: 1.0, SIM[1]: 1.0, SIM[1] + 30: 0.0})
entrada_piso('Nivel', {1: 0.0})

# ── gota: metaballs penduradas que estrangulam e se soltam; a queda segue a gravidade quadro a quadro ──
GX, GY = 1.92, 0.94  # sobre o centro da tela do aparelho deitado: a lâmina rasa por cima do vidro levanta a coroa
mb = bpy.data.metaballs.new('gota')
mb.resolution, mb.render_resolution, mb.threshold = 0.05, 0.012, 0.6
gota = bpy.data.objects.new('gota', mb)
cena.collection.objects.link(gota)
gota.data.materials.append(liquido)
corpo, pescoco, fio = mb.elements.new(), mb.elements.new(), mb.elements.new()
corpo.radius, corpo.stiffness = 0.86, 2.0
pescoco.type, pescoco.radius, pescoco.size_x, pescoco.stiffness = 'ELLIPSOID', 0.42, 1.0, 1.6
pescoco.size_y = pescoco.size_z = 0.55
fio.type, fio.radius, fio.size_x = 'CAPSULE', 0.09, 2.6
for el in (pescoco, fio):
    el.rotation = Euler((0, math.radians(90), 0)).to_quaternion()
SOLTA = 15
Z_SOLTA = 4.3
for q in range(1, SOLTA + 1):
    s = (q - 1) / (SOLTA - 1)
    corpo.co = (0, 0, -0.3 * s ** 1.6)
    pescoco.co, pescoco.radius = (0, 0, 0.66 + 0.24 * s), 0.42 * (1 - 0.55 * s ** 2)
    fio.co, fio.radius = (0, 0, 3.0 + 0.3 * s), 0.09 * (1 - 0.4 * s)
    for el, props in ((corpo, ('co',)), (pescoco, ('co', 'radius')), (fio, ('co', 'radius'))):
        for p in props:
            el.keyframe_insert(p, frame=q)
for q in range(SOLTA + 1, SIM[0] + 1):
    dt = (q - SOLTA) / FPS
    corpo.co = (0, 0, -0.3 - 0.5 * G * dt * dt)
    corpo.radius = 0.86 * (1 + 0.04 * math.sin(dt * 40) * math.exp(-dt * 6))
    pescoco.co, pescoco.radius = (0, 0, 0.95 + 6 * dt), max(0.0, 0.23 - dt * 1.1)
    fio.co = (0, 0, 3.3 + 7 * dt)
    for el, props in ((corpo, ('co', 'radius')), (pescoco, ('co', 'radius')), (fio, ('co',))):
        for p in props:
            el.keyframe_insert(p, frame=q)
gota.location = (GX, GY, Z_SOLTA)
constante(gota, 'hide_render', {1: False, SIM[0]: True})

# ── simulação ───────────────────────────────────────────────────────────────────────────────
proxy = aparelho.proxy(cena, raiz)
bpy.context.view_layer.update()
# pele lisa do aparelho: sai da piscina como uma lâmina de líquido com a forma dele e escorre de cima para baixo
pele = base.objeto('celular_pele', base.prisma(celular.L + 0.05, celular.A + 0.05, celular.P + 0.1, celular.R + 0.025, bisel=0.06, segb=5, seg=12, z=-0.02),
                   estudio.materia_que_vira('celular_escorre', liquido, eixo='Y', de=celular.A / 2 + 0.3, ate=-celular.A / 2 - 0.4, quadros=(84, 112)),
                   cena.collection, raiz)
constante(pele, 'hide_render', {1: False, 116: True})


def caixa_malha(nome, a, b):
    bm = base.caixa(b[0] - a[0], b[1] - a[1], b[2] - a[2], x=(a[0] + b[0]) / 2, y=(a[1] + b[1]) / 2, z=(a[2] + b[2]) / 2)
    me = bpy.data.meshes.new(nome)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(nome, me)
    cena.collection.objects.link(o)
    return o


def montar_simulacao():
    dom = caixa_malha('dominio', *DOMINIO)
    dom.data.materials.append(liquido)
    dom.data.shade_smooth()
    mod = dom.modifiers.new('fluido', 'FLUID')
    mod.fluid_type = 'DOMAIN'
    d = mod.domain_settings
    d.domain_type, d.resolution_max = 'LIQUID', RESOLUCAO
    d.cache_type, d.cache_directory = 'ALL', CACHE
    d.cache_frame_start, d.cache_frame_end = SIM
    d.cache_mesh_format = 'BOBJECT'
    d.use_mesh, d.mesh_scale, d.mesh_particle_radius = True, 2, 2.0
    d.mesh_smoothen_pos, d.mesh_smoothen_neg = 2, 2
    d.particle_randomness = 0.0  # sem jitter inicial: a gota entra lisa em vez de granulada
    d.use_fractions, d.fractions_threshold = True, 0.05
    d.surface_tension = float(ARGS[ARGS.index('--tensao') + 1]) if '--tensao' in ARGS else 0.0
    d.use_speed_vectors = True
    # câmera lenta dentro da simulação: o impacto acontece com o dobro da velocidade física (Froude 4x maior, coroa alta)
    # e o filme mostra a mesma velocidade de queda na tela; depois do toque, tudo cai devagar como em câmera de alta velocidade
    d.time_scale = ESCALA_TEMPO
    d.use_viscosity = '--viscosidade' in ARGS
    d.viscosity_value = float(ARGS[ARGS.index('--viscosidade') + 1]) if d.use_viscosity else 0.0
    d.timesteps_min, d.timesteps_max, d.cfl_condition = 2, 8, 3.0
    for lado in ('front', 'back', 'right', 'left', 'bottom'):
        setattr(d, f'use_collision_border_{lado}', True)
    d.use_collision_border_top = False  # respingo que passa do teto some em vez de quicar
    tanque = caixa_malha('tanque', (DOMINIO[0][0] - 1, DOMINIO[0][1] - 1, DOMINIO[0][2] - 1), (DOMINIO[1][0] + 1, DOMINIO[1][1] + 1, 0.0))
    m = tanque.modifiers.new('fluido', 'FLUID')
    m.fluid_type = 'FLOW'
    m.flow_settings.flow_type, m.flow_settings.flow_behavior, m.flow_settings.flow_source = 'LIQUID', 'GEOMETRY', 'MESH'
    # a gota da simulação nasce exatamente onde a de metaballs está no quadro da troca, com a velocidade da queda
    cena.frame_set(SIM[0] - 1)
    deps = bpy.context.evaluated_depsgraph_get()
    malha = bpy.data.meshes.new_from_object(gota.evaluated_get(deps), preserve_all_data_layers=False, depsgraph=deps)
    malha.transform(gota.matrix_world)
    malha.materials.clear()
    semente = bpy.data.objects.new('gota_simulada', malha)
    cena.collection.objects.link(semente)
    v = G * (SIM[0] - 1 - SOLTA) / FPS
    m = semente.modifiers.new('fluido', 'FLUID')
    m.fluid_type = 'FLOW'
    f = m.flow_settings
    f.flow_type, f.flow_behavior, f.flow_source = 'LIQUID', 'GEOMETRY', 'MESH'
    f.use_initial_velocity, f.velocity_coord = True, (0, 0, -v / ESCALA_TEMPO)
    m = proxy.modifiers.new('fluido', 'FLUID')
    m.fluid_type = 'EFFECTOR'
    m.effector_settings.effector_type, m.effector_settings.use_effector, m.effector_settings.subframes = 'COLLISION', True, 2
    for o in (tanque, semente):
        o.hide_render = True
        o.display_type = 'WIRE'
    return dom


caminho_liquido = CACHE + '.blend'
dominio = None
if ASSAR:
    dominio = montar_simulacao()
    cena.frame_set(SIM[0])
    with bpy.context.temp_override(scene=cena, object=dominio, active_object=dominio, selected_objects=[dominio]):
        bpy.ops.fluid.bake_all()
    bpy.data.libraries.write(caminho_liquido, {dominio}, fake_user=True)
    print('RNCWEB · simulação assada', SIM)
elif os.path.exists(caminho_liquido):
    with bpy.data.libraries.load(caminho_liquido) as (de, para):
        para.objects = ['dominio']
    dominio = para.objects[0]
    cena.collection.objects.link(dominio)
    dominio.data.materials[0] = liquido


def emenda(dom):
    """achata a superfície simulada perto das paredes do domínio até o nível da piscina e apaga as paredes do bloco:
    a grade externa encosta numa lâmina plana e a junção some"""
    (x0, y0, _), (x1, y1, _) = DOMINIO
    ng = bpy.data.node_groups.new('emenda', 'GeometryNodeTree')
    ng.interface.new_socket('Geometria', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket('Geometria', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    n, ln = ng.nodes.new, ng.links.new

    def mat(op, a, b):
        m = n('ShaderNodeMath')
        m.operation = op
        for k, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                m.inputs[k].default_value = v
            else:
                ln(v, m.inputs[k])
        return m.outputs[0]

    entrada, saida = n('NodeGroupInput'), n('NodeGroupOutput')
    pos, sep, junta = n('GeometryNodeInputPosition'), n('ShaderNodeSeparateXYZ'), n('ShaderNodeCombineXYZ')
    ln(pos.outputs['Position'], sep.inputs[0])
    x, y, z = sep.outputs['X'], sep.outputs['Y'], sep.outputs['Z']
    d = mat('MINIMUM', mat('MINIMUM', mat('SUBTRACT', x, x0), mat('SUBTRACT', x1, x)), mat('MINIMUM', mat('SUBTRACT', y, y0), mat('SUBTRACT', y1, y)))
    f = n('ShaderNodeMapRange')
    f.interpolation_type = 'SMOOTHSTEP'
    f.inputs['From Min'].default_value, f.inputs['From Max'].default_value = 0.12, 1.3
    ln(d, f.inputs['Value'])
    fator = f.outputs['Result']
    # z' = z·f − 0,004·(1 − f): na faixa coberta pela piscina a lâmina fica 4 mm abaixo dela
    ln(x, junta.inputs['X'])
    ln(y, junta.inputs['Y'])
    ln(mat('SUBTRACT', mat('MULTIPLY', z, fator), mat('MULTIPLY', mat('SUBTRACT', 1.0, fator), 0.004)), junta.inputs['Z'])
    mover = n('GeometryNodeSetPosition')
    ln(entrada.outputs[0], mover.inputs['Geometry'])
    ln(junta.outputs['Vector'], mover.inputs['Position'])
    parede = n('FunctionNodeCompare')
    parede.data_type, parede.operation, parede.inputs['B'].default_value = 'FLOAT', 'LESS_THAN', 0.06
    ln(d, parede.inputs['A'])
    # a película simulada sobre o aparelho sai: na resolução possível ela vira um xadrez granulado; quem cobre o aparelho
    # é a pele lisa que escorre. Só acima da linha d'água, para a piscina continuar abraçando o corpo
    info = n('GeometryNodeObjectInfo')
    info.transform_space = 'RELATIVE'
    info.inputs['Object'].default_value = proxy
    perto = n('GeometryNodeProximity')
    perto.target_element = 'FACES'
    ln(info.outputs['Geometry'], perto.inputs[0])
    colado = n('FunctionNodeCompare')
    colado.data_type, colado.operation, colado.inputs['B'].default_value = 'FLOAT', 'LESS_THAN', 0.13
    ln(perto.outputs['Distance'], colado.inputs['A'])
    acima = n('FunctionNodeCompare')
    acima.data_type, acima.operation, acima.inputs['B'].default_value = 'FLOAT', 'GREATER_THAN', 0.06
    ln(z, acima.inputs['A'])
    filme, sai = n('FunctionNodeBooleanMath'), n('FunctionNodeBooleanMath')
    filme.operation, sai.operation = 'AND', 'OR'
    ln(colado.outputs['Result'], filme.inputs[0])
    ln(acima.outputs['Result'], filme.inputs[1])
    ln(parede.outputs['Result'], sai.inputs[0])
    ln(filme.outputs['Boolean'], sai.inputs[1])
    apagar = n('GeometryNodeDeleteGeometry')
    apagar.domain = 'FACE'
    ln(mover.outputs['Geometry'], apagar.inputs['Geometry'])
    ln(sai.outputs['Boolean'], apagar.inputs['Selection'])
    liso = n('GeometryNodeSetShadeSmooth')
    ln(apagar.outputs['Geometry'], liso.inputs['Geometry'])
    ln(liso.outputs['Geometry'], saida.inputs[0])
    mod = dom.modifiers.new('emenda', 'NODES')
    mod.node_group = ng


if dominio:
    emenda(dominio)
    constante(dominio, 'hide_render', {1: True, SIM[0]: False, SIM[1] + 1: True})
    entrada_piso('Buraco', {1: 0.0, SIM[0]: 1.0, SIM[1] + 1: 0.0}, degrau=True)
else:
    entrada_piso('Buraco', {1: 0.0}, degrau=True)


# ── fitas de líquido em volta do aparelho (hero e explosão), escultura e logo ───────────────────
def fita_liquida(nome, centro, voltas, raio, altura, inclinacao, fase, largura=0.44, sentido=1, espessura=0.045):
    """faixa larga e achatada (cetim de líquido): sobe da piscina, abraça o aparelho e afina na ponta, torcendo devagar"""
    cu = bpy.data.curves.new(nome, 'CURVE')
    cu.dimensions, cu.resolution_u, cu.render_resolution_u = '3D', 24, 36
    cu.twist_mode, cu.twist_smooth = 'Z_UP', 2.0
    cu.extrude, cu.bevel_mode, cu.bevel_depth, cu.bevel_resolution = largura / 2, 'ROUND', espessura, 6
    cu.use_fill_caps = True
    sp = cu.splines.new('NURBS')
    n = 44
    sp.points.add(n - 1)
    for i, p in enumerate(sp.points):
        s = i / (n - 1)
        a = fase + sentido * 2 * math.pi * voltas * s
        r = raio * (0.82 + 0.28 * math.sin(math.pi * s))
        z = -0.45 + altura * (1 - (1 - s) ** 2.4)
        p.co = (r * math.cos(a), r * 0.62 * math.sin(a), z, 1)
        # base larga mergulhada na piscina (o líquido sobe dela), cintura no primeiro quarto e ponta afinando
        p.radius = (1.0 - 0.3 * math.sin(math.pi * min(1.0, s * 2.2))) * (1 - 0.85 * max(0.0, (s - 0.72) / 0.28) ** 1.5)
        p.tilt = 0.7 * math.sin(2 * math.pi * 1.3 * s + fase)
    sp.use_endpoint_u, sp.order_u = True, 4
    o = bpy.data.objects.new(nome, cu)
    cena.collection.objects.link(o)
    o.data.materials.append(liquido)
    o.location, o.rotation_euler = centro, graus(*inclinacao)
    return o


def fita_orbita(nome, raio_x, raio_y, voltas, inclinacao, fase, largura, sentido=1, espessura=0.04, onda=0.16):
    """laço de líquido solto no ar em volta do aparelho: elipse inclinada, pontas afinando até sumir, torção suave no meio"""
    cu = bpy.data.curves.new(nome, 'CURVE')
    cu.dimensions, cu.resolution_u, cu.render_resolution_u = '3D', 24, 40
    cu.twist_mode, cu.twist_smooth = 'Z_UP', 3.0
    cu.extrude, cu.bevel_mode, cu.bevel_depth, cu.bevel_resolution = largura / 2, 'ROUND', espessura, 8
    cu.use_fill_caps = True
    sp = cu.splines.new('NURBS')
    n = 52
    sp.points.add(n - 1)
    for i, p in enumerate(sp.points):
        s = i / (n - 1)
        a = fase + sentido * 2 * math.pi * voltas * s
        p.co = (raio_x * math.cos(a), raio_y * math.sin(a), onda * math.sin(2 * a + fase), 1)
        p.radius = max(0.04, math.sin(math.pi * s) ** 0.7)
        p.tilt = 0.9 * math.sin(math.pi * s) + 0.25 * math.sin(3 * math.pi * s)
    sp.use_endpoint_u, sp.order_u = True, 4
    o = bpy.data.objects.new(nome, cu)
    cena.collection.objects.link(o)
    o.data.materials.append(liquido)
    o.rotation_euler = graus(*inclinacao)
    return o


# dois laços como na referência do hero: um abraça o terço de cima, outro o de baixo, inclinados em sentidos opostos
fitas = [fita_orbita('fita_a', 1.32, 0.62, 0.86, (14, 18, 0), 0.5, 0.3),
         fita_orbita('fita_b', 1.48, 0.7, 0.8, (-10, -16, 0), 3.4, 0.26, -1)]
ALTURA_FITAS = (0.62, -0.7)  # deslocamento vertical de cada laço em relação ao centro do aparelho
for k, f in enumerate(fitas):
    cu = f.data
    cu.bevel_factor_mapping_start = cu.bevel_factor_mapping_end = 'SPLINE'
    for q, (ini, fim) in {1: (0, 0), 96 + k * 4: (0, 0), 118 + k * 3: (0, 1), 150: (0.0, 1), 166: (0.0, 1), 176: (1, 1), 300: (1, 1)}.items():
        cu.bevel_factor_start, cu.bevel_factor_end = ini, fim
        cu.keyframe_insert('bevel_factor_start', frame=q)
        cu.keyframe_insert('bevel_factor_end', frame=q)
    dz = ALTURA_FITAS[k]
    chaves(f, None, rotation_euler={96: f.rotation_euler.copy(), 124: Euler((f.rotation_euler.x, f.rotation_euler.y, 0.6 * (1 - 2 * k)), 'XYZ'),
                                    146: Euler((f.rotation_euler.x, f.rotation_euler.y, 1.4 * (1 - 2 * k)), 'XYZ'),
                                    170: Euler((f.rotation_euler.x, f.rotation_euler.y, 2.0 * (1 - 2 * k)), 'XYZ')},
           location={96: Vector((1.85, 0.5, 1.7 + dz)), 112: Vector((1.8, 0.42, 2.0 + dz)), 124: Vector((1.8, 0.4, 2.06 + dz)),
                     144: Vector((1.6, 1.0, 1.42 + dz * 0.9))},
           scale={96: Vector((1, 1, 1)), 124: Vector((1, 1, 1)), 144: Vector((1.3, 1.3, 1.0))})

escultura = [fita_liquida(f'escultura_{k}', (11.2 + 0.2 * k, 2.6, 0.0), 1.3 + 0.25 * k, 0.9 + 0.25 * k, 3.4 - 0.5 * k, (0, 6 - 6 * k, 0),
                          k * 2.1, 0.4 - 0.06 * k, 1 if k % 2 else -1) for k in range(3)]
for k, f in enumerate(escultura):
    constante(f, 'hide_render', {1: True, 250: False})
    # o líquido da escultura volta para a piscina enquanto o logo sobe: parece o mesmo material mudando de lugar
    cu = f.data
    for q, fim in {1: 1.0, 298 + k * 2: 1.0, 314 + k * 2: 0.0}.items():
        cu.bevel_factor_end = fim
        cu.keyframe_insert('bevel_factor_end', frame=q)

# logo RNCWEB de pé na piscina: RNC em líquido escuro, WEB em cobre polido
fonte = os.path.join(SAIDA, 'newsreader.ttf')
txt = bpy.data.curves.new('logo', 'FONT')
txt.body = 'RNCWEB'
if os.path.exists(fonte):
    txt.font = bpy.data.fonts.load(fonte)
txt.size, txt.extrude, txt.bevel_depth, txt.bevel_resolution = 1.35, 0.12, 0.022, 5
txt.align_x = 'CENTER'
txt.resolution_u = 24
logo = bpy.data.objects.new('logo', txt)
cena.collection.objects.link(logo)
txt.materials.append(liquido)
txt.materials.append(bpy.data.materials['cobre'])
for i in range(3, 6):
    txt.body_format[i].material_index = 1
logo.rotation_euler = graus(90, 0, -4)
chaves(logo, None, location={296: Vector((14.6, 1.8, -1.5)), 314: Vector((14.6, 1.8, 0.12))})
constante(logo, 'hide_render', {1: True, 250: False})
# pele do logo: o mesmo texto um pouco mais gordo; em RNC some (o RNC já é líquido), em WEB escorre e revela o cobre
pele_txt = txt.copy()
pele_txt.bevel_depth, pele_txt.extrude = txt.bevel_depth + 0.022, txt.extrude + 0.018
pele_txt.materials.clear()
vazio = bpy.data.materials.new('vazio')
vazio.use_nodes = True
vazio.node_tree.nodes.clear()
saida_vazio = vazio.node_tree.nodes.new('ShaderNodeOutputMaterial')
vazio.node_tree.links.new(vazio.node_tree.nodes.new('ShaderNodeBsdfTransparent').outputs[0], saida_vazio.inputs['Surface'])
pele_txt.materials.append(vazio)
pele_txt.materials.append(estudio.materia_que_vira('logo_escorre', liquido, eixo='Y', de=1.4, ate=-0.4, quadros=(312, 326), largura=0.04, gotas=0.1))
pele_logo = bpy.data.objects.new('logo_pele', pele_txt)
cena.collection.objects.link(pele_logo)
pele_logo.parent = logo
constante(pele_logo, 'hide_render', {1: True, 250: False})

# ── vitrine: três aparelhos de outras famílias, de costas, flutuando sobre o líquido ─────────────
VITRINE = [('vitrine_grafite', 'coluna', (0.3, 0.29, 0.28), (0.04, 0.04, 0.045), (3.7, 1.6, 1.8), (90, -3, 196)),
           ('vitrine_marfim', 'placa', (0.86, 0.82, 0.76), (0.72, 0.67, 0.6), (5.3, 2.3, 1.8), (90, 3, 205)),
           ('vitrine_petroleo', 'disco', (0.42, 0.47, 0.52), (0.05, 0.11, 0.15), (6.9, 3.0, 1.8), (90, -2, 214))]
# cada aparelho sobe da piscina ainda em líquido (uma pele com a forma do corpo e do módulo) e o líquido escorre
# de cima para baixo revelando metal e vidro: é o fluido que vira a vitrine
for k, (nome, forma, cm, ct, pos, rot) in enumerate(VITRINE):
    v = aparelho.clonar(cena, nome, forma, cm, ct)
    sobe = 208 + 8 * k
    v.rotation_euler = graus(*rot)
    chaves(v, None, location={sobe: Vector((pos[0], pos[1], -1.9)), sobe + 14: Vector(pos)})
    pele = base.objeto(f'{nome}_pele', base.prisma(celular.L + 0.06, celular.A + 0.06, 0.3, celular.R + 0.03, bisel=0.07, segb=5, seg=12, z=-0.03),
                       estudio.materia_que_vira(f'{nome}_escorre', liquido, eixo='Y', de=celular.A / 2 + 0.3, ate=-celular.A / 2 - 0.4,
                                                quadros=(sobe + 13, sobe + 28)), cena.collection, v)
    for o in [*v.children_recursive]:
        if o.type == 'MESH':
            constante(o, 'hide_render', {1: True, 206: False})
    chaves(v, None, rotation_euler={sobe + 14: graus(*rot), 330: graus(rot[0], rot[1], rot[2] + 16)})

# ── câmera: um rig (posição) e duas lentes, paisagem e retrato, mirando o mesmo alvo ─────────────
alvo = bpy.data.objects.new('alvo', None)
cena.collection.objects.link(alvo)
cameras = {}
for orientacao in ('paisagem', 'retrato'):
    dados = bpy.data.cameras.new(orientacao)
    dados.sensor_width, dados.sensor_fit = 36, 'AUTO'
    dados.dof.use_dof, dados.dof.focus_object = True, alvo
    c = bpy.data.objects.new(f'camera_{orientacao}', dados)
    cena.collection.objects.link(c)
    c.parent = rig
    t = c.constraints.new('TRACK_TO')
    t.target, t.track_axis, t.up_axis = alvo, 'TRACK_NEGATIVE_Z', 'UP_Y'
    cameras[orientacao] = c


def ponto(obj, q):
    cena.frame_set(q)
    return obj.matrix_world.translation.copy()


# [quadro, posição, alvo, lente paisagem, deslocamento x paisagem, lente retrato, deslocamento y retrato, f-stop, névoa início, profundidade]
TOMADAS = [
    (1, (GX + 0.2, -14.5, 0.9), (GX, GY, 2.35), 60, 0.0, 74, 0.0, 0.5, 15, 16),
    (14, (GX + 0.2, -14.3, 0.88), (GX, GY, 2.2), 60, 0.0, 74, 0.0, 0.5, 15, 16),
    (34, (GX - 0.2, -10.8, 0.95), (GX, GY, 0.85), 82, 0.0, 96, 0.02, 0.6, 12, 14),
    (56, (GX - 0.1, -10.6, 0.98), (GX + 0.1, GY, 0.9), 80, 0.0, 94, 0.04, 0.6, 12, 14),
    (72, (1.0, -13.2, 1.0), (1.9, 0.9, 1.0), 62, -0.08, 76, 0.06, 0.45, 14, 15),
    (88, (0.6, -13.6, 1.25), (1.75, 0.75, 1.35), 62, -0.13, 76, 0.08, 0.45, 15, 15),
    (112, (0.8, -15.0, 1.55), (1.8, 0.42, 1.95), 66, -0.16, 80, 0.1, 0.5, 16, 15),
    (124, (0.8, -14.4, 1.65), (1.8, 0.42, 2.0), 66, -0.16, 80, 0.1, 0.5, 16, 15),
    (144, (0.4, -12.6, 3.5), (1.6, 1.0, 1.6), 54, -0.15, 64, 0.08, 0.6, 14.2, 6),
    (156, (0.1, -12.4, 3.6), (1.6, 1.0, 1.6), 54, -0.15, 64, 0.08, 0.6, 14.2, 6),
]
for q, pos, mira, lp, sxp, lr, syr, fs, ni, nd in TOMADAS:
    estudio.chave_nevoa(cena, q, ni, nd)
chaves(rig, None, location={q: Vector(p) for q, p, *_ in TOMADAS})
chaves(alvo, None, location={q: Vector(m) for q, _, m, *_ in TOMADAS})

# macro: a mira vem da posição real do processador, já com o aparelho deitado e as camadas afastadas
centro_soc = ponto(soc, 176)
lado = Vector((0.55, -1.0, 0.32)).normalized()
MACRO_TOMADAS = [(176, centro_soc + lado * 1.7, centro_soc + Vector((0.08, 0, 0)), 70, -0.12, 82, 0.06, 0.4, 2.2, 3.5),
                 (188, centro_soc + lado * 1.5, centro_soc + Vector((0.08, 0, 0)), 72, -0.12, 84, 0.06, 0.4, 2.0, 3.5),
                 (198, (0.2, -12.4, 3.6), (1.6, 1.0, 1.6), 54, -0.15, 64, 0.08, 0.6, 14.2, 6)]
FINAIS = [
    (216, (0.8, -14.6, 1.8), (1.9, 0.6, 1.9), 66, -0.15, 80, 0.1, 0.5, 15, 16),
    (232, (2.8, -15.5, 1.75), (4.2, 1.6, 1.8), 50, -0.12, 60, 0.08, 0.6, 16, 18),
    (244, (3.2, -15.2, 1.7), (4.5, 1.8, 1.8), 50, -0.12, 60, 0.08, 0.6, 16, 18),
    (256, (5.4, -15.6, 1.55), (6.3, 2.3, 1.55), 48, -0.1, 58, 0.08, 0.6, 16, 18),
    (276, (8.6, -14.6, 1.4), (9.8, 2.5, 1.45), 48, -0.1, 58, 0.08, 0.6, 15, 18),
    (296, (10.2, -12.8, 1.7), (11.3, 2.6, 1.95), 50, -0.14, 60, 0.1, 0.6, 14, 16),
    (306, (11.8, -12.6, 1.5), (12.9, 2.2, 1.45), 50, -0.12, 60, 0.1, 0.6, 14, 16),
    (318, (13.5, -12.4, 1.35), (14.6, 1.8, 1.0), 50, -0.1, 60, 0.08, 0.7, 14, 16),
    (330, (13.8, -11.2, 1.25), (14.6, 1.8, 1.0), 52, -0.1, 62, 0.08, 0.7, 13, 16),
]
for q, pos, mira, *_r in MACRO_TOMADAS + FINAIS:
    rig.location, alvo.location = pos, mira
    rig.keyframe_insert('location', frame=q)
    alvo.keyframe_insert('location', frame=q)
for q, _p, _m, lp, sxp, lr, syr, fs, ni, nd in MACRO_TOMADAS + FINAIS:
    estudio.chave_nevoa(cena, q, ni, nd)
for o in (rig, alvo):
    for fc in o.animation_data.action.fcurves:
        for k in fc.keyframe_points:
            k.handle_left_type = k.handle_right_type = 'AUTO_CLAMPED'
TODAS = TOMADAS + MACRO_TOMADAS + FINAIS

# lente e enquadramento por orientação: a paisagem empurra o assunto para a direita (texto à esquerda),
# o retrato baixa o assunto (texto em cima)
for orientacao, c in cameras.items():
    for q, _p, _m, lp, sxp, lr, syr, fs, *_n in TODAS:
        c.data.lens = lp if orientacao == 'paisagem' else lr
        c.data.shift_x = sxp if orientacao == 'paisagem' else 0.0
        c.data.shift_y = 0.0 if orientacao == 'paisagem' else syr
        c.data.dof.aperture_fstop = fs
        for prop in ('lens', 'shift_x', 'shift_y'):
            c.data.keyframe_insert(prop, frame=q)
        c.data.dof.keyframe_insert('aperture_fstop', frame=q)

# ferro entra pelo alto à direita até tocar a ilha ao lado do processador; a brasa acende no contato
cam_macro = Vector(MACRO_TOMADAS[0][1])
frente = (centro_soc - cam_macro).normalized()
direita = frente.cross(Vector((0, 0, 1))).normalized()
cima = direita.cross(frente)
contato = centro_soc + direita * 0.16 - cima * 0.02
direcao = (direita * 0.5 + cima * 0.8 + frente * 0.3).normalized()
rot_ferro = direcao.to_track_quat('Z', 'Y').to_euler()
ferro.rotation_euler = rot_ferro
chaves(ferro, None, location={160: contato + direcao * 2.2 + Vector((0, 0, 0.6)), 176: contato + direcao * 0.405, 188: contato + direcao * 0.405,
                              200: contato + direcao * 2.4})
for q, forca in {1: 0.0, 170: 0.0, 178: 26.0, 188: 30.0, 196: 0.0}.items():
    for m in ('brasa',):
        no = bpy.data.materials[m].node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
        no.default_value = forca
        no.keyframe_insert('default_value', frame=q)

# ── traço cobre na tela do hero: placa estreita na direção exata que o vidro espelha para a câmera ─────────────
cena.frame_set(112)
vidro_frente = bpy.data.objects['vidro_frontal']
centro_tela = vidro_frente.matrix_world.translation.copy()
normal_tela = (vidro_frente.matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized()
olho = (cameras['paisagem'].matrix_world.translation - centro_tela).normalized()
espelho = 2 * normal_tela.dot(olho) * normal_tela - olho
for k, (largura, forca, desvio) in enumerate(((0.42, 30.0, 0.0), (0.16, 22.0, 0.11))):
    tr = estudio.cartao(cena, f'traco_tela_{k}', (0, 0, 0), (0, 0, 1), largura, 13.0, (1.0, 0.5, 0.2), forca, borda=0.95)
    ponto_traco = centro_tela + (espelho + Vector((desvio, 0, 0))).normalized() * 15.0
    tr.location = ponto_traco
    q = (centro_tela - ponto_traco).to_track_quat('Z', 'Y')
    from mathutils import Quaternion
    tr.rotation_euler = (q @ Quaternion((0, 0, 1), math.radians(38))).to_euler()

# ── manifesto do roteiro (t → quadro) e âncoras dos rótulos para o renderizador ─────────────────
json.dump({'mapa': MAPA, 'quadros': QUADRO_FINAL, 'fps': FPS}, open(os.path.join(SAIDA, 'roteiro.json'), 'w'))
cena.frame_set(SIM[0] - 1)
deps = bpy.context.evaluated_depsgraph_get()
caixa_gota = [gota.matrix_world @ Vector(c) for c in gota.evaluated_get(deps).bound_box]
print('RNCWEB · gota no quadro da troca: z', round(min(v.z for v in caixa_gota), 3), '→', round(max(v.z for v in caixa_gota), 3),
      'largura', round(max(v.x for v in caixa_gota) - min(v.x for v in caixa_gota), 3))
cena.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SAIDA, ARQUIVO), compress=True)
print('RNCWEB · cena do filme montada', len(bpy.data.objects), 'objetos')
