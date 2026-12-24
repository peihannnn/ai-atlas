import sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np
# python3 tools/cut-creatures.py sheet.png 4 name1 name2 ...  (names left to right, top row first; needs Pillow and numpy)
im=Image.open(sys.argv[1]).convert('L'); W,H=im.size; print(W,H)
across=int(sys.argv[2]); flat=sys.argv[3:]; names=[flat[i:i+across] for i in range(0,len(flat),across)]; down=len(names)
a=np.asarray(im).astype(float)
ink=np.clip((238-a)/(238-35),0,1)
# Split into columns, then each column into rows, at the emptiest line near where an even grid would fall.
def cutat(prof,near,span): lo=int(near-span); return lo+int(np.argmin(np.convolve(prof[lo:int(near+span)],np.ones(5),'same')))
xs=[0]+[cutat(ink.sum(0),W*k/across,60*4/across) for k in range(1,across)]+[W]
for c in range(across):
    col=ink[:,xs[c]:xs[c+1]]; ys_=[0]+[cutat(col.sum(1),H*k/down,H*0.27/down) for k in range(1,down)]+[H]
    for r in range(down):
        if c>=len(names[r]): continue
        k=col[ys_[r]:ys_[r+1]].copy()
        # Ink that crosses the cut from above is the tail end of the creature above, not part of this one.
        if r:
            m=Image.fromarray(((k>0.04)*255).astype('uint8')).filter(ImageFilter.MaxFilter(3)).copy()
            for x in np.where(np.asarray(m)[0]>0)[0]:
                if m.getpixel((int(x),0))==255: ImageDraw.floodfill(m,(int(x),0),128)
            k[np.asarray(m)==128]=0
        solid=k>0.12; ys,xx=np.where(solid & (np.asarray(Image.fromarray((solid*255).astype('uint8')).filter(ImageFilter.BoxBlur(2)))>50))
        k=k[max(0,ys.min()-6):ys.max()+7,max(0,xx.min()-6):xx.max()+7]
        k=np.pad(k,4)
        # what the background can reach from outside is see-through; the rest is paper
        # Outlines are thickened first, so the background can't leak in through a hairline gap.
        grow=lambda m,n: np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MaxFilter(n)))>128
        # name! is for faint, broken outlines: it closes wider gaps.
        thick=7 if '!' in names[r][c] else 3; names[r][c]=names[r][c].replace('!','')
        wall=Image.fromarray((grow(k>(0.08 if thick>3 else 0.16),thick)*255).astype('uint8')).copy()
        ImageDraw.floodfill(wall,(0,0),128)
        out=grow(np.asarray(wall)==128,thick)&(k<=0.16)
        # name+ opens closed gaps, patches of bare paper with no shading. name+0.3 only looks below 30% of the height.
        n,_,below=names[r][c].partition('+')
        if '+' in names[r][c]:
            deep=~grow(k>0.05,7)&~out; deep[:int(float(below or 0)*len(k))]=False
            seeds=Image.fromarray((deep*255).astype('uint8')).copy()
            for y,x in zip(*np.where(deep)):
                if seeds.getpixel((int(x),int(y)))!=255: continue
                ImageDraw.floodfill(seeds,(int(x),int(y)),100)
                if (np.asarray(seeds)==100).sum()>=10 and wall.getpixel((int(x),int(y)))==0: ImageDraw.floodfill(wall,(int(x),int(y)),200)
                seeds=seeds.point(lambda v: 50 if v==100 else v)
            out|=grow(np.asarray(wall)==200,3)&(k<=0.16)
        body=Image.fromarray(((~out)*255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
        alpha=np.maximum(np.asarray(body)/255.,np.where(k>0.1,k,0))
        t=(k/np.maximum(alpha,1e-3))[...,None]; t=np.clip(t,0,1)
        rgb=np.array([246,234,214])*(1-t)+np.array([23,19,14])*t
        o=np.dstack([rgb,alpha*255]).round().astype('uint8')
        Image.fromarray(o,'RGBA').save(f'public/sea/{n}.webp',quality=88,method=6); print(n,o.shape[1],o.shape[0])
