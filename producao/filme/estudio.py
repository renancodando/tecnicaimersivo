# RNCWEB · estúdio do filme no Cycles: fundo marfim exato, céu de reflexo direcional, faixas de luz cobre e névoa até o fundo
import math

import bpy
from mathutils import Vector

# cor linear que o Khronos PBR Neutral devolve como o marfim da página (#f4e8db), medida no PNG final com névoa e compositor
FUNDO = (1.105, 0.983, 0.866)


def _ligar(nt, a, b):
    nt.links.new(a, b)


def _mat(nt, op, a=None, b=None, c=None):
    m = nt.nodes.new('ShaderNodeMath')
    m.operation = op
    for k, v in enumerate((a, b, c)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            m.inputs[k].default_value = v
        else:
            _ligar(nt, v, m.inputs[k])
    return m.outputs[0]


def _faixa(nt, valor, de, ate):
    r = nt.nodes.new('ShaderNodeMapRange')
    r.interpolation_type = 'SMOOTHSTEP'
    r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = de, ate
    _ligar(nt, valor, r.inputs['Value'])
    return r.outputs['Result']


def mundo(cena):
    """estúdio de produto: ciclorama marfim no horizonte de trás (o líquido distante espelha o fundo e some nele),
    teto escuro com zênite morno e frente escura — é o contraste que desenha vidro, metal e líquido"""
    w = bpy.data.worlds.new('estudio')
    cena.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    n = nt.nodes.new
    coord, sep = n('ShaderNodeTexCoord'), n('ShaderNodeSeparateXYZ')
    _ligar(nt, coord.outputs['Generated'], sep.inputs[0])
    z = sep.outputs['Z']
    elevacao = _mat(nt, 'DIVIDE', z, 0.11)
    faixa = _mat(nt, 'EXPONENT', _mat(nt, 'MULTIPLY', _mat(nt, 'MULTIPLY', elevacao, elevacao), -1.0))
    tras = _faixa(nt, sep.outputs['Y'], -0.3, 0.65)
    ciclorama = _mat(nt, 'MULTIPLY', faixa, tras)
    zenite = _faixa(nt, z, 0.25, 1.0)
    a, b, soma, base = n('ShaderNodeVectorMath'), n('ShaderNodeVectorMath'), n('ShaderNodeVectorMath'), n('ShaderNodeVectorMath')
    a.operation, a.inputs[0].default_value = 'SCALE', tuple(c * 0.14 for c in FUNDO)
    _ligar(nt, ciclorama, a.inputs['Scale'])
    b.operation, b.inputs[0].default_value = 'SCALE', (0.15, 0.12, 0.1)
    _ligar(nt, zenite, b.inputs['Scale'])
    soma.operation = 'ADD'
    _ligar(nt, a.outputs['Vector'], soma.inputs[0])
    _ligar(nt, b.outputs['Vector'], soma.inputs[1])
    base.operation, base.inputs[1].default_value = 'ADD', (0.011, 0.008, 0.0065)
    _ligar(nt, soma.outputs['Vector'], base.inputs[0])
    ceu, camera = n('ShaderNodeBackground'), n('ShaderNodeBackground')
    _ligar(nt, base.outputs['Vector'], ceu.inputs['Color'])
    camera.inputs['Color'].default_value = (*FUNDO, 1)
    caminho, mix, saida = n('ShaderNodeLightPath'), n('ShaderNodeMixShader'), n('ShaderNodeOutputWorld')
    _ligar(nt, caminho.outputs['Is Camera Ray'], mix.inputs['Fac'])
    _ligar(nt, ceu.outputs[0], mix.inputs[1])
    _ligar(nt, camera.outputs[0], mix.inputs[2])
    _ligar(nt, mix.outputs[0], saida.inputs['Surface'])
    return w


# as luzes andam presas ao rig da câmera (só translação): a direção é calculada a partir desta posição de referência
REFERENCIA = Vector((0.5, -10.5, 1.5))


def luz(cena, nome, pos, alvo, cor, potencia, sx, sy):
    d = bpy.data.lights.new(nome, 'AREA')
    d.shape, d.size, d.size_y, d.color, d.energy = 'RECTANGLE', sx, sy, cor, potencia
    o = bpy.data.objects.new(nome, d)
    cena.collection.objects.link(o)
    o.location = Vector(pos) - REFERENCIA
    o.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    return o


def cartao(cena, nome, pos, alvo, largura, altura, cor, forca, borda=0.4, giro=0.0):
    """placa emissiva invisível à câmera com borda em degradê: reflete como um softbox difusor de verdade,
    sem o retângulo chapado e estourado que uma luz de área deixa no vidro e no líquido"""
    me = bpy.data.meshes.new(nome)
    me.from_pydata([(-largura / 2, -altura / 2, 0), (largura / 2, -altura / 2, 0), (largura / 2, altura / 2, 0), (-largura / 2, altura / 2, 0)], [], [(0, 1, 2, 3)])
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    coord, sep = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ')
    _ligar(nt, coord.outputs['Generated'], sep.inputs[0])

    def perfil(eixo):
        centro = _mat(nt, 'SUBTRACT', 0.5, _mat(nt, 'ABSOLUTE', _mat(nt, 'SUBTRACT', sep.outputs[eixo], 0.5)))
        return _faixa(nt, centro, 0.0, borda * 0.5)

    intensidade = _mat(nt, 'MULTIPLY', _mat(nt, 'MULTIPLY', perfil('X'), perfil('Y')), forca)
    emissao, saida = nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeOutputMaterial')
    emissao.inputs['Color'].default_value = (*cor, 1)
    _ligar(nt, intensidade, emissao.inputs['Strength'])
    _ligar(nt, emissao.outputs[0], saida.inputs['Surface'])
    me.materials.append(m)
    o = bpy.data.objects.new(nome, me)
    cena.collection.objects.link(o)
    o.location = Vector(pos) - REFERENCIA
    q = (Vector(alvo) - Vector(pos)).to_track_quat('Z', 'Y')
    if giro:
        from mathutils import Quaternion
        q = q @ Quaternion((0, 0, 1), math.radians(giro))
    o.rotation_euler = q.to_euler()
    o.visible_camera = o.visible_shadow = False
    return o


def iluminar(cena):
    """chave difusa (fora dos reflexos), placas em degradê para o que o vidro e o líquido espelham, réguas cobre de recorte"""
    cobre = (1.0, 0.36, 0.09)
    chave = luz(cena, 'chave', (-5.5, -4.5, 8.0), (1.0, 0.5, 1.2), (1.0, 0.9, 0.8), 2200, 5.0, 3.5)
    chave.visible_glossy = False
    return {
        'chave': chave,
        'teto': cartao(cena, 'teto', (0.8, -1.0, 10.5), (0.8, 1.5, 0.0), 13.0, 6.0, (1.0, 0.9, 0.8), 2.0, borda=0.8),
        'faixa_direita': luz(cena, 'faixa_direita', (9.0, 4.0, 1.4), (1.0, 0.5, 0.8), cobre, 5200, 0.35, 9.0),
        'faixa_esquerda': luz(cena, 'faixa_esquerda', (-8.5, 5.0, 1.0), (0.5, 0.5, 0.6), cobre, 4200, 0.35, 9.0),
        # réguas diagonais atrás da câmera: o traço cobre que atravessa a tela e o vidro, como nas referências
        'regua_esquerda': cartao(cena, 'regua_esquerda', (-3.0, -17.5, 3.0), (1.8, 0.4, 2.0), 0.9, 8.0, (1.0, 0.45, 0.16), 34.0, borda=0.9, giro=-34),
        'regua_direita': cartao(cena, 'regua_direita', (4.6, -16.5, 2.2), (1.8, 0.4, 2.0), 0.6, 7.0, (1.0, 0.52, 0.24), 22.0, borda=0.9, giro=28),
        'recorte_alto': luz(cena, 'recorte_alto', (3.5, 7.0, 6.5), (1.2, 0.0, 1.2), (1.0, 0.62, 0.38), 1500, 2.0, 2.0),
        # placa cobre baixa atrás do assunto: filetes nas cristas das ondas, com núcleo quente e borda que morre suave
        'faixa_fundo': cartao(cena, 'faixa_fundo', (0.5, 17.0, 2.2), (0.5, 0.0, 0.0), 26.0, 0.55, (1.0, 0.44, 0.15), 24.0, borda=0.9),
    }


def liquido():
    """óleo escuro: quase nada de difuso, Fresnel puro; o brilho vem do céu e das faixas cobre"""
    m = bpy.data.materials.new('liquido')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.009, 0.0052, 0.0036, 1)
    b.inputs['Roughness'].default_value = 0.055
    b.inputs['IOR'].default_value = 1.47
    m['rncweb'] = 'RNCWEB'
    return m


def nevoa(cena):
    """a névoa mistura o fundo distante com a cor exata do céu da câmera: o líquido some no marfim sem linha de horizonte"""
    cena.view_layers[0].use_pass_mist = True
    cena.world.mist_settings.falloff = 'QUADRATIC'
    cena.use_nodes = True
    nt = cena.node_tree
    nt.nodes.clear()
    camada, mix, saida = nt.nodes.new('CompositorNodeRLayers'), nt.nodes.new('CompositorNodeMixRGB'), nt.nodes.new('CompositorNodeComposite')
    mix.inputs[2].default_value = (*FUNDO, 1)
    nt.links.new(camada.outputs['Mist'], mix.inputs['Fac'])
    nt.links.new(camada.outputs['Image'], mix.inputs[1])
    nt.links.new(mix.outputs[0], saida.inputs['Image'])


def chave_nevoa(cena, quadro, inicio, profundidade):
    ms = cena.world.mist_settings
    ms.start, ms.depth = inicio, profundidade
    ms.keyframe_insert('start', frame=quadro)
    ms.keyframe_insert('depth', frame=quadro)


def configurar(cena, largura, altura, amostras=40, limiar=0.03):
    r, c = cena.render, cena.cycles
    r.engine = 'CYCLES'
    c.device = 'CPU'
    r.resolution_x, r.resolution_y, r.resolution_percentage = largura, altura, 100
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold, c.adaptive_min_samples = amostras, True, limiar, 8
    c.use_denoising, c.denoiser, c.denoising_prefilter = True, 'OPENIMAGEDENOISE', 'ACCURATE'
    c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 10, 2, 4, 8, 8
    c.volume_bounces = 0
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 6.0
    c.blur_glossy = 0.8
    r.use_persistent_data = True
    r.use_motion_blur, r.motion_blur_shutter = True, 0.35
    r.dither_intensity = 0.6
    # PBR Neutral: cor de marca fiel até o joelho e realces comprimidos sem virar amarelo-chapado
    cena.view_settings.view_transform = 'Khronos PBR Neutral'
    cena.view_settings.look = 'None'
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'PNG', 'RGB', '8'
    r.image_settings.compression = 15
    r.film_transparent = False
    r.fps = 24


def materia_que_vira(nome, liquido, destino=None, eixo='Y', de=1.0, ate=-1.0, quadros=(1, 2), largura=0.05, gotas=0.12):
    """líquido que escorre e revela o que está por baixo: uma frente com dedos de gota desce pelo eixo local entre
    os dois quadros; acima dela fica `destino` (ou nada), abaixo segue o líquido, com um menisco brilhando na borda"""
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    n = nt.nodes.new
    coord, sep = n('ShaderNodeTexCoord'), n('ShaderNodeSeparateXYZ')
    _ligar(nt, coord.outputs['Object'], sep.inputs[0])
    eixos = 'XYZ'
    lado = eixos[(eixos.index(eixo) + 1) % 3] if eixo != 'X' else 'Z'
    # ruído esticado ao longo do eixo: vira filetes verticais, então a frente desce em dedos e não em linha reta
    estica = n('ShaderNodeCombineXYZ')
    _ligar(nt, _mat(nt, 'MULTIPLY', sep.outputs[lado], 7.0), estica.inputs[0])
    _ligar(nt, _mat(nt, 'MULTIPLY', sep.outputs[eixo], 0.8), estica.inputs[1])
    ruido = n('ShaderNodeTexNoise')
    ruido.inputs['Scale'].default_value, ruido.inputs['Detail'].default_value = 1.0, 2.0
    _ligar(nt, estica.outputs[0], ruido.inputs['Vector'])
    nivel = n('ShaderNodeValue')
    nivel.label = 'nivel'
    for q, v in zip(quadros, (de, ate)):
        nivel.outputs[0].default_value = v
        nivel.outputs[0].keyframe_insert('default_value', frame=q)
    posicao = _mat(nt, 'MULTIPLY_ADD', _mat(nt, 'SUBTRACT', ruido.outputs['Fac'], 0.5), gotas * 2, sep.outputs[eixo])
    revelado = _faixa(nt, _mat(nt, 'SUBTRACT', posicao, nivel.outputs[0]), -largura, largura)
    # menisco: lombada fina logo abaixo da frente, só na normal (é ela que pega o filete de luz)
    dist = _mat(nt, 'DIVIDE', _mat(nt, 'SUBTRACT', posicao, _mat(nt, 'SUBTRACT', nivel.outputs[0], largura * 1.5)), largura * 1.2)
    lombada = _mat(nt, 'EXPONENT', _mat(nt, 'MULTIPLY', _mat(nt, 'MULTIPLY', dist, dist), -1.0))
    relevo = n('ShaderNodeBump')
    relevo.inputs['Strength'].default_value, relevo.inputs['Distance'].default_value = 0.8, 0.02
    _ligar(nt, lombada, relevo.inputs['Height'])
    fonte = liquido.node_tree.nodes['Principled BSDF']
    bsdf = n('ShaderNodeBsdfPrincipled')
    for entrada in ('Base Color', 'Roughness', 'IOR'):
        bsdf.inputs[entrada].default_value = fonte.inputs[entrada].default_value
    _ligar(nt, relevo.outputs['Normal'], bsdf.inputs['Normal'])
    mix, saida = n('ShaderNodeMixShader'), n('ShaderNodeOutputMaterial')
    _ligar(nt, revelado, mix.inputs['Fac'])
    _ligar(nt, bsdf.outputs[0], mix.inputs[1])
    if destino is None:
        _ligar(nt, n('ShaderNodeBsdfTransparent').outputs[0], mix.inputs[2])
        m.blend_method = 'HASHED'
    else:
        grupo = n('ShaderNodeGroup')
        grupo.node_tree = destino
        _ligar(nt, grupo.outputs[0], mix.inputs[2])
    _ligar(nt, mix.outputs[0], saida.inputs['Surface'])
    m['rncweb'] = 'RNCWEB'
    return m
