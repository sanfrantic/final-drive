import json, numpy as np
from PIL import Image
import slices as S
d=json.load(open('out/slices.json'))
sl=[np.array([list(r) for r in s]) for s in d['slices']]; wh=np.array([list(r) for r in d['wheels']])
def comp(yawV, scale=6):
    can=Image.new('RGBA',(120,60),(120,124,132,255))
    px,wy=28,22
    yp=yawV*1.7
    def sil(t):
        im=S.to_png(t); a=np.array(im); a[a[...,3]>0]=(16,16,24,255); return Image.fromarray(a)
    for ox,oy in ((-1,0),(1,0),(0,-1)):
        for i in range(9,-1,-1):
            if i in (d['wheelR'],d['wheelF']): can.alpha_composite(sil(wh),(px+ox+round(yp*i),wy+oy+round(-0.55*i)))
            can.alpha_composite(sil(sl[i]),(px+ox+round(yp*i),wy+oy+round(-0.55*i)))
    for i in range(9,-1,-1):
        if i in (d['wheelR'],d['wheelF']): can.alpha_composite(S.to_png(wh),(px+round(yp*i),wy+round(-0.55*i)))
        can.alpha_composite(S.to_png(sl[i]),(px+round(yp*i),wy+round(-0.55*i)))
    return can.resize((120*scale,60*scale),Image.NEAREST)
ims=[comp(v) for v in (-1.2,0,1.2)]
sheet=Image.new('RGBA',(720,1080+130*6//6))
for k,im in enumerate(ims): sheet.alpha_composite(im,(0,k*360))
# fatias lado a lado
strip=Image.new('RGBA',(66*10,34),(90,90,100,255))
for i,s in enumerate(sl): strip.alpha_composite(S.to_png(s),(i*66+1,1))
strip=strip.resize((660*1,34),Image.NEAREST)
sheet2=Image.new('RGBA',(720,1080+80),(40,40,40,255)); sheet2.alpha_composite(sheet.crop((0,0,720,1080)),(0,0)); sheet2.alpha_composite(strip.resize((660,34)),(30,1100))
sheet2.save('out/pilha_preview.png')
