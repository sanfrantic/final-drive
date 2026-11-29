import json, numpy as np
from PIL import Image
import importlib, os
def load(z):
    os.environ['FD_SIZE']=z
    import slices as S; importlib.reload(S)
    d=json.load(open(f'out/{z.rsplit("x",1)[0]}/slices.json'))
    return S, d
cols=[]
for z in ('64x32x10','80x40x12','96x48x15'):
    S,d=load(z); W,H=d['w'],d['h']; N=len(d['slices'])
    sl=[np.array([list(r) for r in s]) for s in d['slices']]; wh=np.array([list(r) for r in d['wheels']])
    k=W/64; ys=0.55*9*k/(N-1); xs=1.7*9*k/(N-1)
    col=Image.new('RGBA',(150,70*3),(104,108,118,255))
    for j,yaw in enumerate((-1.0,0,1.0)):
        can=Image.new('RGBA',(150,70),(104,108,118,255)); px=(150-W)//2-int(yaw*xs*N/2); wy=70-H-4
        # sombra xadrez
        sw=W+4; sh=max(4,H//8)
        for y in range(sh):
            for x in range(sw):
                if ((x+y)%2==0) and ((x-sw/2)/(sw/2))**2+((y-sh/2)/(sh/2))**2<1.0: can.putpixel((px-2+x+int(yaw*xs*(N-1)/2), wy+H-sh+1+y),(40,40,52,255))
        for i in range(N-1,-1,-1):
            if i in (d['wheelR'],d['wheelF']): can.alpha_composite(S.to_png(wh),(px+round(yaw*xs*i),wy+round(-ys*i)))
            can.alpha_composite(S.to_png(sl[i]),(px+round(yaw*xs*i),wy+round(-ys*i)))
        col.alpha_composite(can,(0,j*70))
    cols.append(col)
out=Image.new('RGBA',(450,210)); [out.alpha_composite(c,(i*150,0)) for i,c in enumerate(cols)]
out.resize((1350,630),Image.NEAREST).save('out/tamanhos.png')
