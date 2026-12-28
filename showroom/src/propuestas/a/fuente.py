"""Genera jenny-cejas.woff2 y nombre.ts. No hace falta para el sitio: solo si se quiere retocar la ceja.

    npm pack @fontsource-variable/noto-serif-display   (en una carpeta temporal)
    python3 fuente.py <ruta a noto-serif-display-latin-standard-normal.woff2> <carpeta de salida>

Es Noto Serif Display (licencia OFL 1.1) a ancho 62,5 y pesos 300 a 500, con las letras del castellano. La «j» queda como
estaba; ss01 y ss02 la cambian por una con ceja en lugar del punto, y el eje CEJA (0 a 100) la levanta.
"""
import array, os, sys, tempfile
from fontTools import subset
from fontTools.cu2qu import curves_to_quadratic
from fontTools.designspaceLib import AxisDescriptor, DesignSpaceDocument, SourceDescriptor
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import ttProgram
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates
from fontTools.varLib import build, instancer

origen, salida = sys.argv[1], sys.argv[2]
temporal = tempfile.mkdtemp()
LINEA = 700   # altura de la línea de cejas sobre la línea de base (a.css la usa como 0,369 desde arriba)
PUNTA = 900   # dónde termina la cola, desde el origen de la jota: ahí sigue la línea que dibuja la página
ESPEJO = 262  # la ceja izquierda es la misma, espejada sobre el asta
LETRAS = ''.join(map(chr, range(0x20, 0x7F))) + 'áéíóúüñÁÉÍÓÚÜÑ¿¡«»“”‘’–—…·°ºª'

def ceja(espejada=False, alza=0.0, punta=PUNTA):
    """Nace en el asta con la cabeza gruesa, sube, quiebra pasada la mitad y la cola se afina hasta ser la línea.
    Al levantarse se mueve el arco: la cola queda prendida a la línea."""
    k = (punta - 410) / (PUNTA - 410)
    def p(x, y, cola=False):
        sube = 50 + 28 * max(0, x - 84) / 216 if x <= 300 else 78 * max(0.0, 1 - (x - 300) / 430) ** 1.5
        x = 410 + (x - 410) * k if cola else x
        return (ESPEJO - x if espejada else x, y + alza * sube)
    corto = 0.55 + 0.45 * k
    return p(84, 622), [
        ('c', [p(68, 668), p(80, 738), p(112, 774)]),
        ('c', [p(214, 794), p(312, 842), p(408, 844)]),
        ('c', [p(408 + 120 * corto, 844), p(624, 736, True), p(PUNTA, LINEA + 3, True)]),
        ('l', [p(PUNTA, LINEA - 3, True)]),
        ('c', [p(650, 706, True), p(410 + 130 * corto, 772), p(410, 768)]),
        ('c', [p(318, 762), p(204, 698), p(84, 622)]),
    ]

def en_cuadraticas(maestros):
    """Convierte todas las versiones a la vez, para que los puntos coincidan y la fuente pueda interpolar."""
    puntos = [[(m[0], 1)] for m in maestros]
    for i, (tipo, _) in enumerate(maestros[0][1]):
        if tipo == 'l':
            for k, m in enumerate(maestros): puntos[k].append((m[1][i][1][0], 1))
            continue
        curvas = [[m[1][i - 1][1][-1] if i else m[0], *m[1][i][1]] for m in maestros]
        for k, q in enumerate(curves_to_quadratic(curvas, [0.6] * len(curvas))):
            puntos[k] += [(c, 0) for c in q[1:-1]] + [(q[-1], 1)]
    return [p[:-1] if p[0][0] == p[-1][0] else p for p in puntos]

def con_ceja(fuente, nombre, puntos):
    glifos, jota = fuente['glyf'], fuente['glyf']['j']
    fin = jota.endPtsOfContours[0] + 1
    cuerpo = list(zip(jota.coordinates[:fin], (f & 1 for f in jota.flags[:fin])))
    todos = cuerpo + puntos
    g = Glyph(); g.numberOfContours = 2
    g.coordinates = GlyphCoordinates([(round(x), round(y)) for (x, y), _ in todos])
    g.flags = array.array('B', [f for _, f in todos]); g.endPtsOfContours = [fin - 1, len(todos) - 1]
    g.program = ttProgram.Program(); g.program.fromBytecode([])
    g.recalcBounds(glifos); fuente.setGlyphOrder([*fuente.getGlyphOrder(), nombre]); glifos[nombre] = g
    fuente['hmtx'][nombre] = (fuente['hmtx']['j'][0], g.xMin)

def maestro(peso):
    f = instancer.instantiateVariableFont(TTFont(origen), {'wdth': 62.5, 'wght': peso}, overlap=instancer.OverlapMode.KEEP_AND_DONT_SET_FLAGS)
    o = subset.Options(); o.layout_features = ['kern']; o.name_IDs = ['*']; o.notdef_outline = o.glyph_names = True; o.hinting = False; o.drop_tables += ['STAT', 'GDEF', 'meta']
    s = subset.Subsetter(o); s.populate(text=LETRAS); s.subset(f); f.flavor = None
    return f

LUGARES = [(300, 0), (400, 0), (500, 0), (400, 100)]  # peso y ceja
fuentes = [maestro(peso) for peso, _ in LUGARES]
for nombre, espejada in (('j.ceja', False), ('j.ceja.izq', True)):
    for f, puntos in zip(fuentes, en_cuadraticas([ceja(espejada, c / 100) for _, c in LUGARES])): con_ceja(f, nombre, puntos)
espacio = DesignSpaceDocument()
for tag, nombre, valores in (('wght', 'Weight', (300, 400, 500)), ('CEJA', 'Ceja', (0, 0, 100))):
    a = AxisDescriptor(); a.tag, a.name = tag, nombre; a.minimum, a.default, a.maximum = valores; espacio.addAxis(a)
for f, (peso, c) in zip(fuentes, LUGARES):
    addOpenTypeFeaturesFromString(f, 'languagesystem DFLT dflt; languagesystem latn dflt; feature ss01 { sub j by j.ceja; } ss01; feature ss02 { sub j by j.ceja.izq; } ss02;', tables=['GSUB'])
    s = SourceDescriptor(); s.path = os.path.join(temporal, f'{peso}-{c}.ttf'); s.location = {'Weight': peso, 'Ceja': c}; f.save(s.path); espacio.addSource(s)
espacio.write(os.path.join(temporal, 'jenny.designspace'))
fuente, _, _ = build(os.path.join(temporal, 'jenny.designspace'))
for i in (1, 3, 4, 6, 16, 17): fuente['name'].removeNames(nameID=i)
for i, t in ((1, 'Jenny Cejas'), (4, 'Jenny Cejas Regular'), (6, 'JennyCejas-Regular'), (10, 'Noto Serif Display (OFL 1.1) a ancho 62,5. ss01 y ss02 cambian la jota por una con ceja en lugar del punto; el eje CEJA la levanta.')):
    fuente['name'].setName(t, i, 3, 1, 0x409)
fuente.flavor = 'woff2'; destino = os.path.join(salida, 'jenny-cejas.woff2'); fuente.save(destino)

# ── El nombre como trazado: la portada no puede esperar a que cargue una tipografía ──
# Dónde empieza cada letra, con su kerning, medido en el navegador; el último número es el ancho de la palabra.
XS = {340: {'jenny': [0, 244, 661, 1165, 1649, 2089], 'rojas': [0, 365, 814, 1058, 1497, 1845]}, 470: {'jenny': [0, 262, 700, 1221, 1722, 2176], 'rojas': [0, 392, 863, 1125, 1586, 1952]}}
n = lambda v: str(round(v))
def contornos(gs, glifo, dx):
    pluma = DecomposingRecordingPen(gs); gs[glifo].draw(pluma); trazos, actual = [], ''
    for op, a in pluma.value:
        P = [(x + dx, -y) for x, y in a]
        if op in ('moveTo', 'lineTo'): actual += ('M' if op == 'moveTo' else 'L') + f'{n(P[0][0])} {n(P[0][1])}'
        elif op == 'qCurveTo':
            for i in range(len(P) - 1):
                c, e = P[i], P[i + 1] if i == len(P) - 2 else ((P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2)
                actual += f'Q{n(c[0])} {n(c[1])} {n(e[0])} {n(e[1])}'
        elif op == 'closePath': trazos.append(actual + 'Z'); actual = ''
    return trazos
def trazo_ceja(x0, espejada, punta):
    inicio, tramos = ceja(espejada, 0, punta); P = lambda q: f'{n(x0 + q[0])} {n(-q[1])}'
    return 'M' + P(inicio) + ''.join(('L' if t == 'l' else 'C') + ' '.join(map(P, ps)) for t, ps in tramos) + 'Z'
lineas = ['// Generado por fuente.py: el nombre como trazado, con las cejas aparte para poder levantarlas.', '// Unidades: 1000 por cuerpo, línea de base en 0. La línea de cejas pasa 700 por encima.', f'export const LINEA = {LINEA};']
for peso, nombre, punta in ((340, 'GRANDE', 720), (470, 'CHICO', 700)):
    f = instancer.instantiateVariableFont(TTFont(destino), {'wght': peso, 'CEJA': 0}); gs, cm, datos = f.getGlyphSet(), f.getBestCmap(), []
    for palabra, espejada in (('jenny', True), ('rojas', False)):
        letras, xs = [contornos(gs, cm[ord(ch)], x) for ch, x in zip(palabra, XS[peso][palabra])], XS[peso][palabra]
        j = palabra.index('j'); P = palabra.capitalize()
        datos += [f"{palabra}: '{''.join(''.join(t[:1] if i == j else t) for i, t in enumerate(letras))}'", f"ceja{P}: '{trazo_ceja(xs[j], espejada, punta)}'", f'punta{P}: {xs[j] + (ESPEJO - punta if espejada else punta)}', f'ancho{P}: {xs[-1]}']
    lineas.append(f'export const {nombre} = {{\n  ' + ',\n  '.join(datos) + ',\n};')
open(os.path.join(salida, 'nombre.ts'), 'w').write('\n'.join(lineas) + '\n')
