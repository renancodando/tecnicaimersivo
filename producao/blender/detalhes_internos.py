# RNCWEB · acabamento de montagem do protagonista, gravado em geometria no Blender.
import math

import bpy
import bmesh
from base import caixa, prisma, coroa, cilindro, fita, objeto, unir


def gravar(col, grupo, nome, texto, x, y, z, tamanho, tinta):
    fonte = bpy.data.curves.new(nome, 'FONT')
    fonte.body = texto
    fonte.size = tamanho
    fonte.resolution_u = 3
    fonte.space_character = 1.04
    fonte.space_line = 1.11
    temporario = bpy.data.objects.new(nome, fonte)
    col.objects.link(temporario)
    malha = bpy.data.meshes.new_from_object(temporario.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(temporario, do_unlink=True)
    bpy.data.curves.remove(fonte)
    malha.materials.append(bpy.data.materials[tinta])
    letra = objeto(nome, None, None, col, grupo, malha=malha)
    letra.location = (x, y, z)


def pacote(col, grupo, y):
    # A bolsa termina em uma solda térmica corrugada e tem uma placa de proteção sob o isolante.
    largura, altura = 1.07, 1.325
    objeto('Flange selada', prisma(largura+.035, altura+.033, .004, .033, .001, y=y, z=-.019), 'grafite', col, grupo)
    nervuras = []
    for lado in [-1, 1]:
        for k in range(53):
            nervuras.append(caixa(.012, .009, .0019, x=lado*(largura/2+.009),
                                   y=y-.59+.0225*k, z=-.0163))
    objeto('Mordentes da solda térmica', unir(*nervuras), 'bateria', col, grupo)
    objeto('Isolante do circuito de proteção', prisma(.83,.10,.014,.016,.003,y=y+.585,z=.026), 'grafite', col, grupo)
    gravar(col,grupo,'Identificação da célula','RNCWEB',-.405,y+.31,.0264,.081,'adesivo')
    gravar(col,grupo,'Marcação elétrica','Li-ion Polymer Cell\nModel RW-01 / 1ICP6\n3.87 V    4 560 mAh    17.65 Wh',-.405,y+.145,.0264,.038,'adesivo')
    gravar(col,grupo,'Marcação de manuseio','RECHARGEABLE CELL\nDo not puncture or bend.\nDisconnect before service.',-.405,y-.19,.0264,.027,'adesivo')
    barras = [caixa(.005*(1+(i*11%3)),.11,.0008,x=-.395+i*.020,y=y-.475,z=.026) for i in range(32)]
    objeto('Identificação óptica da bolsa',unir(*barras),'adesivo',col,grupo)


def parafusos(col, grupo, nome, posicoes, z):
    """Cabeça escareada com encaixe lobular rebaixado e fundo contínuo."""
    partes=[]
    for x,y in posicoes:
        bm=bmesh.new()
        aneis=[]
        for r,alt,lobulado in [(.017,z,False),(.020,z+.003,False),(.018,z+.009,False),
                               (.008,z+.009,True),(.007,z+.004,True)]:
            loop=[]
            for i in range(36):
                t=2*math.pi*i/36
                raio=r*(1+.22*math.cos(6*t)) if lobulado else r
                loop.append(bm.verts.new((x+raio*math.cos(t),y+raio*math.sin(t),alt)))
            aneis.append(loop)
        for a,b in zip(aneis,aneis[1:]):
            for i in range(36):
                j=(i+1)%36
                bm.faces.new((a[i],a[j],b[j],b[i]))
        bm.faces.new(aneis[-1])
        bm.faces.new(aneis[0][::-1])
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
        partes.append(bm)
    objeto(nome,unir(*partes),'parafuso',col,grupo)


def placa_logica(col, grupo, soc, topo):
    x,y=soc
    gravar(col,grupo,'Gravação a laser do SiP','RNC\nRW A1\n2618 B03',x-.102,y+.057,topo+.0315,.035,'grafite')
    pontos=[(-.47,.78),(-.47,.82),(-.47,.86),(.46,.42),(.49,.42),(.52,.42)]
    objeto('Pads de inspeção',unir(*[coroa(.004,.010,.0014,20,x,y,topo+.001) for x,y in pontos]),'ouro',col,grupo)
    for k,(x,y) in enumerate([(-.40,.35),(.43,1.23)]):
        objeto('Soquete coaxial '+str(k),coroa(.017,.029,.014,32,x,y,topo+.007),'ouro',col,grupo)
        objeto('Dielétrico do soquete '+str(k),cilindro(.016,.006,24,x,y,topo+.007),'adesivo',col,grupo)
    gravar(col,grupo,'Marcação da blindagem','RF • 01',-.547,.85,topo+.032,.030,'grafite')


def modulos_opticos(col,grupo,cx,cy):
    contatos=[]
    for dx,dy,s in ((.135,.135,1),(.135,-.135,.92),(-.135,0,.85)):
        x,y=cx+dx,cy+dy
        for k in range(3):
            contatos.append(coroa((.044+k*.007)*s,(.048+k*.007)*s,.002,36,x,y,.052+k*.001))
        contatos.append(fita([(x-.08,y-.04,.014),(x-.13,y-.05,.017),(x-.16,y-.105,.004)],.034,.0025))
    objeto('Retentores e terminais dos módulos',unir(*contatos),'grafite',col,grupo)
