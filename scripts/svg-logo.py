# 09:42–10:40 Laachi: tiszta logók, SVG előnyben. Eredeti SVG → kivágás viewBox-szal (a Playwright-renderelés alapján),
# sötét változat a sötét kitöltőszínek fehérre cserélésével. Használat: from svg_logo import process (lásd process()).
import re,sys,json,os
from PIL import Image
sys.path.insert(0,'/tmp')
def blocks(a, axis):
    w,h=a.size
    if axis=='y': occ=[any(a.getpixel((x,y))>20 for x in range(0,w,2)) for y in range(h)]
    else: occ=[any(a.getpixel((x,y))>20 for y in range(0,h,2)) for x in range(w)]
    i=occ.index(True); j=i
    while j<len(occ) and occ[j]: j+=1
    return i,j
def crop_box(png, mode):
    im=Image.open(png); a=im.getchannel('A'); w,h=im.size
    if mode=='top':
        y0,y1=blocks(a,'y'); bb=a.crop((0,y0,w,y1)).getbbox(); return (bb[0],y0+bb[1],bb[2],y0+bb[3]),h
    if mode.startswith('ratio:'):
        r=float(mode[6:]); bb=a.getbbox(); hh=bb[3]-bb[1]; return (bb[0],bb[1],bb[0]+int(hh*r),bb[3]),h
    if mode=='left':
        x0,x1=blocks(a,'x'); bb=a.crop((x0,0,x1,h)).getbbox(); return (x0+bb[0],bb[1],x0+bb[2],bb[3]),h
    return a.getbbox(),h
def lum(hexc):
    hexc=hexc.lstrip('#')
    if len(hexc)==3: hexc=''.join(c*2 for c in hexc)
    r,g,b=[int(hexc[i:i+2],16)/255 for i in (0,2,4)]
    f=lambda c: c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4
    return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)
def process(svg_in, png, out, mode='full', dark_out=None, thr=0.06, pad=0.02):
    s=open(svg_in,encoding='utf-8').read()
    s=re.sub(r'<\?xml[^>]*\?>','',s); s=re.sub(r'<!DOCTYPE[^>]*>','',s)
    s=re.sub(r'<metadata\b.*?</metadata>','',s,flags=re.S); s=re.sub(r'<sodipodi:namedview\b.*?(/>|</sodipodi:namedview>)','',s,flags=re.S)
    m=re.search(r'<svg\b[^>]*>',s,re.S); tag=m.group(0)
    vbm=re.search(r'viewBox="([^"]+)"',tag)
    if vbm: vb=[float(v) for v in vbm.group(1).replace(',',' ').split()]
    else:
        W=float(re.search(r'\swidth="([\d.]+)',tag).group(1)); H=float(re.search(r'\sheight="([\d.]+)',tag).group(1)); vb=[0,0,W,H]
    (x0,y0,x1,y1),H=crop_box(png,mode); k=vb[3]/H
    X0,Y0,X1,Y1=vb[0]+x0*k,vb[1]+y0*k,vb[0]+x1*k,vb[1]+y1*k
    p=(Y1-Y0)*pad; X0-=p;Y0-=p;X1+=p;Y1+=p
    nt=re.sub(r'\s(width|height|viewBox|preserveAspectRatio)="[^"]*"','',tag)
    nt=nt[:-1].rstrip().rstrip('/')+f' viewBox="{X0:.3f} {Y0:.3f} {X1-X0:.3f} {Y1-Y0:.3f}" width="{96*(X1-X0)/(Y1-Y0):.1f}" height="96">'
    s=s.replace(tag,nt,1).strip()+'\n'
    open(out,'w',encoding='utf-8').write(s)
    if dark_out:
        t=re.sub(r'#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b',lambda m: '#ffffff' if lum(m.group(0))<thr else m.group(0),s)
        t=re.sub(r'(fill|stroke)(=")(black)"',r'\1\2#ffffff"',t); t=re.sub(r'(fill|stroke):black\b',r'\1:#ffffff',t)
        t=re.sub(r'rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)',lambda m: '#ffffff' if lum('#%02x%02x%02x'%tuple(int(x) for x in m.groups()))<thr else m.group(0),t)
        root=re.search(r'<svg\b[^>]*>',t,re.S).group(0)
        if not re.search(r'\sfill="',root): t=t.replace(root,root.replace('<svg','<svg fill="#ffffff"',1),1)
        open(dark_out,'w',encoding='utf-8').write(t)
    return round((X1-X0)/(Y1-Y0),2)
