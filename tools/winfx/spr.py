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
# ───── 2묶음: 화형·얼음 깨기·감전·어깨빵·축구공 슛 ─────
# 불꽃 8장 (위로 흐르는 물결을 겹쳐서)
FW,FH,FN=56,64,8; sh=Image.new('RGBA',(FW*FN,FH)); fp=np.array([hx(x) for x in ('7a1408','d8321a','ff7a1e','ffb52e','ffe66a','fffbe0')],np.uint8)
yy,xx=np.mgrid[0:FH,0:FW]; u=(xx-FW/2+.5)/(FW/2); v=1-yy/(FH-1); BF=np.tile(bay,(FH//4,FW//4))
for f in range(FN):
    ph=f/FN*2*math.pi; sway=.10*np.sin(v*7-ph*1)+.06*np.sin(v*13-ph*2+1)
    tong=.62+.2*np.sin(u*9+1.3+np.sin(ph)*.9)+.16*np.sin(u*17-ph)+.08*np.cos(u*5+ph*2)
    w=np.clip(1-((u+sway*v*1.6)**2)/(.95-.55*v),0,1); hgt=tong*(1-.55*np.abs(u)**1.6)
    q=(hgt-v)/hgt*w*1.5+.12*np.sin(u*11+v*9-ph*2)*(1-v); q=np.where((v<hgt)&(w>0),q,-1)
    a=np.zeros((FH,FW,4),np.uint8); on=q>.06+(BF-.5)*.06; a[on]=fp[np.clip(q*5.4+(BF-.5)*.5,0,5).astype(int)[on]]; sh.paste(Image.fromarray(a),(f*FW,0))
save(sh,'fire')
im,d=new(60,22)
def log(x1,y1,x2,y2,r):
    a=im; d=ImageDraw.Draw(a); n=60
    for k in range(n+1):
        t=k/n; x,y=x1+(x2-x1)*t,y1+(y2-y1)*t; d.rectangle((x-1,y-r,x+1,y+r),fill=W[2]); d.rectangle((x-1,y-r,x+1,y-r+1),fill=W[0]); d.rectangle((x-1,y+r-1,x+1,y+r),fill=W[3])
    for x,y in ((x1,y1),(x2,y2)): d.ellipse((x-3,y-r,x+3,y+r),fill=hx('f0c890')); d.ellipse((x-1,y-r+2,x+1,y+r-2),fill=W[2])
log(7,16,52,10,4); log(8,9,53,16,4); im=outline(im); save(im,'log')
im,d=new(52,22)
d.polygon([(3,20),(9,14),(16,11),(22,5),(28,3),(34,8),(41,12),(48,20)],fill=hx('6d686c')); d.polygon([(9,14),(16,11),(22,5),(28,3),(31,6),(24,11),(18,14)],fill=hx('a9a3a5')); d.polygon([(30,12),(41,12),(48,20),(24,20)],fill=hx('48434a'))
rng=np.random.RandomState(4)
for _ in range(46): x,y=rng.randint(8,44),rng.randint(9,20); (im.getpixel((x,y))[3] and d.point((x,y),fill=hx(['c9c3c4','3a363c','8a8488'][rng.randint(3)])))
for x,y in ((20,15),(33,17),(27,10)): d.rectangle((x,y,x+1,y),fill=hx('ff8a2a'))
save(outline(im),'ash')
# 얼음 덩어리 (사진 위에 겹쳐요)
im=Image.new('RGBA',(54,56)); d=ImageDraw.Draw(im)
d.polygon([(5,2),(48,1),(52,7),(53,50),(49,54),(4,55),(1,49),(1,6)],fill=(140,214,255,110)); d.polygon([(5,2),(48,1),(52,7),(44,8),(9,8),(1,6)],fill=(232,250,255,190)); d.polygon([(52,7),(53,50),(49,54),(45,47),(45,9)],fill=(70,150,220,130)); d.polygon([(1,49),(4,55),(49,54),(45,48),(8,48)],fill=(90,170,235,140))
d.line([(5,2),(48,1),(52,7),(53,50),(49,54),(4,55),(1,49),(1,6),(5,2)],fill=(235,252,255,255))
for x in (12,18,21): d.line((x+14,11,x,30 if x<21 else 22),fill=(255,255,255,200),width=2 if x==12 else 1)
for x,y in ((38,40),(33,44),(41,16),(14,42)): d.line((x-2,y,x+2,y),fill=(255,255,255,230)); d.line((x,y-2,x,y+2),fill=(255,255,255,230))
save(im,'ice')
I=[hx(x) for x in ('ffffff','cdf1ff','8fd8ff','4fa9e8','2b6fb8')]
im,d=new(18,46); d.polygon([(1,1),(16,1),(9,44)],fill=I[2]); d.polygon([(1,1),(6,1),(9,40)],fill=I[0]); d.polygon([(6,1),(9,1),(9,42)],fill=I[1]); d.polygon([(12,1),(16,1),(10,40)],fill=I[3]); save(outline(im,I[4]),'icicle')
im,d=new(12,12); d.polygon([(1,5),(6,1),(10,6),(5,10)],fill=I[1]); d.polygon([(6,1),(10,6),(6,6)],fill=I[0]); d.polygon([(5,10),(10,6),(6,6)],fill=I[3]); save(outline(im,I[4]),'icebit')
# 먹구름, 해골
im,d=new(64,34)
for x,y,r in ((14,20,10),(27,13,12),(43,14,11),(52,21,9),(34,22,10)): d.ellipse((x-r,y-r,x+r,y+r),fill=hx('4a4c60'))
for x,y,r in ((13,17,7),(26,9,8),(43,10,7)): d.ellipse((x-r,y-r,x+r,y+r),fill=hx('75799a'))
for x,y,r in ((24,7,4),(41,8,3)): d.ellipse((x-r,y-r,x+r,y+r),fill=hx('a3a8c8'))
d.rectangle((9,27,54,30),fill=hx('33344a')); save(outline(im),'cloud')
im,d=new(44,44); d.rectangle((0,0,43,43),fill=(14,14,30,255)); B0,B1=hx('f4f6ff'),hx('b9c2e0')
d.ellipse((10,3,33,25),fill=B0); d.rectangle((14,20,29,29),fill=B0); d.ellipse((13,11,19,18),fill=(14,14,30,255)); d.ellipse((24,11,30,18),fill=(14,14,30,255)); d.polygon([(21,18),(22,18),(24,22),(19,22)],fill=(14,14,30,255))
for x in (17,21,25): d.line((x,24,x,29),fill=(14,14,30,255))
d.arc((10,3,33,25),20,110,fill=B1); d.rectangle((20,30,23,43),fill=B0)
for y,w in ((33,11),(37,13),(41,12)): d.arc((21-w,y-3,22+w,y+5),180,360,fill=B0,width=2)
save(im,'skel')
# 벽 금
im,d=new(26,72)
for p in ([(25,36),(15,30),(12,18),(5,12)],[(25,36),(13,40),(8,52),(2,58)],[(15,30),(5,33),(1,29)],[(13,40),(16,54),(11,68)],[(12,18),(17,7),(14,1)]): d.line(p,fill=(12,8,8,255),width=3); d.line([(x+1,y-1) for x,y in p],fill=(255,240,220,210),width=1)
save(im,'crack')
# 축구공 무늬 (가운데가 비어 사진이 보여요), 골대
im,d=new(46,46); yy,xx=np.mgrid[0:46,0:46]-22.5; r=np.hypot(xx,yy); a=np.zeros((46,46,4),np.uint8); a[(r<=22.5)&(r>14.5)]=(245,246,250,255); a[(r<=22.5)&(xx*.6+yy>15)]=(196,202,216,255); im=Image.fromarray(a); d=ImageDraw.Draw(im)
for k in range(5):
    t=k*2*math.pi/5-math.pi/2; c,s_=math.cos(t),math.sin(t); f=lambda R,o:(22.5+R*c-o*s_,22.5+R*s_+o*c); d.polygon([f(23,-6),f(23,6),f(17,5),f(14,0),f(17,-5)],fill=(30,32,44,255)); t+=math.pi/5; c,s_=math.cos(t),math.sin(t); d.line((f(22,0),f(14,0)),fill=(120,126,144,255))
a=np.array(im); a[r>22.5]=0; a[(r<=22.6)&(r>21.4)]=OUT; a[(r<=14.6)&(r>13.4)]=(60,64,82,255); save(Image.fromarray(a),'ball')
im,d=new(92,50)
for x in range(6,88,6): d.line((x,4,x+(46-x)*.16,42),fill=(230,236,245,120))
for y in range(8,44,6): d.line((6,y,86,y),fill=(230,236,245,120))
d.rectangle((2,1,89,4),fill=(250,250,252,255)); d.rectangle((2,1,5,48),fill=(250,250,252,255)); d.rectangle((86,1,89,48),fill=(250,250,252,255)); d.line((2,4,89,4),fill=(176,184,200,255)); d.line((5,5,5,48),fill=(176,184,200,255)); d.line((89,2,89,48),fill=(176,184,200,255))
save(im,'goal')

# ───── 3묶음: 냥펀치·타일 운석·로켓 발사·변기 물 내리기·UFO 납치 ─────
def blob(im,x,y,rx,ry,pal):   # 왼쪽 위에서 빛 받는 동그란 덩어리
    w,h=im.size; yy,xx=np.mgrid[0:h,0:w]; u,v=(xx-x)/rx,(yy-y)/ry; m=u*u+v*v<=1; l=-(u*.6+v*.75); a=np.zeros((h,w,4),np.uint8); a[m]=np.array(pal,np.uint8)[np.select([l>.45,l>-.35],[0,1],2)[m]]; im.alpha_composite(Image.fromarray(a))
CT=[hx(x) for x in ('ffd9a0','f5b060','d08038')]; WH=[hx(x) for x in ('ffffff','fdeedd','e6cdb8')]; PK=[hx(x) for x in ('ffc4cf','ff93aa','dc6684')]
# 고양이 앞발 (위에서 내려와요, 아래쪽이 발끝)
im,d=new(56,110); d.rectangle((13,0,42,84),fill=CT[1]); d.rectangle((13,0,18,84),fill=CT[0]); d.rectangle((37,0,42,84),fill=CT[2])
for y in (10,28,46): d.polygon([(13,y),(26,y+4),(13,y+8)],fill=hx('b8642a')); d.polygon([(42,y+6),(30,y+10),(42,y+14)],fill=hx('9c5222'))
blob(im,28,84,25,22,WH)
for x,y in ((10,94),(22,101),(34,101),(46,94)): blob(im,x,y,8.5,8,WH)
im=outline(im,hx('5a3420')); d=ImageDraw.Draw(im)
for x in (16,28,40): d.line((x,97,x,103),fill=hx('5a3420'))
save(im,'paw')
# 앞발 바닥 자국
im=Image.new('RGBA',(44,40)); blob(im,22,27,11,9,PK)
for x,y in ((6,15),(16,6),(28,6),(38,15)): blob(im,x,y,4.6,5.6,PK)
save(im,'pawpad')
# 2048 타일 (금빛), 불꼬리
im,d=new(52,52); d.rounded_rectangle((1,1,50,50),4,fill=hx('edc22e')); d.rounded_rectangle((1,1,50,5),3,fill=hx('ffe588')); d.rectangle((1,4,4,46),fill=hx('ffe07a')); d.rounded_rectangle((1,46,50,50),3,fill=hx('b98a12')); d.rectangle((47,5,50,47),fill=hx('cfa01c'))
FT={'2':['111','001','111','100','111'],'0':['111','101','101','101','111'],'4':['101','101','111','001','001'],'8':['111','101','111','101','111']}
for n,c in enumerate('2048'):
    for r_,row in enumerate(FT[c]):
        for q,b in enumerate(row):
            if b=='1': X=6+n*10+q*3; Y=18+r_*3; d.rectangle((X+1,Y+1,X+3,Y+3),fill=hx('a87c0c')); d.rectangle((X,Y,X+2,Y+2),fill=(255,255,255,255))
save(outline(im,hx('4a3006')),'tile')
# 로켓 (가운데 창에 사진이 들어가요)
R=[hx(x) for x in ('ffffff','eef2f8','c3cddc','8f9cb2')]; RD=[hx(x) for x in ('ff8a7a','e8433c','a82430')]
im,d=new(66,108); d.polygon([(14,58),(1,84),(1,96),(16,88)],fill=RD[1]); d.polygon([(51,58),(64,84),(64,96),(49,88)],fill=RD[2]); d.polygon([(14,58),(1,84),(3,84),(14,64)],fill=RD[0])
yy,xx=np.mgrid[0:108,0:66]; hw=np.where(yy<34,21*np.sqrt(np.clip((yy-1)/33,0,1)),21-np.clip(yy-74,0,99)*.28); u=(xx-32.5)/np.maximum(hw,.1); m=(np.abs(u)<=1)&(yy>1)&(yy<92); a=np.zeros((108,66,4),np.uint8); a[m]=np.array(R,np.uint8)[np.select([u<-.6,u<.25,u<.7],[0,1,2],3)[m]]; t=m&(yy<24); a[t]=np.array(RD,np.uint8)[np.select([u<-.4,u<.45],[0,1],2)[t]]; im.alpha_composite(Image.fromarray(a)); d=ImageDraw.Draw(im)
d.rectangle((13,78,52,81),fill=RD[1]); d.rectangle((44,78,52,81),fill=RD[2]); d.rectangle((22,92,43,97),fill=S[4]); d.rectangle((22,92,26,97),fill=S[2]); d.rectangle((38,92,43,97),fill=S[5]); d.polygon([(31,74),(34,74),(36,100),(29,100)],fill=RD[1])
d.ellipse((15,33,50,68),fill=S[4]); d.ellipse((16,34,49,67),fill=S[1]); a=np.array(im); a[np.hypot(xx-32.5,yy-50.5)<13.6]=0; save(outline(Image.fromarray(a)),'rocket')
# 변기: 뒤(물통·앉는 곳 안쪽)와 앞(그릇) 두 겹
P=[hx(x) for x in ('ffffff','eaf1f7','c4d2e0','93a5ba')]
im,d=new(74,78); d.rounded_rectangle((14,8,59,44),3,fill=P[1]); d.rectangle((14,12,18,42),fill=P[0]); d.rectangle((54,12,59,42),fill=P[2]); d.rounded_rectangle((11,2,62,10),2,fill=P[0]); d.rectangle((11,8,62,10),fill=P[2]); d.rectangle((19,17,27,20),fill=S[3]); d.rectangle((19,17,27,17),fill=S[1])
d.ellipse((2,36,71,62),fill=P[0]); d.ellipse((2,38,71,62),fill=P[2]); d.ellipse((3,36,70,60),fill=P[1]); d.ellipse((11,40,62,56),fill=hx('5f88a8')); d.ellipse((13,43,60,56),fill=hx('6fc8f0')); d.ellipse((18,45,46,51),fill=hx('a8e4fb')); save(outline(im),'wc-back')
im,d=new(74,78); d.polygon([(3,50),(70,50),(64,62),(52,70),(50,76),(23,76),(21,70),(9,62)],fill=P[1]); d.polygon([(3,50),(12,54),(18,64),(26,70),(27,76),(23,76),(21,70),(9,62)],fill=P[0]); d.polygon([(70,50),(60,55),(52,66),(46,76),(50,76),(52,70),(64,62)],fill=P[3])
a=np.array(im); yy,xx=np.mgrid[0:78,0:74]; a[((xx-36.5)/25.5)**2+((yy-48)/8.3)**2<1]=0; a[((xx-36.5)/34.5)**2+((yy-48)/12.5)**2>1]=np.where((yy[((xx-36.5)/34.5)**2+((yy-48)/12.5)**2>1]>56)[:,None],a[((xx-36.5)/34.5)**2+((yy-48)/12.5)**2>1],0)
im=Image.fromarray(a); d=ImageDraw.Draw(im); d.arc((3,36,70,60),8,172,fill=P[0],width=2); d.arc((11,39,62,56),4,176,fill=P[3],width=1); save(outline(im),'wc-front')
# UFO
U=[hx(x) for x in ('e8f4ff','aebfd6','7488a8','46546e')]
im,d=new(84,44); d.ellipse((24,2,59,34),fill=hx('4fc6d8')); d.ellipse((26,3,54,28),fill=hx('8ff0f4')); d.ellipse((28,6,34,13),fill=hx('e6ffff'))
G2=[hx(x) for x in ('c8ff9a','7be04a','46a02a')]; t=Image.new('RGBA',(84,44)); blob(t,41.5,15,8,8,G2); d2=ImageDraw.Draw(t); d2.ellipse((35,12,40,18),fill=(16,20,24,255)); d2.ellipse((43,12,48,18),fill=(16,20,24,255)); d2.point((37,13),fill=(255,255,255,255)); d2.point((45,13),fill=(255,255,255,255)); im.alpha_composite(t); d=ImageDraw.Draw(im)
d.ellipse((1,20,82,40),fill=U[2]); d.ellipse((1,18,82,36),fill=U[1]); d.ellipse((8,18,62,28),fill=U[0]); d.ellipse((14,19,69,29),fill=U[1]); d.ellipse((28,33,55,42),fill=U[3]); d.ellipse((31,35,52,41),fill=hx('d8ff8a'))
for x,y,c in ((9,27,'ffe34a'),(23,31,'ff6a8a'),(40,32,'ffe34a'),(57,31,'6affb0'),(71,27,'ffe34a')): d.rectangle((x,y,x+3,y+2),fill=hx(c)); d.point((x,y),fill=(255,255,255,255))
save(outline(im),'ufo')
im,d=new(64,64); C=[hx(x) for x in ('f6f8ff','b9c4da')]
d.ellipse((2,2,61,61),fill=hx('d8d4c4')); d.ellipse((4,4,54,54),fill=hx('f2eedc'))
for x,y,q in ((20,18,6),(42,26,5),(26,42,7),(46,46,4),(12,34,3)): d.ellipse((x-q,y-q,x+q,y+q),fill=hx('b8b29c')); d.ellipse((x-q+1,y-q+2,x+q,y+q),fill=hx('cfc9b4'))
save(outline(im,hx('5a5648')),'moon')

# ───── 4묶음: 라이더킥·지옥행·좀비 (패왕색·작아져서 커지기는 소품 없이 움직임만) ─────
# 차는 다리: 왼쪽 위가 몸, 오른쪽 아래가 발끝
im,d=new(58,58); BT=[hx(x) for x in ('7af0a0','2fb866','17703e')]; DK=[hx(x) for x in ('5a6478','343c4e','1e2432')]
d.polygon([(2,10),(12,1),(34,22),(23,33)],fill=DK[1]); d.polygon([(2,10),(6,6),(27,28),(23,33)],fill=DK[2]); d.polygon([(8,4),(12,1),(34,22),(31,25)],fill=DK[0])
d.polygon([(19,31),(32,18),(46,31),(56,44),(50,54),(40,56),(33,46)],fill=BT[1]); d.polygon([(19,31),(23,27),(38,43),(44,54),(40,56),(33,46)],fill=BT[2]); d.polygon([(29,21),(32,18),(46,31),(55,43),(52,44),(42,34)],fill=BT[0])
d.polygon([(17,30),(31,16),(35,20),(21,34)],fill=hx('ffd23a')); d.polygon([(17,30),(19,28),(23,32),(21,34)],fill=hx('b9861a')); d.polygon([(40,56),(50,54),(57,43),(57,48),(52,57),(42,57)],fill=hx('e8433c')); d.ellipse((35,31,42,38),fill=hx('ff5a4a')); d.point([(37,33),(38,33),(37,34)],fill=(255,255,255,255))
save(outline(im),'boot')
# 지옥 구멍 (뒤: 용암 낀 구멍, 앞: 아래쪽 바위 테두리)
RK=[hx(x) for x in ('8a5a4c','5c3a34','3a2224')]
def rim(d,f):
    n=22
    for k in range(n):
        a=2*np.pi*k/n
        if f and np.sin(a)<.12: continue
        x,y=44+38*np.cos(a),18+12*np.sin(a); q=5+(k*7%3); d.polygon([(x-q,y),(x-q*.3,y-q*.9),(x+q*.7,y-q*.6),(x+q,y+q*.3),(x+q*.2,y+q*.9),(x-q*.7,y+q*.6)],fill=RK[1]); d.polygon([(x-q,y),(x-q*.3,y-q*.9),(x+q*.7,y-q*.6),(x,y)],fill=RK[0]); d.polygon([(x+q,y+q*.3),(x+q*.2,y+q*.9),(x-q*.7,y+q*.6),(x,y+q*.3)],fill=RK[2])
im,d=new(88,38); rim(d,0); d.ellipse((7,6,80,31),fill=hx('4a0c10')); d.ellipse((10,9,77,31),fill=hx('a81c14')); d.ellipse((15,13,72,31),fill=hx('f0541c')); d.ellipse((23,17,64,30),fill=hx('ffb02e')); d.ellipse((33,20,54,28),fill=hx('fff0a0')); save(outline(im),'pit-back')
im,d=new(88,38); rim(d,1); save(outline(im),'pit-front')
# 지옥에서 올라온 손 (위로 뻗음)
HD=[hx(x) for x in ('ff7a5a','c8322a','7a1420')]
im,d=new(34,72); d.polygon([(10,30),(23,30),(26,71),(8,71)],fill=HD[1]); d.polygon([(10,30),(13,30),(12,71),(8,71)],fill=HD[0]); d.polygon([(20,30),(23,30),(26,71),(21,71)],fill=HD[2]); d.ellipse((6,20,27,40),fill=HD[1]); d.ellipse((6,20,16,36),fill=HD[0]); d.ellipse((9,22,26,40),fill=HD[1])
for a in (((7,28),(3,19),(5,10)),((13,24),(11,12),(13,4)),((19,24),(20,11),(19,3)),((25,27),(29,17),(27,8)),((26,34),(32,29),(31,21))):
    d.line(a,fill=HD[1],width=5); d.line([(x-1,y) for x,y in a],fill=HD[0],width=1); x,y=a[2]; d.polygon([(x-2,y+2),(x,y-3),(x+2,y+2)],fill=hx('f6e6c0'))
for y in (46,54,62): d.line((13,y,20,y+1),fill=HD[2])
save(outline(im),'hhand')
# 좀비 꼬마 두 걸음 (오른쪽을 봐요)
ZG=[hx(x) for x in ('c2e89a','8cc262','5a8a40')]
for f in (0,1):
    im,d=new(46,58); a,b=((13,24) if f==0 else (17,21)); d.rectangle((a,46,a+6,55-f*2),fill=hx('3a4668')); d.rectangle((b,46,b+6,53+f*2),fill=hx('4a5a86')); d.rectangle((a,54-f*2,a+8,56-f*2),fill=hx('2a2430')); d.rectangle((b,52+f*2,b+8,54+f*2),fill=hx('2a2430'))
    d.rectangle((13,30,30,46),fill=hx('8a5a7a')); d.rectangle((13,30,16,46),fill=hx('b07a9c')); d.polygon([(13,46),(16,49),(19,46),(22,50),(25,46),(28,49),(30,46)],fill=hx('8a5a7a')); d.rectangle((20,37,24,41),fill=ZG[2])
    y=31+f; d.rectangle((26,y,42,y+4),fill=ZG[1]); d.rectangle((26,y,42,y),fill=ZG[0]); d.rectangle((40,y-1,44,y+5),fill=ZG[1]); d.rectangle((24,y,29,y+5),fill=hx('8a5a7a'))
    t=Image.new('RGBA',im.size); blob(t,22,17,15,14,ZG); im.alpha_composite(t); d=ImageDraw.Draw(im); d.polygon([(9,10),(12,3),(16,6),(19,1),(23,5),(28,2),(31,8),(24,7),(18,9),(13,8)],fill=hx('3c4a2a'))
    d.ellipse((17,12,24,19),fill=(255,255,255,255)); d.ellipse((27,13,33,19),fill=(255,255,255,255)); d.rectangle((21,15,22,16),fill=OUT); d.rectangle((29,16,30,17),fill=hx('d8322a')); d.rectangle((20,23,33,28),fill=hx('4a1a24')); 
    for x in (21,25,30): d.rectangle((x,23,x+1,25),fill=hx('f6f0d8'))
    d.rectangle((23,27,24,28),fill=hx('f6f0d8')); d.line((11,14,15,20),fill=ZG[2]); d.line((10,18,14,16),fill=ZG[2]); save(outline(im),'zom%d'%f)
# 물린 뒤 얼굴에 붙는 것: 꿰맨 자국·이빨 자국, 앞으로 뻗은 팔
im,d=new(44,44); G1=hx('2c4a24')
d.line((4,9,17,13),fill=G1,width=1)
for x in (6,9,12,15): d.line((x,7+x//4,x-1,12+x//4),fill=G1)
for x,y in ((31,6),(34,4),(37,5),(39,8),(32,12),(35,13),(38,12)): d.rectangle((x,y,x+1,y+2),fill=hx('8a1420'))
d.line((33,15,33,20),fill=hx('8a1420')); d.line((37,15,37,24),fill=hx('b01c28'),width=2); d.line((26,38,38,34),fill=G1)
for x in (28,31,34): d.line((x,34-(x-28)//3,x+1,40-(x-28)//3),fill=G1)
save(im,'zface')
im,d=new(40,26)
for y in (3,14): d.rectangle((1,y,28,y+6),fill=ZG[1]); d.rectangle((1,y,28,y+1),fill=ZG[0]); d.rectangle((1,y+5,28,y+6),fill=ZG[2]); d.ellipse((25,y-2,37,y+8),fill=ZG[1]); d.rectangle((33,y+1,38,y+2),fill=ZG[0]); d.rectangle((33,y+5,37,y+6),fill=ZG[2])
save(outline(im),'zarm')

# ───── 5묶음: 빨간 복면·초콜릿·원펀치·지우개 (공간 절단은 소품 없이 움직임만) ─────
MR=[hx(x) for x in ('ff6a5a','d42a2e','8a1420')]; MB=[hx(x) for x in ('4a4654','26222c','14101a')]
def merc(up):   # 빨간 복면 용병. up 이면 한 손을 들어 인사
    im,d=new(50,62)
    for a,b in (((8,6),(20,30)),((41,6),(29,30))): d.line((a,b),fill=MB[1],width=4); d.line((a,(a[0]+(b[0]-a[0])//4,a[1]+6)),fill=hx('d8b04a'),width=4)
    d.rectangle((17,49,23,60),fill=MR[1]); d.rectangle((26,49,32,60),fill=MR[2]); d.rectangle((16,56,23,61),fill=MB[1]); d.rectangle((26,56,33,61),fill=MB[2])
    d.rectangle((15,31,34,49),fill=MR[1]); d.rectangle((15,31,18,49),fill=MR[0]); d.polygon([(20,31),(29,31),(27,49),(22,49)],fill=MB[1]); d.rectangle((15,45,34,48),fill=hx('8a6a42')); d.rectangle((22,44,27,49),fill=MB[2]); d.rectangle((23,45,26,48),fill=MR[1])
    d.rectangle((9,32,14,46),fill=MR[1]); d.rectangle((9,42,14,47),fill=MB[1])
    if up: d.rectangle((35,31,41,36),fill=MR[1]); d.rectangle((38,17,43,34),fill=MR[1]); d.rectangle((37,12,44,20),fill=MB[1]); d.rectangle((38,8,39,13),fill=MB[1]); d.rectangle((42,8,43,13),fill=MB[1])
    else: d.rectangle((35,32,40,46),fill=MR[2]); d.rectangle((35,42,40,47),fill=MB[1])
    t=Image.new('RGBA',im.size); blob(t,24.5,17,13,14,MR); im.alpha_composite(t); d=ImageDraw.Draw(im); d.ellipse((13,10,23,24),fill=MB[1]); d.ellipse((26,10,36,24),fill=MB[1]); d.polygon([(16,15),(22,17),(21,20),(17,19)],fill=(255,255,255,255)); d.polygon([(33,15),(27,17),(28,20),(32,19)],fill=(255,255,255,255)); d.line((24,4,24,9),fill=MR[2]); return outline(im)
save(merc(0),'merc0'); save(merc(1),'merc1')
im,d=new(20,76); d.polygon([(9,0),(13,6),(13,54),(7,54),(7,6)],fill=hx('dfe8f2')); d.rectangle((7,6,8,54),fill=(255,255,255,255)); d.rectangle((12,6,13,54),fill=hx('8fa0b8')); d.rectangle((3,54,16,57),fill=hx('d8b04a')); d.rectangle((7,58,12,75),fill=MB[1])
for y in (60,65,70): d.line((7,y,12,y+3),fill=MR[1])
save(outline(im),'katana')
im,d=new(34,24); d.rectangle((2,4,32,11),fill=MB[0]); d.rectangle((2,4,32,5),fill=hx('8a8698')); d.rectangle((2,10,32,11),fill=MB[2]); d.polygon([(5,11),(14,11),(12,23),(3,23)],fill=MB[1]); d.arc((13,9,21,17),0,180,fill=MB[1],width=2); d.rectangle((29,1,31,4),fill=MB[1]); save(outline(im),'gun')
im,d=new(18,16); d.polygon([(8,15),(0,7),(0,3),(3,0),(6,0),(8,3),(9,3),(11,0),(14,0),(17,3),(17,7),(9,15)],fill=hx('ff5a7a')); d.rectangle((3,3,5,5),fill=hx('ffd0da')); save(outline(im),'heart')
# 초콜릿 판 (사진 위에 겹쳐요) · 은박 껍질 · 녹은 초콜릿 줄기
CH=[hx(x) for x in ('c98450','8a4a28','4a2210')]
im,d=new(44,44); d.rectangle((0,0,43,43),fill=(*CH[1][:3],120))
for y in range(3):
    for x in range(3): X,Y=1+x*14,1+y*14; d.rectangle((X,Y,X+13,Y+13),outline=(*CH[2][:3],235)); d.line((X+1,Y+12,X+1,Y+1,X+12,Y+1),fill=(*CH[0][:3],235))
save(im,'chgrid')
im,d=new(56,26); FO=[hx(x) for x in ('ffffff','cfd6e2','8d97aa')]; d.polygon([(2,24),(0,12),(6,8),(12,13),(18,6),(25,12),(32,5),(39,12),(46,7),(54,13),(53,24)],fill=FO[1])
for a in ((6,8),(18,6),(32,5),(46,7)): d.polygon([a,(a[0]-5,a[1]+8),(a[0]+1,a[1]+14)],fill=FO[0]); d.polygon([a,(a[0]+6,a[1]+7),(a[0]+2,a[1]+15)],fill=FO[2])
d.rectangle((2,19,53,25),fill=hx('c8322a')); d.rectangle((2,19,53,20),fill=hx('ff7a5a')); d.rectangle((14,21,41,23),fill=hx('ffd23a')); d.rectangle((9,14,16,18),fill=CH[1]); d.rectangle((36,15,41,18),fill=CH[1]); save(outline(im),'foil')
# 빨간 장갑 주먹 (오른쪽을 쳐요)
GL=[hx(x) for x in ('ff7a5a','e0342c','961a1e')]
im,d=new(64,40); d.rectangle((0,11,24,29),fill=hx('ffe08a')); d.rectangle((0,11,24,14),fill=hx('fff4c4')); d.rectangle((0,26,24,29),fill=hx('d0a03a')); d.rectangle((20,8,30,32),fill=GL[1]); d.rectangle((20,8,23,32),fill=GL[0]); d.rounded_rectangle((28,4,62,36),7,fill=GL[1]); d.rounded_rectangle((29,4,60,11),4,fill=GL[0]); d.rounded_rectangle((29,29,60,36),4,fill=GL[2])
for y in (12,20,28): d.line((46,y,62,y),fill=GL[2])
d.rounded_rectangle((32,16,48,27),4,fill=GL[0]); d.rounded_rectangle((33,18,48,28),4,fill=GL[1]); d.line((33,28,47,28),fill=GL[2]); save(outline(im),'fist')
# 지우개 · 구겨진 종이
im,d=new(54,34); d.polygon([(2,12),(12,2),(52,2),(42,12)],fill=(255,255,255,255)); d.polygon([(42,12),(52,2),(52,22),(42,32)],fill=hx('b8c0d0')); d.rectangle((2,12,42,32),fill=hx('eef1f6')); d.polygon([(16,12),(26,2),(52,2),(42,12)],fill=hx('5a9af0')); d.polygon([(42,12),(52,2),(52,22),(42,32)],fill=hx('1f4a94')); d.rectangle((16,12,42,32),fill=hx('2f6ad0')); d.rectangle((16,18,42,20),fill=(255,255,255,255)); d.rectangle((16,24,42,26),fill=hx('1f2a3a')); d.rectangle((2,28,15,32),fill=hx('a8a4b0')); d.rectangle((2,12,4,27),fill=(255,255,255,255)); save(outline(im),'eraser')
im,d=new(40,38); t=Image.new('RGBA',im.size); blob(t,20,19,18,17,[hx(x) for x in ('ffffff','ece6da','bdb4a4')]); im.alpha_composite(t); d=ImageDraw.Draw(im)
for a in ((8,10,18,16),(18,16,14,26),(18,16,30,9),(30,9,33,20),(18,16,27,24),(27,24,22,34),(27,24,35,26),(14,26,6,24)): d.line(a,fill=hx('9a917f')); d.line((a[0],a[1]-1,a[2],a[3]-1),fill=(255,255,255,255))
save(outline(im),'wad')

# ───── 6묶음: 무한성·몬스터 캡슐·인형뽑기·총알 세례·엄마 등짝 스매싱 ─────
# 바닥 미닫이문: 위에서 비스듬히 본 네모 구멍(안쪽은 등불 켜진 방이 끝없이), 문 한 짝, 앞쪽 문틀
TR=lambda k,w=78,h=34:[(w/2-(w/2-9)*(1-k)+0,h/2-(h/2-1)*(1-k)),(w/2+(w/2-9)*(1-k),h/2-(h/2-1)*(1-k)),(w/2+(w/2-1)*(1-k),h/2+(h/2-1)*(1-k)),(w/2-(w/2-1)*(1-k),h/2+(h/2-1)*(1-k))]
im,d=new(78,34); d.polygon(TR(0),fill=hx('3a1c10')); d.polygon(TR(.07),fill=hx('a8622a'))
for i,(k,c) in enumerate(((.12,'2a1238'),(.16,'e89a3a'),(.3,'5a2a1a'),(.34,'c8742a'),(.48,'3a1636'),(.52,'9a4a2a'),(.66,'241030'),(.72,'ffd88a'),(.84,'fff4cc'))): d.polygon(TR(k),fill=hx(c))
for a,b in zip(TR(.1),TR(.7)): d.line((a,b),fill=hx('3a1c10'),width=1)
for q in (.25,.5,.75):
    for i in (0,2): A,B=TR(.16),TR(.48); m=lambda P:(P[i][0]+(P[(i+1)%4][0]-P[i][0])*q,P[i][1]+(P[(i+1)%4][1]-P[i][1])*q); d.line((m(A),m(B)),fill=hx('5a2a1a'))
save(im,'if-hole')
im,d=new(40,34); d.rectangle((0,0,39,33),fill=hx('7a4020')); d.rectangle((2,3,37,30),fill=hx('f6e8c8')); d.rectangle((2,3,37,5),fill=hx('fffaf0'))
for x in (10,19,28): d.line((x,3,x,30),fill=hx('a8622a'))
for y in (11,20): d.line((2,y,37,y),fill=hx('a8622a'))
d.rectangle((0,0,39,1),fill=hx('a8622a')); save(im,'if-door')
im,d=new(82,6); d.rectangle((0,0,81,5),fill=hx('8a4a24')); d.rectangle((0,0,81,1),fill=hx('d08a48')); d.rectangle((0,5,81,5),fill=hx('3a1c10'))
for x in (6,40,74): d.rectangle((x,2,x+1,3),fill=hx('ffd88a'))
save(outline(im),'if-sill')
# 비파와 술대(타는 채)
im,d=new(34,72); d.rectangle((14,4,19,34),fill=hx('5a2a1a')); d.rectangle((14,4,15,34),fill=hx('8a4a2a')); d.polygon([(13,0),(20,0),(23,7),(11,7)],fill=hx('3a1c10'))
for y in (3,6): d.line((8,y,12,y),fill=hx('e0b060')); d.line((21,y,25,y),fill=hx('e0b060'))
d.ellipse((2,32,31,70),fill=hx('a8502a')); d.polygon([(14,26),(19,26),(29,46),(4,46)],fill=hx('a8502a')); d.ellipse((4,36,22,66),fill=hx('d07a3e')); d.ellipse((8,38,29,67),fill=hx('b85e30')); d.rectangle((5,48,28,53),fill=hx('2a1420')); d.rectangle((5,48,28,48),fill=hx('e0b060')); d.rectangle((11,61,22,63),fill=hx('3a1c10'))
for x in (14,16,18): d.line((x,8,x,61),fill=hx('fff0c8'))
save(outline(im),'if-biwa')
im,d=new(26,20); d.polygon([(10,8),(25,1),(25,18),(10,11)],fill=hx('f6e8c8')); d.polygon([(10,8),(25,1),(25,4),(10,9)],fill=(255,255,255,255)); d.rectangle((1,8,11,11),fill=hx('c8a060')); save(outline(im),'if-pick')
# 몬스터 캡슐: 알약처럼 길쭉한 민트·크림 캡슐, 고양이 귀와 별 (열리면 좌우로 갈라져요)
CA=[hx(x) for x in ('b8fff0','4ecdb8','2a8a86')]; CB=[hx(x) for x in ('ffffff','fbe8c6','d0a878')]
def capsule(part,lit=0):
    im,d=new(50,36)
    def half(x0,x1,C,r):
        d.rounded_rectangle((3,8,46,34),13,fill=C[1]); d.rounded_rectangle((6,9,43,15),4,fill=C[0]); d.rounded_rectangle((6,29,43,34),4,fill=C[2])
        a=np.array(im); a[:,:x0]=0; a[:,x1:]=0; return Image.fromarray(a)
    L=half(0,25,CA,0); im,d=new(50,36); R=half(25,50,CB,0); im,d=new(50,36)
    if part!='r': d.polygon([(8,12),(9,2),(18,9)],fill=CA[1]); d.polygon([(10,10),(11,5),(15,9)],fill=hx('ff9ab0')); im.alpha_composite(L)
    if part!='l':
        d=ImageDraw.Draw(im); d.polygon([(41,12),(40,2),(31,9)],fill=CB[1]); d.polygon([(39,10),(38,5),(34,9)],fill=hx('ff9ab0')); im.alpha_composite(R)
    d=ImageDraw.Draw(im)
    if part=='': 
        d.line((25,9,25,34),fill=hx('3a5a5a')); y=21; P=[(25+(7.5 if i%2==0 else 3.4)*np.sin(i*np.pi/5),y-(7.5 if i%2==0 else 3.4)*np.cos(i*np.pi/5)) for i in range(10)]; d.polygon(P,fill=hx('ffe34a' if lit else 'f0a83a'),outline=hx('7a4a10'))
        if lit: d.rectangle((24,18,25,19),fill=(255,255,255,255))
    else: x=23 if part=='l' else 26; d.rectangle((x,12,x+1,31),fill=hx('fff8c0'))
    for x in (11,14) if part!='r' else (): d.point((x,25),fill=CA[2])
    return outline(im)
save(capsule(''),'cp'); save(capsule('',1),'cp-on'); save(capsule('l'),'cp-l'); save(capsule('r'),'cp-r')
# 인형뽑기 집게(벌림·오므림)와 배출구
for f in (0,1):
    im,d=new(64,66); d.rectangle((27,0,36,8),fill=S[3]); d.rectangle((27,0,29,8),fill=S[1]); d.rounded_rectangle((18,7,45,22),5,fill=hx('ff5a8a')); d.rounded_rectangle((20,8,43,12),3,fill=hx('ffb0c8')); d.rectangle((18,18,45,20),fill=hx('b02a5a')); d.ellipse((29,11,34,16),fill=hx('ffe34a')); d.rectangle((24,22,39,27),fill=S[4]); d.rectangle((24,22,39,23),fill=S[2])
    for s in (-1,1):
        P=((8,25),(25,36),(29,52),(22,61)) if f==0 else ((8,25),(25,33),(26,50),(14,62)); P=[(31.5+s*x,y) for x,y in P]; d.line(P,fill=S[3],width=5); d.line([(x-1,y-1) for x,y in P],fill=S[1],width=2); x,y=P[1]; d.ellipse((x-3,y-3,x+3,y+3),fill=S[4]); d.point((x-1,y-1),fill=S[0])
    save(outline(im),'cl-claw%d'%f)
im,d=new(72,44); d.rectangle((2,8,69,42),fill=hx('7a5ad0')); d.rectangle((2,8,5,42),fill=hx('b8a0ff')); d.rectangle((66,8,69,42),fill=hx('4a3090')); d.rectangle((0,4,71,10),fill=hx('ffd45a')); d.rectangle((0,4,71,5),fill=hx('fff3b8')); d.rectangle((0,10,71,10),fill=hx('b06a14')); d.rectangle((14,17,57,35),fill=hx('1c1430')); d.rectangle((16,19,55,34),fill=hx('4a4668')); d.rectangle((16,19,55,20),fill=hx('8a86b0'))
for x in (24,34,44): d.polygon([(x,24),(x+5,24),(x+2.5,29)],fill=hx('ffe34a'))
for x in range(6,68,8): d.rectangle((x,38,x+2,40),fill=hx('ffe34a' if x%16==6 else 'ff8ab0'))
save(outline(im),'cl-front')
im,d=new(72,12); d.rectangle((0,2,71,11),fill=hx('e6a022')); d.rectangle((0,2,71,3),fill=hx('ffe99a')); d.rectangle((6,5,65,11),fill=hx('1c1430')); save(outline(im),'cl-back')
# 총 여러 자루 (모두 오른쪽을 겨눠요). 권총은 5묶음의 'gun' 을 같이 써요
GM=[hx(x) for x in ('a8a6b8','5c5a6c','34323f','1c1a24')]
im,d=new(48,30); d.rectangle((6,8,38,16),fill=hx('3ac8f0')); d.rectangle((6,8,38,9),fill=hx('c0f4ff')); d.rectangle((6,15,38,16),fill=hx('1a7ab0')); d.rectangle((38,10,44,13),fill=hx('ff8a2e')); d.polygon([(9,16),(18,16),(15,29),(6,29)],fill=hx('ff8a2e')); d.rectangle((13,1,28,8),fill=hx('ffe34a')); d.rectangle((15,3,26,7),fill=hx('8ae4ff')); d.arc((17,14,26,22),0,180,fill=hx('1a7ab0'),width=2); save(outline(im),'gn-water')
im,d=new(74,24); d.rectangle((24,5,72,8),fill=GM[1]); d.rectangle((24,5,72,5),fill=GM[0]); d.rectangle((24,10,66,12),fill=GM[2]); d.rectangle((40,9,58,14),fill=W[2]); d.rectangle((40,9,58,10),fill=W[0])
for x in (44,48,52): d.line((x,11,x,14),fill=W[4])
d.rectangle((18,4,34,13),fill=GM[2]); d.rectangle((18,4,34,5),fill=GM[0]); d.polygon([(19,6),(19,13),(2,22),(0,12)],fill=W[2]); d.line((18,6,1,12),fill=W[0],width=2); d.arc((20,11,29,19),0,180,fill=GM[1],width=2); save(outline(im),'gn-shot')
im,d=new(78,36); d.rectangle((20,8,54,17),fill=GM[1]); d.rectangle((20,8,54,9),fill=GM[0]); d.rectangle((20,16,54,17),fill=GM[3]); d.rectangle((54,10,76,13),fill=GM[2]); d.rectangle((54,10,76,10),fill=GM[0]); d.rectangle((70,8,74,15),fill=GM[1]); d.polygon([(20,9),(20,17),(3,21),(1,9)],fill=hx('6a7a42')); d.rectangle((2,9,19,10),fill=hx('a8b870')); d.polygon([(24,18),(31,18),(28,29),(21,29)],fill=hx('4a5630')); d.polygon([(38,18),(47,18),(52,33),(43,35)],fill=GM[2]); d.line((40,19,45,33),fill=GM[0]); d.rectangle((28,3,42,6),fill=GM[2]); d.rectangle((41,2,43,7),fill=hx('ff5a4a')); save(outline(im),'gn-mg')
for f in (0,1):   # 개틀링: 총열이 도는 두 장
    im,d=new(84,40); d.rounded_rectangle((8,8,36,28),5,fill=GM[1]); d.rectangle((11,9,33,11),fill=GM[0]); d.rectangle((10,25,34,28),fill=GM[3]); d.rectangle((14,2,28,5),fill=GM[2]); d.rectangle((14,5,16,8),fill=GM[2]); d.rectangle((26,5,28,8),fill=GM[2])
    for i,y in enumerate((10,14,18,22)): c=GM[(i+f)%3]; d.rectangle((36,y,81,y+2),fill=c); d.line((36,y,81,y),fill=GM[(i+f)%2])
    for x in (44,72): d.rectangle((x,8,x+4,26),fill=hx('d8a03a')); d.rectangle((x,8,x+4,9),fill=hx('ffe08a'))
    d.rectangle((14,28,30,38),fill=hx('6a7a42')); d.rectangle((14,28,30,29),fill=hx('a8b870'))
    for x in (17,21,25): d.rectangle((x,31,x+1,36),fill=hx('ffd45a'))
    save(outline(im),'gn-gat%d'%f)
im,d=new(90,34); d.rectangle((8,6,80,19),fill=hx('5a7a3a')); d.rectangle((8,6,80,8),fill=hx('a0c070')); d.rectangle((8,17,80,19),fill=hx('34481e')); d.polygon([(80,6),(88,2),(88,23),(80,19)],fill=hx('5a7a3a')); d.rectangle((87,3,88,22),fill=hx('1c2410')); d.polygon([(8,6),(1,3),(1,22),(8,19)],fill=hx('44602a')); d.rectangle((30,6,34,19),fill=hx('ffd45a')); d.rectangle((62,6,64,19),fill=hx('ffd45a')); d.polygon([(38,20),(45,20),(43,32),(36,32)],fill=W[3]); d.rectangle((54,20,58,29),fill=W[3]); d.rectangle((44,0,54,4),fill=GM[2]); d.rectangle((48,4,50,6),fill=GM[3]); save(outline(im),'gn-baz')
im,d=new(36,18); d.polygon([(22,3),(34,8),(34,9),(22,14)],fill=hx('e8402e')); d.rectangle((8,3,22,14),fill=hx('7a8a5a')); d.rectangle((8,3,22,5),fill=hx('c0d09a')); d.rectangle((18,3,19,14),fill=hx('ffd45a')); d.polygon([(8,3),(1,0),(3,8),(1,17),(8,14)],fill=GM[1]); save(outline(im),'gn-shell')
im,d=new(12,12); d.ellipse((1,1,10,10),fill=hx('d8d4e4')); d.ellipse((2,2,9,9),fill=hx('5a5464')); d.ellipse((3,3,8,8),fill=hx('0c080e'))
for a in ((0,0),(11,2),(1,11),(10,10)): d.point(a,fill=hx('5a5464'))
save(im,'gn-hole')
# 엄마: 뽀글머리·앞치마·고무장갑 (0 = 허리에 손, 1 = 팔 번쩍). 왼쪽을 봐요 → 코드에서 뒤집어요
HR=[hx(x) for x in ('8a5a4a','5a3226','381c16')]; SK=[hx(x) for x in ('ffe6cc','f6c8a0','d09068')]; RG=[hx(x) for x in ('ffb0c4','f0608a','b02c5a')]
def mom(f):
    im,d=new(62,78); ox=8
    d.rectangle((ox+15,62,ox+21,73),fill=SK[1]); d.rectangle((ox+27,62,ox+33,73),fill=SK[2]); d.rectangle((ox+12,72,ox+22,76),fill=hx('3a9ad8')); d.rectangle((ox+25,72,ox+34,76),fill=hx('2670a8'))
    d.polygon([(ox+13,38),(ox+34,38),(ox+38,65),(ox+9,65)],fill=hx('8a6ac8')); d.polygon([(ox+13,38),(ox+17,38),(ox+13,65),(ox+9,65)],fill=hx('b49aea'))
    for x,y in ((15,60),(36,56),(35,62),(13,54)): d.rectangle((ox+x,y,ox+x+1,y+1),fill=hx('ffe08a'))
    d.polygon([(ox+16,42),(ox+30,42),(ox+32,62),(ox+13,62)],fill=hx('fff4dc')); d.rectangle((ox+13,48,ox+33,49),fill=hx('e0c89a')); d.rectangle((ox+18,52,ox+27,58),fill=hx('ffb0a0')); d.rectangle((ox+18,52,ox+27,52),fill=hx('e07a6a'))
    if f==0:
        d.line((ox+14,41,ox+4,49,ox+12,55),fill=hx('8a6ac8'),width=5); d.line((ox+34,41,ox+44,49,ox+36,55),fill=hx('6a4aa4'),width=5)
        for x in (12,36): d.ellipse((ox+x-4,51,ox+x+4,59),fill=RG[1]); d.rectangle((ox+x-3,52,ox+x,53),fill=RG[0])
    else:
        d.line((ox+14,41,ox+4,49,ox+12,55),fill=hx('8a6ac8'),width=5); d.ellipse((ox+8,51,ox+16,59),fill=RG[1])
        d.line((ox+34,42,ox+44,30,ox+46,18),fill=hx('6a4aa4'),width=6); d.rectangle((ox+42,13,ox+50,22),fill=RG[1]); d.rectangle((ox+41,20,ox+51,23),fill=RG[2])
        for i in range(4): d.rectangle((ox+41+i*3,3+abs(i-1)*2,ox+42+i*3,14),fill=RG[1]); d.point((ox+41+i*3,4+abs(i-1)*2),fill=RG[0])
    for x,y,r in ((10,14,8),(18,11,9),(28,10,9),(37,13,8),(39,22,7),(36,30,6),(9,23,7),(13,31,5)):
        d.ellipse((ox+x-r,y-r,ox+x+r,y+r),fill=HR[1]); d.arc((ox+x-r+2,y-r+2,ox+x+r-3,y+r-3),170,300,fill=HR[0],width=1); d.arc((ox+x-r+1,y-r+1,ox+x+r-1,y+r-1),20,100,fill=HR[2])
    d.rounded_rectangle((ox+10,14,ox+34,37),9,fill=SK[1]); d.rectangle((ox+13,16,ox+18,20),fill=SK[0]); d.rounded_rectangle((ox+13,33,ox+31,37),3,fill=SK[2])
    for x,r in ((12,5),(21,5),(30,5)): d.ellipse((ox+x-r,11-r+2,ox+x+r,11+r+2),fill=HR[1]); d.arc((ox+x-r+1,14-r,ox+x+r-2,10+r),170,300,fill=HR[0])
    d.line((ox+12,20,ox+18,23),fill=HR[2],width=2); d.line((ox+29,20,ox+24,23),fill=HR[2],width=2)
    d.rectangle((ox+15,24,ox+17,27),fill=OUT); d.rectangle((ox+25,24,ox+27,27),fill=OUT); d.rectangle((ox+11,28,ox+14,30),fill=hx('ff9a8a')); d.rectangle((ox+28,28,ox+31,30),fill=hx('ff9a8a'))
    if f: d.rectangle((ox+17,29,ox+25,35),fill=hx('7a1a24')); d.rectangle((ox+18,29,ox+24,30),fill=(255,255,255,255)); d.rectangle((ox+19,33,ox+23,35),fill=hx('ff7a7a'))
    else: d.line((ox+18,32,ox+20,30,ox+23,30,ox+25,32),fill=hx('7a1a24'),width=2)
    return outline(im)
save(mom(0),'mm-mom0'); save(mom(1),'mm-mom1')
# 고무장갑 손바닥(크게)과 빨간 손자국
def palm(C,w=46,h=60,cuff=True):
    im,d=new(w,h); F=[((10,28),(6,12),3.6),((18,24),(16,5),3.8),((26,24),(27,5),3.8),((34,27),(37,11),3.4),((11,40),(2,31),3.8)]
    def bl(a,b,r,c,o=0):
        for k in range(41): q=k/40; x,y=a[0]+(b[0]-a[0])*q+o,a[1]+(b[1]-a[1])*q+o; d.ellipse((x-r,y-r,x+r,y+r),fill=c)
    d.rounded_rectangle((7,23,37,48),8,fill=C[1]); [bl(a,b,r,C[1]) for a,b,r in F]
    if cuff: [bl((a[0]-1,a[1]),(b[0]-1,b[1]),r-2.4,C[0]) for a,b,r in F]; d.rounded_rectangle((11,27,31,33),3,fill=C[0]); d.rounded_rectangle((10,42,35,48),4,fill=C[2]); d.rectangle((11,47,34,57),fill=C[1]); d.rectangle((9,54,36,59),fill=C[2]); d.rectangle((9,54,36,55),fill=C[0]); return outline(im)
    return im
save(palm(RG),'mm-hand')
im=palm([hx('e02038')]*3,cuff=False).resize((34,44),0); a=np.array(im); a[...,3]=a[...,3]*.72; save(Image.fromarray(a.astype(np.uint8)),'mm-print')
im,d=new(8,12); d.polygon([(3,0),(4,0),(7,7),(5,11),(2,11),(0,7)],fill=hx('6fc8f0')); d.rectangle((2,6,3,8),fill=(255,255,255,255)); save(outline(im),'mm-tear')

# 고르는 칸 아이콘 (96px). 망치 아이콘(ic-hammer)은 app.js 의 HAMMER 그림이라 여기서 안 만들어요
def icon(n,im):
    c=Image.new('RGBA',(96,96),(0,0,0,0)); s=min(92/im.width,92/im.height); im=im.resize((round(im.width*s),round(im.height*s)),0 if s>=1 else Image.LANCZOS); c.alpha_composite(im,((96-im.width)//2,(96-im.height)//2)); save(c,'ic-'+n)
t=Image.new('RGBA',(78,112)); t.alpha_composite(SP['gl-frame']); t.alpha_composite(SP['gl-blade'],(12,40)); icon('guillotine',t)
icon('snap',SP['sn-hand0']); icon('blackhole',SP['bh'].crop((0,0,96,96)))
t=Image.new('RGBA',(78,112)); ImageDraw.Draw(t).polygon([(9,40),(56,40),(53,74),(12,74)],fill=(240,140,70,235)); t.alpha_composite(SP['bl-jar'],(0,12)); t.alpha_composite(SP['bl-base'],(0,76)); t.alpha_composite(SP['bl-lid'],(2,3)); icon('blender',t)
t=Image.new('RGBA',(48,48)); d=ImageDraw.Draw(t)
for b,c in (((11,6,36,31),OUT),((12,7,35,30),hx('ffd45a')),((14,9,33,28),hx('4a3c5a')),((18,16,20,19),hx('fff0dc')),((27,16,29,19),hx('fff0dc')),((20,23,27,24),hx('fff0dc')),((3,33,44,38),OUT),((4,34,43,37),hx('e85a3c')),((4,34,43,34),hx('ffaa6e'))): d.rectangle(b,fill=c)
p=SP['puff1'].resize((16,13),0); t.alpha_composite(p,(0,33)); t.alpha_composite(p,(32,33)); s=SP['star'].resize((9,9),0); t.alpha_composite(s,(1,10)); t.alpha_composite(s,(38,8)); icon('stomp',t)
t=Image.new('RGBA',(56,72)); t.alpha_composite(SP['fire'].crop((0,0,56,64)),(0,0)); t.alpha_composite(SP['log'].crop((2,0,58,22)),(0,50)); icon('burn',t)
t=Image.new('RGBA',(54,64)); ImageDraw.Draw(t).rectangle((14,20,38,48),fill=hx('4a3c5a')); ImageDraw.Draw(t).rectangle((19,29,22,34),fill=hx('fff0dc')); ImageDraw.Draw(t).rectangle((30,29,33,34),fill=hx('fff0dc')); t.alpha_composite(SP['ice'],(0,6)); icon('freeze',t)
t=Image.new('RGBA',(64,70)); t.alpha_composite(SP['cloud'],(0,0)); ImageDraw.Draw(t).polygon([(34,32),(22,50),(31,50),(26,68),(44,45),(35,45),(42,32)],fill=hx('ffe34a'),outline=OUT); icon('shock',t)
t=Image.new('RGBA',(64,48)); d=ImageDraw.Draw(t)
for x,c in ((20,'ffd45a'),(42,'e85a3c')): d.rectangle((x-1,13,x+20,34),fill=OUT); d.rectangle((x,14,x+19,33),fill=hx(c)); d.rectangle((x+2,16,x+17,31),fill=hx('4a3c5a')); d.rectangle((x+5,21,x+6,24),fill=hx('fff0dc')); d.rectangle((x+13,21,x+14,24),fill=hx('fff0dc'))
for y,x in ((17,3),(23,0),(29,5)): d.rectangle((x,y,16,y+1),fill=hx('fff3c8'))
t.alpha_composite(SP['star'],(35,2)); icon('bump',t)
t=Image.new('RGBA',(46,46)); ImageDraw.Draw(t).ellipse((7,7,38,38),fill=hx('4a3c5a')); ImageDraw.Draw(t).rectangle((17,19,19,24),fill=hx('fff0dc')); ImageDraw.Draw(t).rectangle((26,19,28,24),fill=hx('fff0dc')); t.alpha_composite(SP['ball']); icon('soccer',t)
t=Image.new('RGBA',(56,58)); t.alpha_composite(SP['paw'].crop((0,52,56,110)),(0,0)); icon('paw',t)
t=Image.new('RGBA',(66,66)); t.alpha_composite(SP['fire'].crop((0,0,56,64)).rotate(-45,expand=False,resample=0),(10,-0)); t.alpha_composite(SP['tile'].resize((42,42),Image.LANCZOS),(2,22)); icon('meteor',t)
t=Image.new('RGBA',(66,108)); d=ImageDraw.Draw(t); d.ellipse((17,35,48,66),fill=hx('4a3c5a')); d.rectangle((26,47,28,52),fill=hx('fff0dc')); d.rectangle((37,47,39,52),fill=hx('fff0dc')); t.alpha_composite(SP['rocket']); icon('rocket',t)
t=Image.new('RGBA',(74,78)); t.alpha_composite(SP['wc-back']); t.alpha_composite(SP['wc-front']); icon('flush',t)
t=Image.new('RGBA',(84,84)); ImageDraw.Draw(t).polygon([(31,40),(52,40),(68,83),(15,83)],fill=(216,255,138,150)); t.alpha_composite(SP['ufo'],(0,0)); d=ImageDraw.Draw(t); d.rectangle((32,56,51,75),fill=OUT); d.rectangle((33,57,50,74),fill=hx('4a3c5a')); d.rectangle((38,63,39,67),fill=hx('fff0dc')); d.rectangle((45,63,46,67),fill=hx('fff0dc')); icon('ufo',t)
def face(c='4a3c5a',e='fff0dc',b='f0b95a',q=30): t=Image.new('RGBA',(q,q)); d=ImageDraw.Draw(t); d.rectangle((0,0,q-1,q-1),fill=hx(b)); d.rectangle((2,2,q-3,q-3),fill=hx(c)); d.rectangle((q//3-1,q//2-3,q//3+1,q//2+2),fill=hx(e)); d.rectangle((q*2//3-1,q//2-3,q*2//3+1,q//2+2),fill=hx(e)); return t
def bolts(d,L,c,w):
    for a in L: d.line(a,fill=hx(c),width=w)
t=Image.new('RGBA',(66,66)); d=ImageDraw.Draw(t); d.ellipse((3,3,62,62),outline=hx('b01c48'),width=3); d.ellipse((9,9,56,56),outline=hx('5a1030'),width=2); t.alpha_composite(face(q=28),(19,19)); d=ImageDraw.Draw(t); B4=(((4,8),(14,14),(11,20),(20,24)),((62,6),(52,15),(56,21),(46,24)),((5,58),(13,49),(10,44),(20,42)),((61,60),(52,50),(56,44),(46,42))); bolts(d,B4,'ff3a5a',5); bolts(d,B4,'140810',2); icon('haki',t)
t=Image.new('RGBA',(66,66)); d=ImageDraw.Draw(t); [d.line((x,y,x+12,y+12),fill=hx('7af0a0'),width=2) for x,y in ((2,22),(22,2),(1,36))]; t.alpha_composite(SP['boot'].resize((46,46),0),(20,20)); t.alpha_composite(face(q=26),(8,8)); icon('kick',t)
t=Image.new('RGBA',(66,66)); d=ImageDraw.Draw(t); [d.polygon([(33+30*np.cos(a),33+30*np.sin(a)),(33+20*np.cos(a+.16),33+20*np.sin(a+.16)),(33+20*np.cos(a-.16),33+20*np.sin(a-.16))],fill=hx('ffe27a')) for a in np.arange(0,6.28,.785)]; t.alpha_composite(face(c='7a3a34',b='c9a98a',q=38),(14,14)); t.alpha_composite(face(q=16),(25,31)); icon('shrink',t)
t=Image.new('RGBA',(88,74)); t.alpha_composite(SP['pit-back'],(0,36)); t.alpha_composite(face(q=30),(29,24)); t.alpha_composite(SP['hhand'].crop((0,0,34,56)),(4,12)); t.alpha_composite(SP['hhand'].crop((0,0,34,56)).transpose(Image.FLIP_LEFT_RIGHT),(50,12)); t.alpha_composite(SP['pit-front'],(0,36)); icon('hell',t)
icon('zombie',SP['zom0'])
t=Image.new('RGBA',(50,62)); t.alpha_composite(SP['merc1']); icon('merc',t)
t=Image.new('RGBA',(50,50)); t.alpha_composite(face(c='7a4224',e='4e2614',b='a8663c',q=44),(3,3)); t.alpha_composite(SP['chgrid'],(3,3)); a=np.array(t); yy,xx=np.mgrid[0:50,0:50]
for x,y in ((48,4),(42,-1),(50,13)): a[np.hypot(xx-x,yy-y)<9]=0
icon('choco',outline(Image.fromarray(a)))
t=Image.new('RGBA',(66,66)); d=ImageDraw.Draw(t); [d.polygon([(33+33*np.cos(a),33+33*np.sin(a)),(33+20*np.cos(a+.1),33+20*np.sin(a+.1)),(33+20*np.cos(a-.1),33+20*np.sin(a-.1))],fill=hx('ffe27a')) for a in np.arange(0,6.28,.449)]; t.alpha_composite(SP['fist'],(1,13)); icon('punch',t)
t=Image.new('RGBA',(66,66)); f=face(q=44); a=np.array(f); yy,xx=np.mgrid[0:44,0:44]; m=xx*.8+yy>40; A,B=a.copy(),a.copy(); A[m]=0; B[~m]=0; ImageDraw.Draw(t).polygon([(2,60),(62,8),(64,12),(8,64)],fill=hx('7a3aff')); t.alpha_composite(Image.fromarray(A),(7,5)); t.alpha_composite(Image.fromarray(B),(15,17)); ImageDraw.Draw(t).line((1,62,65,8),fill=(255,255,255,255),width=2); icon('cutspace',t)
t=Image.new('RGBA',(66,66)); f=np.array(face(q=44)); yy,xx=np.mgrid[0:44,0:44]; f[(yy<20+3*np.sin(xx*.9))]=(f[(yy<20+3*np.sin(xx*.9))]*np.array([1,1,1,.22])).astype(np.uint8); t.alpha_composite(Image.fromarray(f),(4,18)); t.alpha_composite(SP['eraser'],(11,8)); icon('eraser',t)
t=Image.new('RGBA',(78,78)); t.alpha_composite(SP['if-hole'].resize((78,44),0),(0,32)); t.alpha_composite(face(q=34),(22,16)); ImageDraw.Draw(t).rectangle((0,72,77,77),fill=hx('8a4a24')); ImageDraw.Draw(t).rectangle((0,72,77,73),fill=hx('d08a48')); d=ImageDraw.Draw(t); [d.line((x,2,x,14),fill=hx('ffe0a0'),width=2) for x in (26,38,50)]; icon('infinity',t)
icon('capsule',SP['cp-on'])
t=Image.new('RGBA',(66,92)); t.alpha_composite(face(q=34),(16,52)); t.alpha_composite(SP['cl-claw1'],(1,6)); ImageDraw.Draw(t).rectangle((30,0,35,7),fill=S[4]); icon('claw',t)
t=Image.new('RGBA',(90,84)); t.alpha_composite(SP['gn-shot'],(8,0)); t.alpha_composite(SP['gn-mg'],(4,18)); t.alpha_composite(SP['gn-baz'],(0,50)); icon('guns',t)
icon('mom',SP['mm-mom1'])
