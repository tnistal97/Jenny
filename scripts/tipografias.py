"""Achica Special Gothic a lo que usa el sitio: castellano y pesos de 400 a 700. Se corre a mano, solo si cambia la tipografía.
Six Caps se copia tal cual: su licencia reserva el nombre y no deja usarlo en una versión modificada.

Los navegadores guardan estos archivos un año: si cambian, hay que subir VERSION y el nombre en sitio.pcss, layout.tsx y
sin-javascript.ts. Si no, quien ya entró sigue con la letra anterior y las filas, que se calculan con ella, quedan corridas.

    pip install fonttools brotli
    npm pack @fontsource/six-caps @fontsource-variable/special-gothic     (y descomprimir cada uno)
    python3 scripts/tipografias.py <six-caps-latin-400-normal.woff2> <special-gothic-latin-wght-normal.woff2>
"""
import pathlib, shutil, sys
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

SIX_CAPS, SPECIAL_GOTHIC = map(pathlib.Path, sys.argv[1:3])
DESTINO = pathlib.Path(__file__).parent.parent / 'public/tipografias'
VERSION = 1
shutil.copyfile(SIX_CAPS, DESTINO / f'six-caps-{VERSION}.woff2')

f = TTFont(SPECIAL_GOTHIC)
o = Options()
o.layout_features = ['kern', 'liga', 'mark', 'mkmk', 'ccmp', 'locl', 'calt']
s = Subsetter(o)
s.populate(unicodes=[*range(0x20, 0x7F), *range(0xA0, 0x100), 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x2060, 0x20AC, 0x2212])
s.subset(f)
f.flavor = 'woff2'
f.save(DESTINO / f'special-gothic-{VERSION}.woff2')
for n in ('six-caps', 'special-gothic'):
    print(n, (DESTINO / f'{n}-{VERSION}.woff2').stat().st_size)
