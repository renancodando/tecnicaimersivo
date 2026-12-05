# RNCWEB · utilitários bpy/bmesh compartilhados pela produção 3D (Blender 4.2 LTS)
import math
import bpy
import bmesh
from mathutils import Vector, Matrix

MATERIAIS = {}
# o filme no Cycles pede curvas mais finas que o GLB do navegador: multiplica segmentos e biséis
DETALHE = 1
# pontos de extensão do modelo (o filme troca a lente simples por uma com elementos internos)
GANCHOS = {}


def _seg(n):
    return max(n, round(n * DETALHE))


def cena_limpa():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    cena = bpy.context.scene
    cena.unit_settings.system = 'NONE'
    cena['autor'] = 'RNCWEB'
    return cena


def material(nome, cor, metal=0.0, rug=0.5, verniz=0.0, verniz_rug=0.05, emissao=None, transm=0.0, ior=1.5, anis=0.0):
    """Principled BSDF para o Cycles; no navegador o nome do material decide o equivalente PBR."""
    if nome in MATERIAIS:
        return MATERIAIS[nome]
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*cor, 1.0)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rug
    b.inputs['Coat Weight'].default_value = verniz
    b.inputs['Coat Roughness'].default_value = verniz_rug
    b.inputs['Transmission Weight'].default_value = transm
    b.inputs['IOR'].default_value = ior
    b.inputs['Anisotropic'].default_value = anis
    if emissao:
        b.inputs['Emission Color'].default_value = (*emissao[0], 1.0)
        b.inputs['Emission Strength'].default_value = emissao[1]
    m['rncweb'] = 'RNCWEB'
    MATERIAIS[nome] = m
    return m


def colecao(nome, pai=None):
    c = bpy.data.collections.new(nome)
    (pai or bpy.context.scene.collection).children.link(c)
    return c


def vazio(nome, col, pos=(0, 0, 0), pai=None):
    o = bpy.data.objects.new(nome, None)
    o.location = pos
    col.objects.link(o)
    if pai:
        o.parent = pai
    return o


def suavizar_por_angulo(bm, angulo=32):
    lim = math.radians(angulo)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > lim:
            e.smooth = False


def objeto(nome, bm, mat, col, pai=None, angulo=32, malha=None):
    """bmesh → objeto; reutiliza a malha quando `malha` vem pronta (instâncias)."""
    if malha is None:
        suavizar_por_angulo(bm, angulo)
        malha = bpy.data.meshes.new(nome)
        bm.to_mesh(malha)
        bm.free()
        malha.materials.append(MATERIAIS[mat] if isinstance(mat, str) else mat)
    o = bpy.data.objects.new(nome, malha)
    col.objects.link(o)
    if pai:
        o.parent = pai
    return o


def contorno(l, a, r, seg=10):
    seg = _seg(seg)
    r = max(1e-4, min(r, l / 2 - 1e-4, a / 2 - 1e-4))
    pts = []
    for cx, cy, a0 in ((l / 2 - r, a / 2 - r, 0), (-l / 2 + r, a / 2 - r, 90), (-l / 2 + r, -a / 2 + r, 180), (l / 2 - r, -a / 2 + r, 270)):
        for i in range(seg + 1):
            t = math.radians(a0 + 90 * i / seg)
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return pts


def _laco(bm, pts, z, x0=0.0, y0=0.0):
    return [bm.verts.new((x0 + x, y0 + y, z)) for x, y in pts]


def _arestas(bm, laco):
    n = len(laco)
    return [bm.edges.get((laco[i], laco[(i + 1) % n])) for i in range(n)]


def prisma(l, a, prof, r, bisel=0.0, seg=10, segb=2, x=0.0, y=0.0, z=0.0, so_topo=False):
    """retângulo arredondado extrudado em z, com bisel nas arestas das tampas"""
    segb = _seg(segb)
    bm = bmesh.new()
    pts = contorno(l, a, r, seg)
    vb = _laco(bm, pts, z - prof / 2, x, y)
    vt = _laco(bm, pts, z + prof / 2, x, y)
    bm.faces.new(vt)
    bm.faces.new(vb[::-1])
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((vb[i], vb[j], vt[j], vt[i]))
    if bisel > 0:
        arestas = _arestas(bm, vt) + ([] if so_topo else _arestas(bm, vb))
        bmesh.ops.bevel(bm, geom=arestas, offset=bisel, segments=segb, profile=0.5, affect='EDGES', clamp_overlap=True)
    return bm


def anel(l, a, r, parede, prof, bisel_ext=0.0, bisel_int=0.0, seg=12, segb=3, z=0.0):
    """moldura: anel de retângulos arredondados concêntricos"""
    segb = _seg(segb)
    bm = bmesh.new()
    po = contorno(l, a, r, seg)
    pi = contorno(l - 2 * parede, a - 2 * parede, max(r - parede, 0.01), seg)
    vbo, vto = _laco(bm, po, z - prof / 2), _laco(bm, po, z + prof / 2)
    vbi, vti = _laco(bm, pi, z - prof / 2), _laco(bm, pi, z + prof / 2)
    n = len(po)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((vto[i], vto[j], vti[j], vti[i]))
        bm.faces.new((vbo[j], vbo[i], vbi[i], vbi[j]))
        bm.faces.new((vbo[i], vbo[j], vto[j], vto[i]))
        bm.faces.new((vbi[j], vbi[i], vti[i], vti[j]))
    if bisel_ext > 0:
        bmesh.ops.bevel(bm, geom=_arestas(bm, vto) + _arestas(bm, vbo), offset=bisel_ext, segments=segb, profile=0.5, affect='EDGES', clamp_overlap=True)
    if bisel_int > 0:
        bmesh.ops.bevel(bm, geom=_arestas(bm, vti) + _arestas(bm, vbi), offset=bisel_int, segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
    return bm


def caixa(lx, ly, lz, raio=0.0, x=0.0, y=0.0, z=0.0, segb=2):
    segb = _seg(segb)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((lx, ly, lz, 1)))
    if raio > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(raio, lx / 2.05, ly / 2.05, lz / 2.05), segments=segb, profile=0.5, affect='EDGES', clamp_overlap=True)
    return bm


def cilindro(raio, prof, seg=32, x=0.0, y=0.0, z=0.0, bisel=0.0, segb=2, eixo='Z', raio2=None):
    seg = _seg(seg)
    segb = _seg(segb)
    bm = bmesh.new()
    giro = {'Z': Matrix.Identity(4), 'X': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'Y': Matrix.Rotation(math.pi / 2, 4, 'X')}[eixo]
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=raio, radius2=raio if raio2 is None else raio2, depth=prof,
                          matrix=Matrix.Translation((x, y, z)) @ giro)
    if bisel > 0:
        tampas = [e for e in bm.edges if all(len(v.link_edges) == 3 for v in e.verts) and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6] if eixo == 'Z' else []
        if tampas:
            bmesh.ops.bevel(bm, geom=tampas, offset=bisel, segments=segb, profile=0.5, affect='EDGES', clamp_overlap=True)
    return bm


def toro(raio, espessura, seg=48, segt=8, x=0.0, y=0.0, z=0.0):
    seg, segt = _seg(seg), _seg(segt)
    bm = bmesh.new()
    aneis = []
    for i in range(seg):
        u = 2 * math.pi * i / seg
        aneis.append([bm.verts.new((x + (raio + espessura * math.cos(2 * math.pi * k / segt)) * math.cos(u),
                                    y + (raio + espessura * math.cos(2 * math.pi * k / segt)) * math.sin(u),
                                    z + espessura * math.sin(2 * math.pi * k / segt))) for k in range(segt)])
    for i in range(seg):
        a, b = aneis[i], aneis[(i + 1) % seg]
        for k in range(segt):
            q = (k + 1) % segt
            bm.faces.new((a[k], b[k], b[q], a[q]))
    return bm


def coroa(r_int, r_ext, prof, seg=48, x=0.0, y=0.0, z=0.0, a0=0.0, a1=2 * math.pi):
    """anel plano (ou arco) com espessura"""
    seg = _seg(seg)
    bm = bmesh.new()
    fechado = abs(a1 - a0 - 2 * math.pi) < 1e-6
    n = seg if fechado else seg + 1
    lacos = []
    for rr, zz in ((r_ext, z + prof / 2), (r_int, z + prof / 2), (r_int, z - prof / 2), (r_ext, z - prof / 2)):
        lacos.append([bm.verts.new((x + rr * math.cos(a0 + (a1 - a0) * i / seg), y + rr * math.sin(a0 + (a1 - a0) * i / seg), zz)) for i in range(n)])
    m = n if fechado else n - 1
    for k in range(4):
        a, b = lacos[k], lacos[(k + 1) % 4]
        for i in range(m):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if not fechado:
        bm.faces.new([lacos[k][0] for k in range(4)])
        bm.faces.new([lacos[k][-1] for k in range(4)][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def catmull(pontos, passos=8):
    p = [Vector(v) for v in pontos]
    p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    saida = []
    for i in range(1, len(p) - 2):
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        for s in range(passos):
            t = s / passos
            saida.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    saida.append(p[-2])
    return saida


def fita(pontos, largura, espessura, normal=(0, 0, 1), passos=8):
    """cabo flexível: seção retangular varrida ao longo de uma Catmull-Rom"""
    bm = bmesh.new()
    curva = catmull(pontos, passos)
    nref = Vector(normal)
    secoes = []
    for i, c in enumerate(curva):
        t = (curva[min(i + 1, len(curva) - 1)] - curva[max(i - 1, 0)]).normalized()
        lado = t.cross(nref)
        if lado.length < 1e-5:
            lado = t.orthogonal()
        lado.normalize()
        cima = lado.cross(t).normalized()
        w, h = lado * (largura / 2), cima * (espessura / 2)
        secoes.append([bm.verts.new(c + w + h), bm.verts.new(c - w + h), bm.verts.new(c - w - h), bm.verts.new(c + w - h)])
    for a, b in zip(secoes, secoes[1:]):
        for k in range(4):
            q = (k + 1) % 4
            bm.faces.new((a[k], a[q], b[q], b[k]))
    bm.faces.new(secoes[0][::-1])
    bm.faces.new(secoes[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def poligono_extrudado(pts, prof, x=0.0, y=0.0, z=0.0):
    bm = bmesh.new()
    vb = [bm.verts.new((x + px, y + py, z)) for px, py in pts]
    vt = [bm.verts.new((x + px, y + py, z + prof)) for px, py in pts]
    bm.faces.new(vt)
    bm.faces.new(vb[::-1])
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((vb[i], vb[j], vt[j], vt[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def unir(*bms):
    """junta vários bmesh num só (mesmo material)"""
    alvo = bmesh.new()
    me = bpy.data.meshes.new('_tmp')
    for b in bms:
        b.to_mesh(me)
        alvo.from_mesh(me)
        b.free()
    bpy.data.meshes.remove(me)
    return alvo


def subtrair(obj, cortadores):
    """booleana exata; os cortadores somem depois"""
    for c in cortadores:
        mod = obj.modifiers.new('corte', 'BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.solver = 'EXACT'
        mod.object = c
        c.hide_render = True
        with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj]):
            bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(c, do_unlink=True)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    suavizar_por_angulo(bm)
    bm.to_mesh(obj.data)
    bm.free()


def uv_planar(obj, x0, y0, largura, altura):
    """projeção de cima; faces de baixo e laterais vão para fora da imagem para não sobrescrever o bake do topo"""
    me = obj.data
    uv = me.uv_layers.new(name='UVMap')
    for f in me.polygons:
        for li in f.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = ((co.x - x0) / largura, (co.y - y0) / altura) if f.normal.z > 0.5 else (-0.5, -0.5)
