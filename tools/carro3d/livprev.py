import json, numpy as np, os
os.environ.setdefault('FD_SIZE','80x40x12')
from PIL import Image, ImageDraw, ImageFont
import slices as S
d=json.load(open('out/80x40/slices.json')); W,H=d['w'],d['h']; N=len(d['slices'])
body={'S':(214,190,250),'A':(164,108,240),'B':(122,60,200),'C':(76,32,132),'O':(46,18,80),'L':(30,12,56)}
det={'S':(255,255,255),'A':(250,250,250),'B':(236,236,236),'C':(170,170,180),'O':(110,110,120),'L':(30,12,56)}
def img(tok, mask):
    a=np.zeros((H,W,4),np.uint8)
    for y in range(H):
        for x in range(W):
            ch=tok[y][x]
            if ch=='.': continue
            if ch in body: c=(det if mask and mask[y][x]=='x' and ch in 'SABCO' else body)[ch]
            else: c=S.TOK[ch][1] if ch in S.TOK and S.TOK[ch][1] else (255,0,255)
            if ch in 'DE': c=det['B'] if ch=='D' else det['C']
            a[y,x]=(*c,255)
    return Image.fromarray(a,'RGBA')
wh=S.to_png(np.array([list(r) for r in d['wheels']]))
k=W/64; ys=0.55*9*k/(N-1); xs=1.7*9*k/(N-1)
ids=['nenhuma']+list(d['liveries'])
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',11)
cols=4; cw=230; ch=70
sheet=Image.new('RGBA',(cols*cw,((len(ids)+cols-1)//cols)*ch),(96,100,110,255)); dr=ImageDraw.Draw(sheet)
for n,lid in enumerate(ids):
    masks=d['liveries'].get(lid)
    ims=[img(d['slices'][i], masks[i] if masks else None) for i in range(N)]
    for j,yaw in enumerate((0,1.0)):
        can=Image.new('RGBA',(110,56),(0,0,0,0)); px=15-int(yaw*xs*N/2); wy=56-H-2
        for i in range(N-1,-1,-1):
            if i in (d['wheelR'],d['wheelF']): can.alpha_composite(wh,(px+round(yaw*xs*i),wy+round(-ys*i)))
            can.alpha_composite(ims[i],(px+round(yaw*xs*i),wy+round(-ys*i)))
        sheet.alpha_composite(can,((n%cols)*cw+j*112,(n//cols)*ch+12))
    dr.text(((n%cols)*cw+4,(n//cols)*ch),lid,fill=(255,255,255),font=font)
sheet.resize((sheet.width*2,sheet.height*2),Image.NEAREST).save('out/pinturas_preview.png')
