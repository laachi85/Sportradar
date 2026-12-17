import numpy as np, cairosvg, io, json
from PIL import Image
im=Image.open('/tmp/logo/src.png').convert('RGB'); a=np.asarray(im).astype(float)
M=a.sum(2)>200; W,H=im.size
f=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')
def C(p0,c,p1,k):
    c1=(p0[0]+k*(c[0]-p0[0]),p0[1]+k*(c[1]-p0[1])); c2=(p1[0]+k*(c[0]-p1[0]),p1[1]+k*(c[1]-p1[1]))
    return f'C{f(c1[0])} {f(c1[1])} {f(c2[0])} {f(c2[1])} {f(p1[0])} {f(p1[1])}'
def paths(p):
    w,wt=p['w'],p['wt']; L,R=p['L'],p['R']; ty,my,sy,by=p['ty'],p['my'],p['sy'],p['by']
    r1,r2,r3,r4,r5,r6=p['r1'],p['r2'],p['r3'],p['r4'],p['r5'],p['r6']; k=p['k']; k1=p['k1']
    out=[]
    # bal felső sarok + bal függőleges + S közép (egy vonal)
    out.append((w,'butt',f'M{f(p["rx1"])} {f(ty)}H{f(L+r1)}'+C((L+r1,ty),(L,ty),(L,ty+r1),k1)+f'V{f(my-r2)}'+C((L,my-r2),(L,my),(L+r2,my),k)+f'H{f(p["me"])}'))
    # S felső, jobb, alsó
    out.append((w,'round',f'M{f(p["sl"])} {f(sy)}H{f(R-r3)}'+C((R-r3,sy),(R,sy),(R,sy+r3),k)+f'V{f(by-r4)}'+C((R,by-r4),(R,by),(R-r4,by),k)+f'H{f(L+r5)}'+C((L+r5,by),(L,by),(L,by-r5),k)+f'V{f(p["bc"])}'))
    out.append((w,'round',f'M{f(p["rx1"])} {f(p["ry0"])}V{f(p["ry1"])}M{f(p["rx2"])} {f(p["ry0"])}V{f(p["ry1"])}'))
    out.append((w,'butt',f'M{f(p["gb"])} {f(ty)}H{f(p["rx2"])}'))
    out.append((w,'butt',f'M{f(p["rp"])} {f(ty)}'+C((p['rp'],ty),(R,ty),(R,ty+r6),k1)+f'V{f(p["re"])}'))
    return out
def body(p,stroke):
    caps=f'<circle cx="{f(p["me"])}" cy="{f(p["my"])}" r="{f(p["w"]/2)}"/><circle cx="{f(p["R"])}" cy="{f(p["re"])}" r="{f(p["w"]/2)}"/>'
    return ''.join(f'<path d="{d}" stroke-width="{f(sw)}" stroke-linecap="{cap}"/>' for sw,cap,d in paths(p))+f'<g stroke="none" fill="{stroke}">{caps}</g>'
def render(p,stroke='#fff',vb=None,size=None,bg=None):
    vb=vb or f'0 0 {W} {H}'; sz=f' width="{size or W}" height="{size or H}"'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}"{sz}><g fill="none" stroke="{stroke}">{body(p,stroke)}</g></svg>'
def mask(p):
    return np.asarray(Image.open(io.BytesIO(cairosvg.svg2png(bytestring=render(p).encode()))).convert('L'))>127
def score(p):
    m=mask(p); return (m&M).sum()/(m|M).sum()
P=dict(w=92,wt=86,L=307,R=1002,ty=272.5,my=702,sy=505,by=924.5,r1=120,r2=104,r3=110,r4=104,r5=104,r6=120,k=0.552,k1=0.552,
       rx1=497.5,rx2=809.5,ry0=192,ry1=330,sl=489,me=817,gb=569,rp=883,re=390,bc=818)
if __name__=='__main__':
    best=score(P); print('start',best)
    steps={'w':[-1,1],'wt':[-1,1],'L':[-.5,.5],'R':[-.5,.5],'ty':[-.5,.5],'my':[-.5,.5],'sy':[-.5,.5],'by':[-.5,.5],
      'r1':[-6,-2,2,6],'r2':[-6,-2,2,6],'r3':[-6,-2,2,6],'r4':[-6,-2,2,6],'r5':[-6,-2,2,6],'r6':[-6,-2,2,6],'k':[-.04,-.01,.01,.04],'k1':[-.04,-.01,.01,.04],
      'rx1':[-.5,.5],'rx2':[-.5,.5],'ry0':[-1,1],'ry1':[-1,1],'sl':[-1,1],'me':[-1,1],'gb':[-1,1],'rp':[-1,1],'re':[-2,2],'bc':[-2,2]}
    for it in range(8):
        imp=False
        for kk,ds in steps.items():
            for dd in ds:
                q=dict(P); q[kk]=round(q[kk]+dd,3); s=score(q)
                if s>best+1e-5: best=s; P=q; imp=True
        print(it,round(best,4),flush=True)
        if not imp: break
    print(P); json.dump(P,open('/tmp/logo/params2.json','w'))
