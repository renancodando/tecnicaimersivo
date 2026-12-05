# RNCWEB · exterior exclusivo do protagonista. Eixo Z positivo aponta para o visor.
import math
from pathlib import Path
import sys

import bpy
import bmesh
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).parent))
from base import (cena_limpa, material, colecao, vazio, objeto, contorno, prisma,
                  caixa, cilindro, coroa, toro, unir, subtrair)

saida = Path(sys.argv[sys.argv.index('--') + 1])
saida.mkdir(parents=True, exist_ok=True)
cena_limpa()
ext = colecao('Protagonista RNCWEB')
L, A, R = 1.44, 3.0, .205
for nome, rgb, metal, rug in [
    ('aroAcetinado', (.43,.30,.22), .98,.28), ('fioPolido', (.67,.50,.36), 1,.13),
    ('fundoCeramico',(.055,.051,.046),.2,.32), ('preto',(.008,.007,.006),.1,.43),
    ('tela',(.004,.004,.005),.05,.13), ('lenteAR',(.016,.026,.040),.43,.105),
    ('iris',(.005,.005,.006),.28,.37), ('sensor',(.035,.054,.058),.65,.16),
    ('difusor',(.85,.78,.59),.06,.26), ('decapado',(.38,.36,.32),.93,.32)]:
    material(nome,rgb,metal,rug,verniz=.4 if nome in ['lenteAR','fundoCeramico'] else 0)
material('safira',(.78,.85,.94),rug=.035,transm=.96,ior=1.76)
material('vidro',(1,1,1),rug=.035,transm=1,ior=1.51)

def camada(nome,z):
    return vazio(nome,ext,(0,0,z))

def add(nome,bm,mat,pai):
    return objeto(nome,bm,mat,ext,pai)

def perfil(secoes,tampas=False):
    """Seções usinadas: cada raio define a normal local e o reflexo do chanfro."""
    bm=bmesh.new()
    aros=[]
    for largura,altura,raio,z in secoes:
        aros.append([bm.verts.new((x,y,z)) for x,y in contorno(largura,altura,raio,20)])
    pares=list(zip(aros,aros[1:]))
    if tampas:
        bm.faces.new(aros[0][::-1])
        bm.faces.new(aros[-1])
    else:
        pares.append((aros[-1],aros[0]))
    for primeiro,segundo in pares:
        for i in range(len(primeiro)):
            j=(i+1)%len(primeiro)
            bm.faces.new((primeiro[i],primeiro[j],segundo[j],segundo[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return bm

def faixa(z1,z2,recuo=0):
    return perfil([(L-recuo,A-recuo,R,z1),(L-recuo,A-recuo,R,z2),
                   (L-.042,A-.042,R-.021,z2),(L-.042,A-.042,R-.021,z1)])

def lente(nome,x,y,z,raio,pai,lado):
    # Barril aberto, diafragma recuado e superfície de vidro com curvatura óptica.
    esp=.009
    add(nome+' · colar',coroa(raio*.78,raio,.037,64,x,y,z), 'aroAcetinado',pai)
    add(nome+' · lapidação',toro(raio*.93,.0038,64,8,x,y,z+lado*.019),'fioPolido',pai)
    add(nome+' · baffles',unir(*[coroa(raio*(.43+i*.09),raio*(.53+i*.09),.004,48,x,y,z+lado*(.003+i*.003)) for i in range(4)]),'iris',pai)
    add(nome+' · pupila',cilindro(raio*.44,.009,48,x,y,z), 'sensor',pai)
    bm=bmesh.new()
    bmesh.ops.create_uvsphere(bm,u_segments=48,v_segments=16,radius=1,
        matrix=Matrix.Translation((x,y,z+lado*.012)) @ Matrix.Diagonal((raio*.75,raio*.75,esp,1)))
    add(nome+' · óptica',bm,'safira',pai)

frame=camada('moldura',0)
metal=add('Longarina fresada',perfil([(L-.031,A-.031,R-.015,-.074),(L-.010,A-.010,R-.005,-.068),
    (L,A,R,-.058),(L,A,R,.052),(L-.006,A-.006,R-.003,.061),(L-.022,A-.022,R-.011,.069),
    (L-.068,A-.068,R-.034,.069),(L-.068,A-.068,R-.034,-.074)]),'aroAcetinado',frame)
cortes=[]
def furo(bm):
    c=add('_fresa',bm,'preto',frame)
    cortes.append(c)
    return c
porta=furo(prisma(.18,.064,.20,.031,seg=12))
porta.rotation_euler.x=math.pi/2
porta.location.y=-A/2
for s in (-1,1):
    for i in range(5):
        furo(cilindro(.014,.16,18,s*(.235+.047*i),-A/2,0,eixo='Y'))
furo(cilindro(.008,.16,18,-.2,A/2,.004,eixo='Y'))
bpy.context.view_layer.update()
subtrair(metal,cortes)
add('Lábio de luz inferior',faixa(-.068,-.063,.009),'fioPolido',frame)
add('Chanfro do assento do vidro',faixa(.057,.061,.004),'fioPolido',frame)
add('Câmara escura da porta',caixa(.19,.02,.067,.005,y=-1.454),'preto',frame)
add('Lingueta USB-C',caixa(.115,.045,.012,.004,y=-1.465),'preto',frame)
add('Contatos do receptáculo',unir(*[caixa(.004,.025,.002,x=(i-5.5)*.008,y=-1.47,z=.007) for i in range(12)]),'decapado',frame)
add('Tela acústica recuada',unir(*[caixa(.25,.012,.045,.004,x=s*.33,y=-1.462) for s in (-1,1)]),'iris',frame)
for s,y,h in [(1,.46,.32),(-1,.69,.19),(-1,.42,.19)]:
    add('Junta da tecla',caixa(.022,h+.027,.061,.010,x=s*.719,y=y),'preto',frame)
    add('Tecla acetinada',caixa(.030,h,.052,.013,x=s*.728,y=y,segb=4),'aroAcetinado',frame)
add('Bandeja SIM',caixa(.009,.395,.082,.004,x=.720,y=-.61),'preto',frame)
add('Tampa SIM',caixa(.009,.382,.071,.004,x=.722,y=-.61),'aroAcetinado',frame)
add('Orifício de ejeção',cilindro(.008,.004,18,.728,-.746,0,eixo='X'),'iris',frame)
add('Isoladores da antena',unir(*[caixa(.022,.014,.112,.002,x=s*.710,y=y) for s in (-1,1) for y in (-1.11,1.09)]),'preto',frame)
vidro=camada('vidro',.071)
add('Junta elastomérica',prisma(1.427,2.985,.009,.199,.002,z=-.005),'preto',vidro)
add('Bisel contínuo do vidro',perfil([(1.428,2.987,.200,-.002),(1.425,2.983,.199,.004),
    (1.418,2.976,.197,.008),(1.404,2.962,.190,.010),(1.380,2.938,.180,.010),
    (1.380,2.938,.180,-.002)]),'vidro',vidro)
add('Painel OLED laminado',prisma(1.388,2.946,.002,.184,.0005,seg=20,z=.0055),'tela',vidro)
add('Máscara perfurada frontal',cilindro(.035,.0015,48,0,1.385,.0075),'iris',vidro)
add('Anel frontal',coroa(.019,.024,.001,40,0,1.385,.0085),'decapado',vidro)
add('Objetiva frontal',cilindro(.018,.002,40,0,1.385,.009),'lenteAR',vidro)
add('Fenda acústica do auricular',prisma(.204,.011,.002,.005,seg=5,y=1.478,z=.006),'iris',vidro)
traseira=camada('carcaca',-.066)
add('Tampa cerâmica acetinada',perfil([(1.405,2.963,.19,-.014),(1.423,2.981,.197,-.011),
    (1.429,2.987,.2,-.006),(1.428,2.986,.2,.004)],True),'fundoCeramico',traseira)
cx,cy=.3168,1.02
add('Base de câmera esculpida',prisma(.633,.649,.041,.130,bisel=.016,seg=18,segb=5,x=cx,y=cy,z=-.028),'fundoCeramico',traseira)
for i,(dx,dy,raio) in enumerate([(.135,.135,.118),(.135,-.135,.115),(-.135,0,.110)]):
    lente('Objetiva '+str(i+1),cx+dx,cy+dy,-.066,raio,traseira,-1)
add('Flash duplo',cilindro(.037,.004,40,cx-.14,cy+.17,-.051),'difusor',traseira)
add('Fresnel do flash',unir(*[toro(.009+i*.008,.0008,32,5,cx-.14,cy+.17,-.0535) for i in range(4)]),'decapado',traseira)
add('Sensor auxiliar',cilindro(.032,.004,32,cx-.14,cy-.19,-.051),'lenteAR',traseira)
bpy.context.scene['autor']='RNCWEB'
bpy.ops.wm.save_as_mainfile(filepath=str(saida/'protagonista.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(saida/'protagonista.glb'),export_format='GLB',export_yup=False,export_extras=True,export_copyright='RNCWEB')
