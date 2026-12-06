# RNCWEB · estúdio do filme no Cycles: fundo marfim que só a câmera e a luz transmitida pelo líquido enxergam, ambiente
# escuro com faixas quentes para os reflexos e líquido dielétrico com absorção de Beer–Lambert (preto a partir de ~50 µm)
import bpy
from mathutils import Vector

# sRGB (244, 229, 219) medido no marfim das referências; a vista Khronos PBR Neutral (feita para produto: comprime o
# brilho sem girar o matiz do cobre) devolve exatamente isso a partir desta entrada linear (curva invertida por Newton)
MARFIM = (1.16441, 1.00881, 0.9124)


def _no(nt, tipo, **kw):
    n = nt.nodes.new(tipo)
    for k, v in kw.items():
        if k.startswith('in_'):
            n.inputs[k[3:].replace('_', ' ')].default_value = v
        else:
            setattr(n, k, v)
    return n


def _faixa(nt, valor, de, ate):
    r = _no(nt, 'ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
    r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = de, ate
    nt.links.new(valor, r.inputs['Value'])
    return r.outputs['Result']


def _escala(nt, cor, fator):
    v = _no(nt, 'ShaderNodeVectorMath', operation='SCALE')
    v.inputs[0].default_value = cor
    nt.links.new(fator, v.inputs['Scale'])
    return v.outputs['Vector']


def _soma(nt, a, b):
    v = _no(nt, 'ShaderNodeVectorMath', operation='ADD')
    nt.links.new(a, v.inputs[0])
    nt.links.new(b, v.inputs[1])
    return v.outputs['Vector']


def mundo(cena, fundo=0.05, faixas=(), suave_az=2.0, suave_z=0.02, base=(0.004, 0.0034, 0.003)):
    """estúdio visto pelos reflexos: preto aveludado com nível `fundo` (fração do marfim) e faixas de luz retangulares em
    (azimute, seno da elevação), bordas suaves; azimute 0 = para trás da cena (+y), positivo à direita. A câmera e o raio
    que só atravessou superfícies (líquido, vidro) veem o fundo inteiro em marfim, como na página.
    faixa: {'i': intensidade, 'cor': rgb ou 'marfim', 'az': (de, até) em graus, 'z': (de, até)[, 'suave_az', 'suave_z']}"""
    w = bpy.data.worlds.new('estudio')
    cena.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    L = nt.links.new
    lp = _no(nt, 'ShaderNodeLightPath')
    # o marfim só aparece para quem veio da câmera só atravessando superfícies; qualquer reflexo no caminho, mesmo que
    # depois atravesse um vidro, já enxerga o estúdio. No fundo o Cycles conta o raio com profundidade +1 (câmera → 1,
    # duas interfaces atravessadas → 3 com transmissão 2), então o caminho limpo é profundidade − transmissão = 1
    salto = _no(nt, 'ShaderNodeMath', operation='SUBTRACT')
    L(lp.outputs['Ray Depth'], salto.inputs[0])
    L(lp.outputs['Transmission Depth'], salto.inputs[1])
    ve_fundo = _no(nt, 'ShaderNodeMath', operation='COMPARE')
    L(salto.outputs[0], ve_fundo.inputs[0])
    ve_fundo.inputs[1].default_value = 1.0
    ve_fundo.inputs[2].default_value = 0.5
    coord = _no(nt, 'ShaderNodeTexCoord')
    sep = _no(nt, 'ShaderNodeSeparateXYZ')
    L(coord.outputs['Generated'], sep.inputs[0])
    z = sep.outputs['Z']
    atan = _no(nt, 'ShaderNodeMath', operation='ARCTAN2')
    L(sep.outputs['X'], atan.inputs[0])
    L(sep.outputs['Y'], atan.inputs[1])
    graus = _no(nt, 'ShaderNodeMath', operation='MULTIPLY')
    L(atan.outputs[0], graus.inputs[0])
    graus.inputs[1].default_value = 57.29577951308232
    az = graus.outputs[0]

    def janela(v, de, ate, w):
        m = _no(nt, 'ShaderNodeMath', operation='MULTIPLY')
        L(_faixa(nt, v, de - w, de + w), m.inputs[0])
        L(_faixa(nt, v, ate + w, ate - w), m.inputs[1])
        return m.outputs[0]

    estudio = _escala(nt, tuple(c * fundo for c in MARFIM), _faixa(nt, z, -2.0, -1.0))
    for f in faixas:
        cor = MARFIM if f.get('cor', 'marfim') == 'marfim' else tuple(f['cor'])
        m = _no(nt, 'ShaderNodeMath', operation='MULTIPLY')
        L(janela(az, *f['az'], f.get('suave_az', suave_az)), m.inputs[0])
        L(janela(z, *f['z'], f.get('suave_z', suave_z)), m.inputs[1])
        estudio = _soma(nt, estudio, _escala(nt, tuple(c * f['i'] for c in cor), m.outputs[0]))
    estudio = _soma(nt, estudio, _escala(nt, base, _faixa(nt, z, -2.0, -1.0)))
    mix = _no(nt, 'ShaderNodeMix', data_type='RGBA')
    L(ve_fundo.outputs[0], mix.inputs['Factor'])
    L(estudio, mix.inputs[6])
    mix.inputs[7].default_value = (*MARFIM, 1.0)
    bg = _no(nt, 'ShaderNodeBackground')
    L(mix.outputs[2], bg.inputs['Color'])
    saida = _no(nt, 'ShaderNodeOutputWorld')
    L(bg.outputs[0], saida.inputs['Surface'])
    return w


def luz(cena, nome, pos, alvo, cor, potencia, sx, sy, forma='RECTANGLE'):
    d = bpy.data.lights.new(nome, 'AREA')
    d.shape, d.size, d.size_y, d.color, d.energy = forma, sx, sy, cor, potencia
    o = bpy.data.objects.new(nome, d)
    cena.collection.objects.link(o)
    o.location = pos
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y')
    o.visible_camera = False
    return o


# estúdio do filme: preto aveludado com faixas de luz em (azimute, seno da elevação), tudo saído de renderização inversa
# (mapa de direções refletidas do Cycles × Fresnel × faixas, pela curva PBR Neutral, contra o tom medido nas referências):
# as 4 primeiras vêm da piscina da R01; as 5 seguintes, da gota, fora da banda que a piscina reflete; as 4 últimas e o
# preto mais fundo, do ajuste conjunto que acrescentou a piscina e as lâminas da R02 sem deixar a R01 piorar
AMBIENTE = {
    'fundo': 0.057, 'suave_az': 3.1037, 'suave_z': 0.0772,
    'faixas': (
        {'i': 10.3425, 'az': (-0.1226, -3.1707), 'z': (0.0726, 0.4187)},
        {'i': 2.0346, 'cor': (1.0, 0.38, 0.1), 'az': (2.5574, 21.1135), 'z': (0.1034, 0.0233)},
        {'i': 2.0899, 'az': (-3.0337, 3.0337), 'z': (0.2689, 0.2861)},
        {'i': 1.4964, 'az': (-90.0, 90.0), 'z': (0.4868, 1.2)},
        {'i': 19.646, 'az': (-120.761, -84.723), 'z': (0.2864, 0.5862), 'suave_az': 11.0475, 'suave_z': 0.0697},
        {'i': 2.0906, 'az': (-116.747, -58.736), 'z': (0.3716, 0.4656), 'suave_az': 11.0475, 'suave_z': 0.0697},
        {'i': 2.8026, 'az': (102.427, 130.584), 'z': (0.3897, 0.6367), 'suave_az': 11.0475, 'suave_z': 0.0697},
        {'i': 1.5239, 'az': (13.72, 139.554), 'z': (-0.1596, 0.4415), 'suave_az': 11.0475, 'suave_z': 0.0697},
        {'i': 2.9674, 'az': (-37.892, 147.411), 'z': (0.6482, 0.6588), 'suave_az': 11.0475, 'suave_z': 0.0697},
        {'i': 2.62, 'cor': (1.0055, 0.4012, 0.1274), 'az': (-84.499, -84.403), 'z': (0.0364, 0.1418), 'suave_az': 5.2429, 'suave_z': 0.1601},
        {'i': 1.2511, 'cor': (1.1191, 0.8354, 0.6883), 'az': (144.713, 149.626), 'z': (-0.1833, 0.0331), 'suave_az': 5.2429, 'suave_z': 0.1601},
        {'i': 0.8914, 'cor': (1.1328, 0.8878, 0.7561), 'az': (-177.76, -96.073), 'z': (0.6858, 0.9611), 'suave_az': 5.2429, 'suave_z': 0.1601},
        {'i': 9.3662, 'cor': (1.1076, 0.7915, 0.6316), 'az': (60.843, 145.135), 'z': (-0.1458, -0.1399), 'suave_az': 5.2429, 'suave_z': 0.1601},
    ),
}

# luzes de área extras por cena (o estúdio do líquido é todo feito pelas faixas do ambiente)
LUZES = {}


def iluminar(cena, ajustes=None, alvo=(0.0, 0.0, 3.0)):
    """luzes de área invisíveis à câmera; `ajustes` sobrepõe campos por luz e potência 0 apaga a luz"""
    luzes = {}
    for nome, base in LUZES.items():
        p = {**base, **((ajustes or {}).get(nome, {}))}
        if p['potencia'] > 0:
            luzes[nome] = luz(cena, nome, p['pos'], p.get('alvo', alvo), p['cor'], p['potencia'], *p['tamanho'])
    for nome, p in (ajustes or {}).items():
        if nome not in LUZES:
            luzes[nome] = luz(cena, nome, p['pos'], p.get('alvo', alvo), p['cor'], p['potencia'], *p['tamanho'])
    return luzes


def material_liquido(densidade=400.0, cor_absorcao=(0.80, 0.50, 0.0), rugosidade=0.03, ior=1.47):
    """óleo escuro: dielétrico com absorção homogênea σ_a = densidade·(1 − cor) ≈ (80, 200, 400) por mm (1 u = 1 mm).
    Corpo, fio e as lâminas da coroa (50–350 µm) saem pretos e o desenho vem só dos reflexos, como nas referências;
    só a borda finíssima do aro ainda deixa passar um âmbar escuro"""
    m = bpy.data.materials.new('liquido')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    b = _no(nt, 'ShaderNodeBsdfPrincipled', in_Roughness=rugosidade, in_IOR=ior, in_Transmission_Weight=1.0)
    b.inputs['Base Color'].default_value = (1.0, 1.0, 1.0, 1.0)
    v = _no(nt, 'ShaderNodeVolumeAbsorption', in_Density=densidade)
    v.inputs['Color'].default_value = (*cor_absorcao, 1.0)
    o = _no(nt, 'ShaderNodeOutputMaterial')
    nt.links.new(b.outputs[0], o.inputs['Surface'])
    nt.links.new(v.outputs[0], o.inputs['Volume'])
    m.cycles.homogeneous_volume = True
    return m


def fundo_da_piscina(cena, z=-6.0, lado=4000.0):
    """a piscina não tem fim visível, mas o volume precisa fechar: sem um fundo, o raio refratado escapa para o infinito
    sem passar pela absorção e o líquido parece vidro claro"""
    import bmesh
    me = bpy.data.meshes.new('fundo')
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=lado / 2)
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.new('fundo')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1.0
    me.materials.append(m)
    o = bpy.data.objects.new('fundo', me)
    o.location = (0, 0, z)
    cena.collection.objects.link(o)
    return o


def camera(cena, pos, alvo, lente=85.0, foco=None, f=0.0):
    d = bpy.data.cameras.new('camera')
    d.lens, d.sensor_width, d.sensor_fit = lente, 36.0, 'HORIZONTAL'
    d.clip_start, d.clip_end = 0.05, 5000.0
    o = bpy.data.objects.new('camera', d)
    cena.collection.objects.link(o)
    o.location = pos
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y')
    if f > 0:
        d.dof.use_dof = True
        d.dof.focus_distance = foco if foco else (Vector(alvo) - Vector(pos)).length
        d.dof.aperture_fstop = f
    cena.camera = o
    return o


def configurar(cena, largura, altura, amostras=128, ruido=0.02):
    cena.render.engine = 'CYCLES'
    c = cena.cycles
    c.device = 'CPU'
    c.samples = amostras
    c.use_adaptive_sampling = True
    c.adaptive_threshold = ruido
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 24, 2, 8
    c.transmission_bounces, c.transparent_max_bounces, c.volume_bounces = 20, 8, 0
    c.caustics_reflective = c.caustics_refractive = False
    c.blur_glossy = 0.6
    c.sample_clamp_indirect = 12.0
    r = cena.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = largura, altura, 100
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGB'
    r.image_settings.color_depth = '8'
    cena.view_settings.view_transform = 'Khronos PBR Neutral'
    cena.view_settings.look = 'None'
    cena.view_settings.exposure = 0.0
    cena.view_settings.gamma = 1.0
    cena.display_settings.display_device = 'sRGB'
