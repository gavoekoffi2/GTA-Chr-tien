# Maillot du sportif : on efface les marques d'origine et on brode « ZION CITY », un numéro 1 et un écusson à nous
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np, subprocess, io, sys
R='/home/user/GTA-Chr-tien/'
raw=subprocess.run(['git','-C',R,'show','83fbba4:assets/chars/Sports_Male_03_body.webp'],capture_output=True).stdout
im=Image.open(io.BytesIO(raw)).convert('RGB'); a=np.asarray(im).astype(np.float32); W=a.shape[0]; k=W//1024
def flou(x,r): # flou gaussien séparable
    n=int(r*3); t=np.arange(-n,n+1); g=np.exp(-t*t/2/r/r); g/=g.sum(); 
    for ax in (0,1): x=np.apply_along_axis(lambda v: np.convolve(v,g,'full')[n:n+len(v)],ax,x)
    return x
def efface(x0,y0,x1,y1,test,marge=3,r=7):
    global a; m=26; X0,Y0,X1,Y1=[int(v*k) for v in (x0-m/2,y0-m/2,x1+m/2,y1+m/2)]; X0=max(0,X0);Y0=max(0,Y0); z=a[Y0:Y1,X0:X1].copy(); M=np.zeros(z.shape[:2],bool); ix0,iy0,ix1,iy1=int(x0*k)-X0,int(y0*k)-Y0,int(x1*k)-X0,int(y1*k)-Y0; M[iy0:iy1,ix0:ix1]=test(z[iy0:iy1,ix0:ix1])
    M=np.asarray(Image.fromarray((M*255).astype('uint8')).filter(ImageFilter.MaxFilter(marge*2+1)))>0; w=(~M).astype(np.float32); d=np.zeros_like(z); rr=r
    out=z.copy(); reste=M.copy()
    for rr in (r,r*2.5,r*6):
        wb=flou(w,rr); 
        for c in range(3): d[...,c]=flou(z[...,c]*w,rr)/np.maximum(wb,1e-4)
        ok=reste&(wb>.06); out[ok]=d[ok]; reste&=~ok
    rng=np.random.default_rng(3); out[M]+=rng.normal(0,1.6,(M.sum(),1)); a[Y0:Y1,X0:X1]=np.clip(out,0,255)
lum=lambda z: z@np.array([.3,.59,.11],np.float32)
clair=lambda s: (lambda z: lum(z)>s)
# dos : « 10 » et le nom, short, manche, poitrine
efface(450,205,580,376,clair(74),4,9); efface(446,374,580,418,clair(66),4,7); efface(156,146,196,198,clair(66),4,6); efface(830,184,870,199,clair(58),3,5); efface(286,436,301,476,clair(64),3,5); 
def vert(x0,y0,x1,y1,bas=True): # raccord vertical : la rayure continue, avec le grain du tissu pris juste à côté
    global a; X0,Y0,X1,Y1=[int(v*k) for v in (x0,y0,x1,y1)]; n=Y1-Y0; h=a[Y0-8:Y0-1,X0:X1].mean(0); b=a[Y1+1:Y1+8,X0:X1].mean(0) if bas else h; t=np.linspace(0,1,n)[:,None,None]; g=a[Y0-n-1:Y0-1,X0:X1]; u=np.ones(g.shape[:2]); m=flou(u,4); g=(g-np.stack([flou(g[...,c].copy(),4)/m for c in range(3)],-1))[::-1]*.9; a[Y0:Y1,X0:X1]=np.clip(h*(1-t)+b*t+g,0,255)
vert(459,581,496,599); vert(530.5,570,564,614,False)
rouge=lambda z: (z[...,0]-z[...,2]>22)
efface(440,618,584,690,rouge,4,8)
im=Image.fromarray(np.clip(a,0,255).astype('uint8'))
# broderies, avec l'ombrage du tissu conservé
F='/home/user/GTA-Chr-tien/assets/fonts/'
import os,glob; fl=[f for f in glob.glob('/home/user/GTA-Chr-tien/**/*.woff2',recursive=True)+glob.glob('/usr/share/fonts/**/*.ttf',recursive=True)]
P=[f for f in glob.glob('/tmp/claude-0/s/897466459543/scratchpad/**/Anton*.ttf',recursive=True)+glob.glob('/root/.claude/skills/**/Anton*.ttf',recursive=True)+glob.glob('/usr/share/fonts/**/*Condensed*Bold*.ttf',recursive=True)+glob.glob('/usr/share/fonts/**/DejaVuSans-Bold.ttf',recursive=True)]
fo='anton.ttf'
def texte(t,cx,cy,h,col,tour=0,esp=0):
    global im; f=ImageFont.truetype(fo,int(h*k*1.35)); l=sum(f.getlength(c)+esp*k for c in t); c=Image.new('L',(int(l)+20,int(h*k*2.2)),0); d=ImageDraw.Draw(c); x=10
    for ch in t: d.text((x,c.size[1]//2),ch,font=f,fill=255,anchor='lm'); x+=f.getlength(ch)+esp*k
    c=c.crop(c.getbbox()); c=c.rotate(tour,expand=True); q=np.asarray(c).astype(np.float32)/255; H,Wd=q.shape; x0,y0=int(cx*k-Wd/2),int(cy*k-H/2); b=np.asarray(im).astype(np.float32).copy(); z=b[y0:y0+H,x0:x0+Wd]; L=flou(lum(z),5); base=flou(L,40)/np.maximum(flou(np.ones_like(L),40),.01); pli=np.clip((L+12)/np.maximum(base+12,8),.86,1.14)[...,None]; b[y0:y0+H,x0:x0+Wd]=z*(1-q[...,None])+np.array(col,np.float32)*pli*q[...,None]; im=Image.fromarray(np.clip(b,0,255).astype('uint8'))
texte('1',512,292,118,(205,204,202),180); texte('ZION',512,394,24,(196,195,193),180,3); texte('ZION CITY',511,653,30,(196,44,12),0,2.5)
# écusson : un arbre d'or sur fond bleu nuit
S=8; e=Image.new('RGBA',(40*S,46*S),(0,0,0,0)); d=ImageDraw.Draw(e); pt=[(3,3),(37,3),(37,24),(31,35),(20,43),(9,35),(3,24)]; d.polygon([(x*S,y*S) for x,y in pt],fill=(214,170,58,255)); pt2=[(5.4,5.4),(34.6,5.4),(34.6,23.4),(29.4,33.3),(20,40.2),(10.6,33.3),(5.4,23.4)]; d.polygon([(x*S,y*S) for x,y in pt2],fill=(18,32,66,255)); d.polygon([(18.6*S,34*S),(21.4*S,34*S),(20.8*S,20*S),(19.2*S,20*S)],fill=(214,170,58,255))
for x,y,r in ((20,13,6),(13.5,17,4.6),(26.5,17,4.6),(20,19.5,5)): d.ellipse([(x-r)*S,(y-r)*S,(x+r)*S,(y+r)*S],fill=(226,184,74,255))
e=e.resize((36*k,41*k),Image.LANCZOS); im.paste(e,(int(547*k-18*k),int(595*k-20*k)),e)
im.save('/tmp/maillot.png'); im.crop((260*k,130*k,760*k,720*k)).resize((1000,1180)).save('/tmp/maillot_z.jpg',quality=88)
im.save(R+'assets/chars/Sports_Male_03_body.webp',quality=88,method=6)
n=Image.open(R+'assets/chars/Sports_Male_03_body_n.webp').convert('RGB'); print('normale',n.size); n.resize((1024,1024)).crop((260,130,760,720)).save('/tmp/maillot_n.jpg')
