import json, numpy as np
from PIL import Image, ImageDraw, ImageFont
import slices as S, os
W,H,N=S.W,S.H,S.N; O=S.OUT
CID=os.environ.get('FD_ID','bernoullia_lm')
d=json.load(open(f'{O}/slices.json'))
cells=[np.array([list(r) for r in s]) for s in d['slices']]+[np.array([list(r) for r in d['wheels']])]
sheet=Image.new('RGBA',(W*(N+1),H),(0,0,0,0))
for i,c in enumerate(cells): sheet.alpha_composite(S.to_png(c),(i*W,0))
sheet.save(f'{O}/fatias.png')
# pinturas (liveries): máscara branca nas células, mesmo layout das fatias (a célula dos pneus fica vazia)
import model as M
for lid, rows in d.get('liveries', {}).items():
    mk_ = Image.new('RGBA',(W*(N+1),H),(0,0,0,0))
    for i,cell in enumerate(rows):
        for y,row in enumerate(cell):
            for x,ch in enumerate(row):
                if ch=='x': mk_.putpixel((i*W+x,y),(255,255,255,255))
    mk_.save(f'{O}/pintura_{lid}.png')
json.dump({"nome":"Bernoullia LM Coupe","id":CID,"largura":W,"altura":H,"fatias":N,
 "ordem":f"células de {W}x{H} lado a lado: 0 = traseira ... {N-1} = bico; a última célula são os pneus vistos de trás",
 "rodaTraseira":d['wheelR'],"rodaDianteira":d['wheelF'],
 "pinturas":[{"id":k,"nome":M.LIVERIES[k][0],"arquivo":f"pintura_{k}.png"} for k in d.get("liveries",{})],
 "cores":{k:{"papel":v[0],"rgb":v[1]} for k,v in S.TOK.items() if v[1]}},open(f'{O}/carro.json','w'),ensure_ascii=False,indent=2)
# guia ampliado com grade
Z=max(6,int(640/W)); pad=24
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',14) if __import__('os').path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf') else ImageFont.load_default()
names=[f'{i}: '+('traseira' if i==0 else 'bico' if i==N-1 else 'corte') for i in range(N)]+['pneus']
cols=4; rows=(N+1+3)//4
G=Image.new('RGBA',(cols*(W*Z+pad)+pad, rows*(H*Z+pad+22)+pad),(48,48,56,255))
dr=ImageDraw.Draw(G)
for i,c in enumerate(cells):
    x=pad+(i%cols)*(W*Z+pad); y=pad+(i//cols)*(H*Z+pad+22)
    dr.text((x,y),names[i]+(' (rodas atrás desta)' if i in (d['wheelR'],d['wheelF']) else ''),fill=(230,230,230),font=font)
    y+=20
    dr.rectangle([x-1,y-1,x+W*Z,y+H*Z],fill=(90,92,104))
    G.alpha_composite(S.to_png(c,Z),(x,y))
    for k in range(W+1): dr.line([x+k*Z,y,x+k*Z,y+H*Z],fill=(0,0,0,60) if k%8 else (0,0,0,140))
    for k in range(H+1): dr.line([x,y+k*Z,x+W*Z,y+k*Z],fill=(0,0,0,60) if k%8 else (0,0,0,140))
G.save(f'{O}/fatias_guia.png')
# paleta-chave
P=Image.new('RGBA',(360,22*16+10),(48,48,56,255)); dp=ImageDraw.Draw(P)
for j,(k,(nm,rgb)) in enumerate([(k,v) for k,v in S.TOK.items() if v[1]]):
    dp.rectangle([8,8+j*22,36,26+j*22],fill=rgb); dp.text((46,10+j*22),f'{nm}  #{rgb[0]:02x}{rgb[1]:02x}{rgb[2]:02x}',fill=(230,230,230),font=font)
P.save(f'{O}/paleta_chave.png')
print(G.size)
