# 듀얼 승리 모션 소품 도트 그림 → www/images/winfx/*.webp (1칸 = 화면 2px). 실행: python tools/winfx/spr.py (Pillow·numpy 필요)
from PIL import Image, ImageDraw
import numpy as np, math, os
DIR=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','www','images','winfx')
OUT=(26,16,20,255)
SP={}
def new(w,h): im=Image.new('RGBA',(w,h),(0,0,0,0)); return im,ImageDraw.Draw(im)
def outline(im,c=OUT):
    a=np.array(im); m=a[...,3]>0; p=np.pad(m,1)
    d=p[:-2,1:-1]|p[2:,1:-1]|p[1:-1,:-2]|p[1:-1,2:]
    a[d&~m]=c; return Image.fromarray(a)
def hx(s): return tuple(int(s[i:i+2],16) for i in (0,2,4))+(255,)
def save(im,n): im.save(os.path.join(DIR,n+'.webp'),lossless=True); SP[n]=im.convert('RGBA'); print(n,im.size)
W=[hx(x) for x in ('e0a566','c07f42','96592c','6b3a1c','452211')]
S=[hx(x) for x in ('ffffff','dfe8f0','b3c0cc','8391a1','566273','39414f')]
def post(d,x,y,w,h):
    d.rectangle((x,y,x+w-1,y+h-1),fill=W[2]); d.rectangle((x,y,x,y+h-1),fill=W[0]); d.rectangle((x+1,y,x+2,y+h-1),fill=W[1]); d.rectangle((x+w-1,y,x+w-1,y+h-1),fill=W[3])
    for k in range(y+5,y+h-4,13): d.line((x+3,k,x+3,k+5),fill=W[3]); d.point((x+2,k+8),fill=W[2])
def bolt(d,x,y): d.rectangle((x,y,x+2,y+2),fill=S[4]); d.point((x,y),fill=S[1]); d.point((x+1,y+1),fill=S[2])
# 단두대 틀
im,d=new(78,112)
post(d,5,8,8,98); post(d,65,8,8,98)
d.rectangle((13,12,13,100),fill=W[4]); d.rectangle((64,12,64,100),fill=W[4])
d.rectangle((1,4,76,13),fill=W[2]); d.rectangle((1,4,76,5),fill=W[0]); d.rectangle((1,6,76,7),fill=W[1]); d.rectangle((1,12,76,13),fill=W[3])
for x in (18,34,51): d.line((x,8,x+7,8),fill=W[3]); d.line((x+3,10,x+9,10),fill=W[3])
for x in (7,68): bolt(d,x,8)
d.polygon([(13,14),(21,14),(13,23)],fill=W[2]); d.polygon([(64,14),(56,14),(64,23)],fill=W[3]); d.line((21,14,13,23),fill=W[4]); d.line((56,14,64,23),fill=W[4])
d.rectangle((0,101,77,110),fill=W[2]); d.rectangle((0,101,77,102),fill=W[0]); d.rectangle((0,103,77,104),fill=W[1]); d.rectangle((0,109,77,110),fill=W[3])
for x in (8,29,50): d.line((x,106,x+11,106),fill=W[3])
for x in (7,68): bolt(d,x,105)
d.rectangle((36,1,41,5),fill=S[3]); d.rectangle((36,1,37,5),fill=S[1]); d.rectangle((38,8,39,14),fill=W[4])
save(outline(im),'gl-frame')
# 칼날
im,d=new(54,34)
d.rectangle((3,2,50,9),fill=S[5]); d.rectangle((3,2,50,3),fill=S[3]); d.rectangle((3,8,50,9),fill=(34,38,48,255))
for x in (8,25,42): bolt(d,x,4)
d.polygon([(3,10),(50,10),(50,31),(3,20)],fill=S[2])
d.polygon([(3,10),(50,10),(50,13),(3,12)],fill=S[3])
d.polygon([(12,10),(20,10),(33,27),(24,25)],fill=S[1]); d.polygon([(26,10),(29,10),(42,29),(39,28)],fill=S[1])
for k in range(4): d.line((3,20-k,50,31-k),fill=[S[0],S[0],S[1],S[3]][k])
save(outline(im),'gl-blade')
# 장갑: 캡슐 모양 손가락을 이어서
G=[hx(x) for x in ('fff3b8','ffd45a','e6a022','b06a14','74400e')]
def cap(im,x1,y1,x2,y2,r,r2=None,seg=0):
    r2=r if r2 is None else r2; w,h=im.size; yy,xx=np.mgrid[0:h,0:w]; dx,dy=x2-x1,y2-y1; L=dx*dx+dy*dy or 1
    t=np.clip(((xx-x1)*dx+(yy-y1)*dy)/L,0,1); px,py=x1+t*dx,y1+t*dy; R=r+(r2-r)*t; dist=np.hypot(xx-px,yy-py); m=dist<=R
    l=(-(xx-px)*.75-(yy-py)*.65)/R   # 왼쪽 위에서 빛
    a=np.zeros((h,w,4),np.uint8); idx=np.select([l>.62,l>.12,l>-.38,l>-.75],[0,1,2,3],4)
    pal=np.array(G,np.uint8); a[m]=pal[idx][m]
    if seg:
        tt=((xx-x1)*dx+(yy-y1)*dy)/math.sqrt(L); s=np.zeros_like(m)
        for q in range(1,seg+1): s|=np.abs(tt-q*math.sqrt(L)/(seg+1))<.5
        a[m&s]=G[4]
    im.alpha_composite(outline(Image.fromarray(a),(70,34,8,255)))
GEM=[('c05cff','f0c8ff'),('4aa8ff','cfeaff'),('ff4a4a','ffc8b8'),('ffa030','ffe2a8'),('4fe07a','d0ffd8'),('ffe34a','fffbd0')]
def gem(im,x,y,i,r=2):
    d=ImageDraw.Draw(im); c,l=GEM[i]; d.ellipse((x-r-1,y-r-1,x+r+1,y+r+1),fill=G[4]); d.ellipse((x-r,y-r,x+r,y+r),fill=hx(c)); d.point((x-1,y-1),fill=hx(l)); d.point((x,y-1),fill=hx(l)); d.point((x-1,y),fill=hx(l))
def hand(pose):
    im,_=new(56,78)
    # 손목 갑옷
    d=ImageDraw.Draw(im)
    cap(im,28,75,28,60,13,10)
    for y in (62,68,73): ImageDraw.Draw(im).line((17,y,39,y),fill=G[3]); ImageDraw.Draw(im).line((18,y+1,38,y+1),fill=G[1])
    if pose==0:   # 딱 하기 전: 엄지와 중지가 맞닿아요
        cap(im,40,34,44,22,4.2,3.6,1)     # 새끼
        cap(im,34,31,38,15,4.6,4,2)       # 약지
        cap(im,28,46,28,42,13,12.5)       # 손등
        cap(im,20,33,17,9,4.6,4,2)        # 검지
        cap(im,26,32,17,23,4.8,4,1)       # 중지 (엄지 쪽으로 굽힘)
        cap(im,17,47,8,35,5.4,4.6,1); cap(im,8,35,13,25,4.4,3.8)   # 엄지
        g=[(22,35),(29,34),(35,35),(41,38),(13,42),(29,46)]
    else:         # 딱! 하고 난 뒤: 중지가 손바닥을 치고 엄지가 벌어져요
        cap(im,40,34,45,23,4.2,3.6,1)
        cap(im,34,31,39,17,4.6,4,2)
        cap(im,28,46,28,42,13,12.5)
        cap(im,20,33,15,9,4.6,4,2)
        cap(im,27,33,27,40,5,4.6)
        cap(im,17,47,6,40,5.4,4.6,1); cap(im,6,40,3.8,28,4.4,3.6)
        g=[(21,35),(28,32),(35,34),(41,38),(12,44),(29,47)]
    for i,(x,y) in enumerate(g): gem(im,x,y,i,4 if i==5 else 2)
    return outline(im),g
for p in (0,1):
    im,g=hand(p); save(im,f'sn-hand{p}'); print(g)
# 믹서기
def rr(d,b,c): d.rounded_rectangle(b,3,fill=c)
im,d=new(66,34)
d.polygon([(12,1),(53,1),(61,30),(4,30)],fill=hx('d8433f')); d.polygon([(12,1),(20,1),(13,30),(4,30)],fill=hx('ff7a66')); d.polygon([(47,1),(53,1),(61,30),(53,30)],fill=hx('9c2430'))
d.rectangle((10,0,55,3),fill=S[3]); d.rectangle((10,0,55,0),fill=S[1]); d.rectangle((4,28,61,31),fill=hx('6e1624')); d.rectangle((7,31,14,32),fill=S[5]); d.rectangle((51,31,58,32),fill=S[5])
d.ellipse((24,8,41,25),fill=hx('fff0dc')); d.ellipse((26,10,39,23),fill=hx('e8d0b4')); d.ellipse((28,12,37,21),fill=S[4]); d.line((32,16,36,12),fill=S[0])
for x,c in ((16,'ffe27a'),(46,'7fe08a')): d.rectangle((x,20,x+4,23),fill=hx(c)); d.line((x,23,x+4,23),fill=hx('5a3020'))
save(outline(im),'bl-base')
im,d=new(76,66)   # 유리통 (뒤가 비쳐요)
gl=(200,232,250,46); d.polygon([(6,3),(59,3),(54,62),(11,62)],fill=gl)
hl=(255,255,255,215); ed=(196,226,245,235)
d.line((6,3,11,62),fill=ed,width=2); d.line((59,3,54,62),fill=ed,width=2); d.rectangle((10,61,55,64),fill=S[3]); d.rectangle((10,61,55,61),fill=S[1]); d.line((5,3,60,3),fill=ed)
d.polygon([(12,8),(16,8),(18,46),(15,46)],fill=(255,255,255,120)); d.line((20,8,21,30),fill=(255,255,255,90))
for y in (16,26,36,46): d.line((46,y,52,y),fill=hl)
d.line((58,12,69,12),fill=ed,width=3); d.line((69,12,68,42),fill=ed,width=3); d.line((68,42,57,46),fill=ed,width=3)
save(im,'bl-jar')
im,d=new(62,13)
d.rectangle((2,5,59,11),fill=hx('3b3f4c')); d.rectangle((2,5,59,6),fill=hx('7b8296')); d.rectangle((21,1,40,5),fill=hx('3b3f4c')); d.rectangle((21,1,40,2),fill=hx('7b8296')); d.rectangle((2,10,59,11),fill=hx('22242e'))
save(outline(im),'bl-lid')
for n in (0,1):
    im,d=new(40,12)
    if n==0: d.polygon([(2,3),(19,8),(19,10)],fill=S[1]); d.polygon([(37,3),(20,8),(20,10)],fill=S[3])
    else: d.polygon([(11,1),(19,8),(17,10)],fill=S[3]); d.polygon([(28,1),(20,8),(22,10)],fill=S[1])
    d.rectangle((17,7,22,11),fill=S[4]); save(outline(im),f'bl-blade{n}')
im,d=new(46,56)   # 주스 잔 (안은 비워 두고 색은 게임에서)
d.line((31,1,24,40),fill=hx('ff6a7a'),width=3)
for k in range(0,40,8): d.line((31-7*k/39,1+k,31-7*(k+3)/39,1+k+3),fill=S[0],width=3)
save(im,'bl-straw')
im,d=new(40,46); d.polygon([(2,2),(37,2),(32,42),(7,42)],fill=(210,236,250,40)); d.line((2,2,7,42),fill=ed,width=2); d.line((37,2,32,42),fill=ed,width=2); d.rectangle((7,41,32,43),fill=ed); d.line((2,2,37,2),fill=ed); d.polygon([(6,6),(9,6),(12,34),(9,34)],fill=(255,255,255,130)); save(im,'bl-glass')
# 블랙홀: 도는 소용돌이 8장
N=96; F=8; sh=Image.new('RGBA',(N*F,N))
pal=np.array([hx(x) for x in ('1a0a34','3c1470','7a2bd0','c64cff','ff7ad0','ffc07a','fff6d8')],np.uint8)
yy,xx=np.mgrid[0:N,0:N]-N/2+.5; r=np.hypot(xx,yy); th=np.arctan2(yy,xx)
bay=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16; B=np.tile(bay,(N//4,N//4))
for f in range(F):
    ph=f/F*2*math.pi/3
    arm=.5+.5*np.cos(3*(th+ph)+ -9*np.log(np.maximum(r,1)/10)); v=(1-(r-13)/33)*(.45+.75*arm); v=np.where(r<17,np.maximum(v,1.05),v)
    a=np.zeros((N,N,4),np.uint8); on=(v+(B-.5)*.16>.16)&(r<47); q=np.clip(((v-.12)/.95*6.2+(B-.5)*.8),0,6).astype(int)
    a[on]=pal[q[on]]; a[r<13.5]=(4,0,10,255); sh.paste(Image.fromarray(a),(f*N,0))
save(sh,'bh')
# 먼지 구름 3장, 별
for n,(R,al) in enumerate(((5,255),(8,255),(10,170))):
    im,d=new(28,22)
    for x,y,k in ((9,13,1),(18,12,.95),(14,8,1),(13,15,.8)): q=R*k*.75; d.ellipse((x-q,y-q,x+q,y+q),fill=(214,190,160,al))
    for x,y,k in ((8,11,.6),(14,6,.65),(18,10,.5)): q=R*k*.6; d.ellipse((x-q,y-q,x+q,y+q),fill=(250,236,214,al))
    save(im,f'puff{n}')
im,d=new(13,13); pts=[(6+(6 if k%2==0 else 2.6)*math.sin(k*math.pi/5),6.4-(6 if k%2==0 else 2.6)*math.cos(k*math.pi/5)) for k in range(10)]; d.polygon(pts,fill=hx('ffd94a')); d.line((5,4,5,6),fill=S[0]); save(outline(im),'star')
im,d=new(9,13); d.polygon([(4,0),(8,8),(0,8)],fill=hx('6fd3ff')); d.ellipse((0,4,8,12),fill=hx('6fd3ff')); d.ellipse((2,6,3,9),fill=S[0]); save(outline(im),'sweat')
# 고르는 칸 아이콘 (96px). 망치 아이콘(ic-hammer)은 app.js 의 HAMMER 그림이라 여기서 안 만들어요
def icon(n,im):
    c=Image.new('RGBA',(96,96),(0,0,0,0)); s=min(92/im.width,92/im.height); im=im.resize((round(im.width*s),round(im.height*s)),0 if s>=1 else Image.LANCZOS); c.alpha_composite(im,((96-im.width)//2,(96-im.height)//2)); save(c,'ic-'+n)
t=Image.new('RGBA',(78,112)); t.alpha_composite(SP['gl-frame']); t.alpha_composite(SP['gl-blade'],(12,40)); icon('guillotine',t)
icon('snap',SP['sn-hand0']); icon('blackhole',SP['bh'].crop((0,0,96,96)))
t=Image.new('RGBA',(78,112)); ImageDraw.Draw(t).polygon([(9,40),(56,40),(53,74),(12,74)],fill=(240,140,70,235)); t.alpha_composite(SP['bl-jar'],(0,12)); t.alpha_composite(SP['bl-base'],(0,76)); t.alpha_composite(SP['bl-lid'],(2,3)); icon('blender',t)
t=Image.new('RGBA',(48,48)); d=ImageDraw.Draw(t)
for b,c in (((11,6,36,31),OUT),((12,7,35,30),hx('ffd45a')),((14,9,33,28),hx('4a3c5a')),((18,16,20,19),hx('fff0dc')),((27,16,29,19),hx('fff0dc')),((20,23,27,24),hx('fff0dc')),((3,33,44,38),OUT),((4,34,43,37),hx('e85a3c')),((4,34,43,34),hx('ffaa6e'))): d.rectangle(b,fill=c)
p=SP['puff1'].resize((16,13),0); t.alpha_composite(p,(0,33)); t.alpha_composite(p,(32,33)); s=SP['star'].resize((9,9),0); t.alpha_composite(s,(1,10)); t.alpha_composite(s,(38,8)); icon('stomp',t)
