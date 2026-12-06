# RNCWEB · o aparelho em qualidade de filme: curvas três vezes mais finas, lentes com elementos internos e materiais do Cycles
import math
import os
import sys

import bpy
import bmesh
from mathutils import Matrix

AQUI = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.abspath(os.path.join(AQUI, '..', 'saida'))
sys.path.append(os.path.join(AQUI, '..', 'blender'))
import base  # noqa: E402

base.DETALHE = 3


def cupula(r_base, h, x, y, z, seg=72, aneis=12):
    """calota esférica apontando para -z, para fora do verso"""
    raio = (r_base ** 2 + h ** 2) / (2 * h)
    a_max = math.asin(min(1.0, r_base / raio))
    bm = bmesh.new()
    topo = bm.verts.new((x, y, z - h))
    anterior = None
    for i in range(1, aneis + 1):
        th = a_max * i / aneis
        rr, zz = raio * math.sin(th), raio * math.cos(th) - (raio - h)
        laco = [bm.verts.new((x + rr * math.cos(2 * math.pi * k / seg), y + rr * math.sin(2 * math.pi * k / seg), z - zz)) for k in range(seg)]
        for k in range(seg):
            j = (k + 1) % seg
            bm.faces.new((topo, laco[k], laco[j]) if anterior is None else (anterior[k], laco[k], laco[j], anterior[j]))
        anterior = laco
    bm.faces.new(anterior)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def lente(x, y, z0, raio, partes):
    """lente de verdade: anel polido oco, poço preto com degraus, elemento de vidro tratado e safira por cima"""
    alt = 0.038
    base.material('safira', (1, 1, 1), rug=0.0, transm=1.0, ior=1.77)
    base.material('elemento', (0.004, 0.004, 0.006), rug=0.02)
    base.material('barril', (0.012, 0.012, 0.013), rug=0.5)
    partes.setdefault('lente', [])
    partes.setdefault('bronze', []).append(base.anel(2 * raio, 2 * raio, raio, raio * 0.16, alt, bisel_ext=0.0065, bisel_int=0.002, seg=24, segb=4, z=z0 - alt / 2))
    partes.setdefault('barril', []).append(base.cilindro(raio * 0.85, 0.004, seg=64, x=x, y=y, z=z0 - 0.002))
    partes['barril'].append(base.coroa(raio * 0.6, raio * 0.85, 0.008, seg=64, x=x, y=y, z=z0 - 0.008))
    partes.setdefault('preto', []).append(base.coroa(raio * 0.5, raio * 0.6, 0.016, seg=64, x=x, y=y, z=z0 - 0.012))
    partes.setdefault('elemento', []).append(cupula(raio * 0.5, raio * 0.16, x, y, z0 - 0.014))
    partes.setdefault('safira', []).append(base.cilindro(raio * 0.84, 0.0035, seg=64, x=x, y=y, z=z0 - alt + 0.004))


base.GANCHOS['lente'] = lente
import celular  # noqa: E402  — constrói o aparelho inteiro com o detalhe do filme

ENTRADAS = {'cor': 'Base Color', 'metal': 'Metallic', 'rug': 'Roughness', 'ior': 'IOR', 'transm': 'Transmission Weight', 'verniz': 'Coat Weight',
            'verniz_rug': 'Coat Roughness', 'filme': 'Thin Film Thickness', 'filme_ior': 'Thin Film IOR', 'emissao_cor': 'Emission Color',
            'emissao': 'Emission Strength', 'esp': 'Specular IOR Level', 'anis': 'Anisotropic'}


def pbr(nome, bisel=0.0, **v):
    m = bpy.data.materials.get(nome) or base.material(nome, (0.5, 0.5, 0.5))
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    for k, val in v.items():
        b.inputs[ENTRADAS[k]].default_value = (*val, 1) if k in ('cor', 'emissao_cor') else val
    if bisel:
        # cantos vivos não existem: o Bevel do Cycles arredonda a normal e cada aresta ganha seu filete de luz
        bv = nt.nodes.new('ShaderNodeBevel')
        bv.inputs['Radius'].default_value = bisel
        bv.samples = 6
        nt.links.new(bv.outputs['Normal'], b.inputs['Normal'])
        nt.links.new(bv.outputs['Normal'], b.inputs['Coat Normal'])
    return m, nt, b


def relevo(nt, b, tipo, escala, forca, distancia=0.0004, aneis=False):
    coord = nt.nodes.new('ShaderNodeTexCoord')
    tex = nt.nodes.new('ShaderNodeTexWave' if aneis else tipo)
    if aneis:
        tex.wave_type, tex.rings_direction = 'RINGS', 'SPHERICAL'
    tex.inputs['Scale'].default_value = escala
    nt.links.new(coord.outputs['Object' if aneis else 'Generated'], tex.inputs['Vector'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = forca, distancia
    nt.links.new(tex.outputs['Fac'], bump.inputs['Height'])
    if b.inputs['Normal'].is_linked:
        nt.links.new(b.inputs['Normal'].links[0].from_socket, bump.inputs['Normal'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])


def materiais_cycles(cor_moldura=(0.93, 0.6, 0.44), cor_traseira=(0.05, 0.034, 0.027)):
    pbr('bronze', bisel=0.006, cor=cor_moldura, metal=1.0, rug=0.13, anis=0.0)
    pbr('vidroTraseiro', bisel=0.004, cor=cor_traseira, metal=0.0, rug=0.16, verniz=1.0, verniz_rug=0.05)
    colado(pbr('vidro', bisel=0.003, cor=(1, 1, 1), transm=1.0, rug=0.0, ior=1.5))
    pbr('safira', cor=(1, 1, 1), transm=1.0, rug=0.0, ior=1.77, filme=160.0, filme_ior=1.38)
    pbr('lente', cor=(0.004, 0.004, 0.006), rug=0.03, verniz=1.0, verniz_rug=0.0, filme=380.0, filme_ior=1.38)
    _, nt, b = pbr('elemento', cor=(0.004, 0.004, 0.006), rug=0.02, verniz=1.0, verniz_rug=0.0, filme=520.0, filme_ior=1.45)
    _, nt, b = pbr('barril', cor=(0.012, 0.012, 0.013), rug=0.55)
    relevo(nt, b, None, 900.0, 0.35, aneis=True)
    pbr('preto', bisel=0.002, cor=(0.006, 0.006, 0.006), rug=0.32)
    _, nt, b = pbr('luzFlash', cor=(0.92, 0.84, 0.66), rug=0.42)
    relevo(nt, b, None, 420.0, 0.5, aneis=True)
    pbr('plastico', cor=(0.03, 0.028, 0.026), rug=0.55)
    antena = base.material('antena', (0.36, 0.24, 0.18), rug=0.42)
    bpy.data.objects['antenas'].data.materials[0] = antena
    pbr('titanio', bisel=0.003, cor=(0.66, 0.64, 0.62), metal=1.0, rug=0.3)
    _, nt, b = pbr('blindagem', bisel=0.002, cor=(0.8, 0.79, 0.76), metal=1.0, rug=0.26)
    relevo(nt, b, 'ShaderNodeTexNoise', 2400.0, 0.15)
    pbr('encapsulamento', bisel=0.002, cor=(0.018, 0.018, 0.019), rug=0.6)
    pbr('ouro', cor=(0.96, 0.72, 0.4), metal=1.0, rug=0.2)
    pbr('estanho', cor=(0.86, 0.85, 0.83), metal=1.0, rug=0.28)
    pbr('ceramica', cor=(0.56, 0.42, 0.27), rug=0.45, verniz=0.3)
    pbr('resistor', cor=(0.02, 0.02, 0.02), rug=0.5)
    pbr('tantalo', cor=(0.8, 0.45, 0.08), rug=0.36, verniz=0.4)
    pbr('grafite', cor=(0.035, 0.033, 0.031), metal=0.3, rug=0.34)
    pbr('flexivel', cor=(0.86, 0.44, 0.12), rug=0.28, transm=0.35, verniz=0.6, verniz_rug=0.1)
    pbr('bateria', bisel=0.004, cor=(0.03, 0.03, 0.032), rug=0.42, verniz=0.5, verniz_rug=0.3)
    pbr('adesivo', cor=(0.86, 0.83, 0.76), rug=0.65)
    pbr('cobre', cor=(0.96, 0.5, 0.28), metal=1.0, rug=0.2)
    pbr('parafuso', bisel=0.001, cor=(0.72, 0.71, 0.69), metal=1.0, rug=0.24)
    tela()
    placa()


def colado(trio):
    """vidro colado na tela (OCA, índices casados): só a face de fora reflete; pela face de dentro a luz passa direto"""
    m, nt, b = trio
    saida = nt.nodes['Material Output']
    geo, transp, mix = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(geo.outputs['Backfacing'], mix.inputs['Fac'])
    nt.links.new(b.outputs['BSDF'], mix.inputs[1])
    nt.links.new(transp.outputs['BSDF'], mix.inputs[2])
    nt.links.new(mix.outputs['Shader'], saida.inputs['Surface'])
    return trio


def tela():
    """OLED em repouso: preto de verdade (o polarizador circular engole o reflexo das camadas de dentro), com um brilho
    cobre muito baixo subindo do canto; o vidro por cima faz o resto"""
    m, nt, b = pbr('tela', cor=(0.002, 0.002, 0.002), rug=0.25, emissao=0.0, esp=0.0)
    coord, sep, rampa = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(coord.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Y'], rampa.inputs['Fac'])
    e = rampa.color_ramp.elements
    e[0].position, e[0].color = 0.0, (0.3, 0.09, 0.02, 1)
    e[1].position, e[1].color = 0.55, (0, 0, 0, 1)
    nt.links.new(rampa.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 0.12


def placa():
    m, nt, b = pbr('pcb', cor=(0.02, 0.016, 0.013), rug=0.4, verniz=0.7, verniz_rug=0.18)
    cor = nt.nodes.new('ShaderNodeTexImage')
    cor.image = bpy.data.images.load(os.path.join(SAIDA, 'circuito-cor.png'))
    cor.extension = 'EXTEND'
    met = nt.nodes.new('ShaderNodeTexImage')
    met.image = bpy.data.images.load(os.path.join(SAIDA, 'circuito-metal.png'))
    met.image.colorspace_settings.name = 'Non-Color'
    met.extension = 'EXTEND'
    nt.links.new(cor.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(met.outputs['Color'], b.inputs['Metallic'])
    rug = nt.nodes.new('ShaderNodeMapRange')
    rug.inputs['To Min'].default_value, rug.inputs['To Max'].default_value = 0.42, 0.24
    nt.links.new(met.outputs['Color'], rug.inputs['Value'])
    nt.links.new(rug.outputs['Result'], b.inputs['Roughness'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = 0.6, 0.0006
    nt.links.new(met.outputs['Color'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])


def montar(cena):
    """raiz única do aparelho principal; o módulo prisma vai com a carcaça e os outros ficam para a vitrine"""
    raiz = bpy.data.objects.new('celular', None)
    cena.collection.objects.link(raiz)
    for o in celular.camadas.values():
        o.parent = raiz
    carcaca = celular.camadas['carcaca']
    for forma in ('prisma', 'coluna', 'placa', 'disco'):
        no = bpy.data.objects[f'modulo_{forma}']
        # a geometria do módulo é relativa à camada da carcaça (o site faz o mesmo transplante)
        no.parent = carcaca
        for filho in no.children:
            filho.hide_render = forma != 'prisma'
    for o in bpy.data.objects:
        if o.name.startswith('_'):
            o.hide_render = True
    return raiz


def clonar(cena, nome, forma, cor_moldura, cor_traseira):
    """aparelho da vitrine: mesmas malhas (dados ligados), materiais por objeto e o módulo da família"""
    moldura = bpy.data.materials['bronze'].copy()
    moldura.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*cor_moldura, 1)
    traseira = bpy.data.materials['vidroTraseiro'].copy()
    traseira.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*cor_traseira, 1)
    raiz = bpy.data.objects.new(nome, None)
    cena.collection.objects.link(raiz)
    for camada in ('vidro', 'moldura', 'carcaca'):
        orig = celular.camadas[camada]
        g = bpy.data.objects.new(f'{nome}_{camada}', None)
        cena.collection.objects.link(g)
        g.parent, g.location = raiz, orig.location
        fontes = list(orig.children)
        if camada == 'carcaca':
            fontes = [o for o in fontes if not o.name.startswith('modulo_')] + list(bpy.data.objects[f'modulo_{forma}'].children)
        for o in fontes:
            if o.type != 'MESH' or o.name.startswith('_'):
                continue
            c = bpy.data.objects.new(f'{nome}_{o.name}', o.data)
            cena.collection.objects.link(c)
            c.parent = g
            c.location = o.location
            for slot in c.material_slots:
                troca = {'bronze': moldura, 'vidroTraseiro': traseira}.get(slot.material.name if slot.material else '')
                if troca:
                    slot.link = 'OBJECT'
                    slot.material = troca
    return raiz


def proxy(cena, raiz):
    """casca fechada do aparelho para a simulação: o líquido só precisa saber onde ele está"""
    o = base.objeto('proxy_celular', base.prisma(celular.L, celular.A, celular.P, celular.R, seg=6), 'preto', cena.collection, raiz)
    o.hide_render = True
    o.display_type = 'WIRE'
    return o


def ferro(cena):
    """ferro de solda: cabo cobre com anéis de pega, haste de aço, ponta cônica e a solda incandescente"""
    base.material('cabo', (0.85, 0.5, 0.32), metal=1.0, rug=0.24)
    base.material('pega', (0.03, 0.026, 0.024), rug=0.6)
    base.material('aco', (0.72, 0.72, 0.72), metal=1.0, rug=0.18)
    base.material('brasa', (0.2, 0.08, 0.03), rug=0.3, emissao=((1.0, 0.42, 0.1), 0.0))
    raiz = bpy.data.objects.new('ferro', None)
    cena.collection.objects.link(raiz)
    col = cena.collection
    base.objeto('ferro_cabo', base.cilindro(0.085, 1.7, seg=48, z=1.25, bisel=0.02, segb=3), 'cabo', col, raiz)
    base.objeto('ferro_pega', base.unir(*[base.toro(0.087, 0.012, seg=48, segt=10, z=0.62 + k * 0.07) for k in range(7)]), 'pega', col, raiz)
    base.objeto('ferro_haste', base.cilindro(0.028, 0.62, seg=40, z=0.12, raio2=0.034), 'aco', col, raiz)
    base.objeto('ferro_ponta', base.cilindro(0.0035, 0.2, seg=40, z=-0.29, raio2=0.028), 'aco', col, raiz)
    brasa = base.objeto('ferro_brasa', base.cilindro(0.006, 0.02, seg=24, z=-0.395, raio2=0.0035), 'brasa', col, raiz)
    gota = bmesh.new()
    bmesh.ops.create_uvsphere(gota, u_segments=32, v_segments=16, radius=0.016, matrix=Matrix.Translation((0, 0, -0.405)) @ Matrix.Diagonal((1, 1, 0.55, 1)))
    solda = base.objeto('ferro_solda', gota, 'brasa', col, raiz)
    return raiz, brasa, solda
