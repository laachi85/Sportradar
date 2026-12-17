import sys,json; sys.path.insert(0,'/tmp/logo/scripts')
import fit2
from fit2 import *
def patches(p):
    w,wt=p['w'],p['wt']; L,R,ty,my,sy,by=p['L'],p['R'],p['ty'],p['my'],p['sy'],p['by']
    spec=[('i1',(L+w/2,ty+wt/2),(1,0),(0,1)),('i6',(R-w/2,ty+wt/2),(-1,0),(0,1)),('i2',(L+w/2,my-w/2),(0,-1),(1,0)),
          ('i3',(R-w/2,sy+w/2),(-1,0),(0,1)),('i4',(R-w/2,by-w/2),(-1,0),(0,-1)),('i5',(L+w/2,by-w/2),(1,0),(0,-1))]
    out=[]
    for key,Q,u1,u2 in spec:
        ri=p[key]; A=(Q[0]+ri*u1[0],Q[1]+ri*u1[1]); B=(Q[0]+ri*u2[0],Q[1]+ri*u2[1])
        out.append(f'M{f(A[0])} {f(A[1])}'+C(A,Q,B,0.552)+f'L{f(Q[0])} {f(Q[1])}Z')
    return ''.join(out)
def render(p,stroke='#fff',vb=None,size=None,bg=None):
    vb=vb or f'0 0 {W} {H}'; sz=f' width="{size or W}" height="{size or H}"'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}"{sz}><g fill="none" stroke="{stroke}">{body(p,stroke)}</g><path fill="{stroke}" d="{patches(p)}"/></svg>'
fit2.render=render
def score(p):
    m=fit2.mask(p); return (m&M).sum()/(m|M).sum()
if __name__=='__main__':
    P=json.load(open('/tmp/logo/params3.json'))
    best=score(P); print('start',best)
    steps={k:[-3,-1,1,3] for k in ['i1','i6','i2','i3','i4','i5']}; steps['ty']=[-1,-.5,.5,1]; steps['w']=[-1,1]
    steps.update({k:[-3,-1,1,3] for k in ['r1','r2','r3','r4','r5','r6']}); steps.update({'k':[-.02,.02],'k1':[-.02,.02],'re':[-2,2],'R':[-.5,.5],'L':[-.5,.5]})
    for it in range(10):
        imp=False
        for kk,ds in steps.items():
            for dd in ds:
                q=dict(P); q[kk]=round(q[kk]+dd,3)
                if kk.startswith('i') and q[kk]<0: continue
                s=score(q)
                if s>best+1e-5: best=s; P=q; imp=True
        print(it,round(best,4),flush=True)
        if not imp: break
    print(P); json.dump(P,open('/tmp/logo/params4.json','w'))
