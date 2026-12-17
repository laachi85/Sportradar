import sys,json,os; sys.path.insert(0,'/tmp/logo/scripts')
from fit3 import *
import fit2
P=json.load(open('/tmp/logo/params4.json'))
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
BG='#000413'
CX,CY=654.5,557.5
GRAD=('<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="316" y1="289" x2="1006" y2="906">'
 '<stop offset="0" stop-color="#00E0FE"/><stop offset=".2" stop-color="#02EEE8"/><stop offset=".4" stop-color="#33F6B2"/>'
 '<stop offset=".6" stop-color="#63F97C"/><stop offset=".8" stop-color="#90FA48"/><stop offset="1" stop-color="#B8FB17"/></linearGradient>')
def mark(paint):
    return f'<g fill="none" stroke="{paint}">{body(P,paint)}</g><path fill="{paint}" d="{patches(P)}"/>'
def svg(side, bg=None, rx=0, paint='url(#g)', title=None, size=None):
    x=CX-side/2; y=CY-side/2
    vb=f'{f(x)} {f(y)} {f(side)} {f(side)}'
    s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}"'+(f' width="{size}" height="{size}"' if size else '')+'>'
    if title: s+=f'<title>{title}</title>'
    if paint.startswith('url'): s+=f'<defs>{GRAD}</defs>'
    if bg: s+=f'<rect x="{f(x)}" y="{f(y)}" width="{f(side)}" height="{f(side)}"'+(f' rx="{f(rx)}"' if rx else '')+f' fill="{bg}"/>'
    return s+mark(paint)+'</svg>'
H_LOGO=825
def save(name,s): open(os.path.join(OUT,name),'w').write(s)
def png(name,s,px): cairosvg.svg2png(bytestring=s.encode(),write_to=os.path.join(OUT,name),output_width=px,output_height=px)
# 1) mester: átlátszó, szoros keret (logó 92%)
save('logo.svg', svg(H_LOGO/0.92, title='SportiCal'))
# 2) favicon / böngészőfül: lekerekített sötét csempe, logó 70%
fav=svg(H_LOGO/0.70, bg=BG, rx=H_LOGO/0.70*0.22, title='SportiCal'); save('icon.svg',fav)
png('favicon-32.png', fav, 32)
# 3) app-ikon (any): teljes kitöltésű négyzet, logó 64% (az OS kerekít)
app=svg(H_LOGO/0.64, bg=BG)
for px in (192,512): png(f'icon-{px}.png', app, px)
png('apple-touch-icon.png', app, 180)
# 4) maskable: logó 50% (a 80%-os biztonsági körön belül)
png('icon-maskable-512.png', svg(H_LOGO/0.50, bg=BG), 512)
# 5) értesítési jelvény (Android): egyszínű fehér, átlátszó
png('badge-96.png', svg(H_LOGO/0.84, paint='#fff'), 96)
print(os.listdir(OUT))
