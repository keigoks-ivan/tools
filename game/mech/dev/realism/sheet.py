# python3 sheet.py 資料夾 [欄數]：把資料夾裡的 png 拼成 sheet.jpg
import sys,glob,os
from PIL import Image
d=sys.argv[1]; c=int(sys.argv[2]) if len(sys.argv)>2 else 2; w=1920//c; h=w*9//16
f=sorted(glob.glob(d+'/*.png')); im=Image.new('RGB',(1920,h*((len(f)+c-1)//c)))
for i,k in enumerate(f): im.paste(Image.open(k).convert('RGB').resize((w,h)),((i%c)*w,(i//c)*h))
im.save(d+'/sheet.jpg',quality=88); print(d+'/sheet.jpg',[os.path.basename(k) for k in f])
