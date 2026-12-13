# 10:56 Laachi: API-Sports klublogók tisztítása. 1) helyőrzők kiszűrése (md5 + hasonlóság), 2) fehér háttér eltávolítása (zárás + lyukkitöltés, a címer belseje marad). Futtatás: raw/ mappában a letöltött PNG-k; an.json, majd out/.
import glob,hashlib,json
from PIL import Image
import numpy as np
PH={'a3208b617675b595f3d1a11c7d6642fb','68ac0d5773da5ee81444ade70d89533d'}
ref=np.array(Image.open('raw/basketball-2323.png').convert('L').resize((64,64))).astype(float)
res={}
for f in sorted(glob.glob('raw/*')):
    b=open(f,'rb').read(); h=hashlib.md5(b).hexdigest()
    im=Image.open(f).convert('RGBA'); a=np.array(im)
    g=np.array(im.convert('L').resize((64,64))).astype(float)
    ph = h in PH or np.abs(g-ref).mean()<12
    H,W=a.shape[:2]
    border=np.concatenate([a[0],a[-1],a[:,0],a[:,-1]])
    opq=(border[:,3]>200).mean()
    white=((border[:,3]>200)&(border[:,:3].min(1)>235)).mean()
    res[f]=dict(ph=bool(ph),opq=round(float(opq),2),white=round(float(white),2),size=(W,H))
json.dump(res,open('an.json','w'),indent=0)
import collections
print('placeholder',sum(r['ph'] for r in res.values()))
print('opaque border>0.5',sum(1 for r in res.values() if not r['ph'] and r['opq']>0.5))
print('white border>0.5',sum(1 for r in res.values() if not r['ph'] and r['white']>0.5))
print([ (k,r['opq'],r['white']) for k,r in res.items() if not r['ph'] and r['opq']>0.5 and r['white']<0.5][:40])

# ---- tisztítás ----
import json
from PIL import Image
import numpy as np
from scipy import ndimage as nd
res=json.load(open('an.json')); out={}
for f,r in res.items():
    if r['ph']: continue
    a=np.array(Image.open(f).convert('RGBA')).astype(float); H,W=a.shape[:2]
    if r['white']>0.2:
        mn=a[...,:3].min(2)
        content=(mn<=225)&(a[...,3]>10)
        rad=max(3,int(round(min(H,W)*0.035)))
        yy,xx=np.mgrid[-rad:rad+1,-rad:rad+1]; disk=(yy*yy+xx*xx)<=rad*rad
        pad=rad+2
        c=np.pad(content,pad)
        closed=nd.binary_closing(c,structure=disk)[pad:-pad,pad:-pad]
        filled=nd.binary_fill_holes(closed)
        # soft edge: outside the shape, light pixels fade by their darkness
        outside=~filled
        alpha=np.where(outside, np.clip((255-mn)/55,0,1)*a[...,3], a[...,3])
        al=np.clip(alpha/255,1e-3,1)[...,None]
        rgb=np.where(outside[...,None], np.clip((a[...,:3]-(1-al)*255)/al,0,255), a[...,:3])
        a=np.dstack([rgb,alpha])
    im=Image.fromarray(a.astype('uint8'),'RGBA')
    bb=im.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox()
    if bb: im=im.crop(bb)
    name=f.split('/')[-1]; im.save('out/'+name,optimize=True); out[name]=r['white']>0.2
json.dump(out,open('cleaned.json','w')); print(len(out),sum(out.values()))
