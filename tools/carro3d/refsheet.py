import render as R, numpy as np
from PIL import Image, ImageDraw, ImageFont
G=R.grid(0.01)
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',22); Fb=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',34)
s=5.6/1100
side=R.view(G,90,0,W=1100,Hh=340,scale=s,center=(0,0.65,2.2))
top=R.view(G,0,89.9,W=1100,Hh=480,scale=s,center=(0,0.6,2.2))
# topo: girar para o carro ficar deitado como na vista lateral (bico à esquerda)
top=R.view(G,0,89.9,W=480,Hh=1100,scale=s,center=(0,0.6,2.2)).rotate(-90,expand=True)
rear=R.view(G,0,0,W=540,Hh=340,scale=s,center=(0,0.65,2.2))
front=R.view(G,180,0,W=540,Hh=340,scale=s,center=(0,0.65,2.2))
q1=R.view(G,140,16,W=540,Hh=380,scale=5.4/540*0.95,center=(0,0.55,2.2))
q2=R.view(G,35,18,W=540,Hh=380,scale=5.4/540*0.95,center=(0,0.55,2.2))
Wd=1160; Hd=60+40+340+40+480+40+340+40+380+20
S=Image.new('RGB',(Wd,Hd),(236,238,242)); d=ImageDraw.Draw(S)
d.text((30,18),'BERNOULLIA LM COUPE  —  modelo guia v2',fill=(30,34,44),font=Fb)
y=80
def put(im,x,y,label):
    d.text((x,y),label,fill=(70,74,84),font=F); S.paste(im,(x,y+30))
put(side,30,y,'Lateral (bico à esquerda)'); y+=370
put(top,30,y,'Topo'); y+=510
put(rear,30,y,'Traseira'); put(front,590,y,'Frente'); y+=370
put(q1,30,y,'3/4 dianteira'); put(q2,590,y,'3/4 traseira')
# escala: 1 m
d.line([(40,Hd-12),(40+int(1/s),Hd-12)],fill=(30,30,30),width=3); d.text((50+int(1/s),Hd-26),'1 m',fill=(30,30,30),font=F)
S.save('out/bernoullia_lm_referencia.png'); print(S.size)
