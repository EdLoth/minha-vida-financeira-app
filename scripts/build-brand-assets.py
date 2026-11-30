#!/usr/bin/env python3
"""Public Million PWA icons and social preview. Never uses private financial data."""
from pathlib import Path
from io import BytesIO
import math
import cairosvg
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT=Path(__file__).resolve().parents[1]/"assets"
OUT.mkdir(parents=True,exist_ok=True)
svg=(OUT/"million-icon.svg").read_bytes()
def render(size):
    return Image.open(BytesIO(cairosvg.svg2png(bytestring=svg,output_width=size,output_height=size))).convert("RGBA")
for size in (192,512):
    render(size).save(OUT/f"million-icon-{size}.png",optimize=True)
render(180).convert("RGB").save(OUT/"apple-touch-icon.png",optimize=True)
render(64).save(OUT/"favicon-64.png",optimize=True)
# Maskable icons need a safe central area (approx. 80% diameter).
mask=Image.new("RGBA",(512,512),(24,21,31,255))
small=render(365)
mask.alpha_composite(small,((512-365)//2,(512-365)//2))
mask.save(OUT/"million-maskable-512.png",optimize=True)

W,H=1200,630
im=Image.new("RGB",(W,H))
pix=im.load()
for y in range(H):
    for x in range(W):
        glow=max(0,1-math.hypot((x-285)/510,(y-260)/530))
        side=max(0,1-math.hypot((x-1060)/620,(y-120)/760))
        pix[x,y]=(int(16+20*glow+4*side),int(15+3*glow+2*side),int(23+35*glow+16*side))
d=ImageDraw.Draw(im)
d.rounded_rectangle((28,28,1172,602),radius=36,outline=(59,47,75),width=2)
img=render(310)
im.paste(img,(78,148),img)
def font(size,bold=False):
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-"+("Bold" if bold else "Sans")+".ttf",size)
d=ImageDraw.Draw(im)
d.text((460,157),"Million",font=font(99,True),fill=(247,246,250),stroke_width=0)
d.rounded_rectangle((465,292,710,297),radius=2,fill=(172,92,195))
d.text((465,336),"Seu dinheiro, sob controle.",font=font(37,True),fill=(227,211,236))
d.text((466,414),"Planejamento, contas, investimentos e metas.",font=font(23),fill=(184,179,194))
d.text((466,514),"SEU PAINEL FINANCEIRO",font=font(17,True),fill=(180,131,195))
im.save(OUT/"million-share.jpg",quality=88,optimize=True,subsampling=0)
print("Created:",", ".join(f"{p.name} ({p.stat().st_size} bytes)" for p in sorted(OUT.glob("*")) if p.suffix in (".png",".jpg")))
