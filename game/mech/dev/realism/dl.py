# Poly Haven CC0：python3 dl.py 目的資料夾 t:材質名:2k m:模型名:1k ...
import json,urllib.request,os,sys,concurrent.futures as cf
D=sys.argv[1]
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read()
def tex(a,res):
    f=json.loads(get(f'https://api.polyhaven.com/files/{a}')); os.makedirs(D,exist_ok=True)
    for key,out in (('Diffuse','col'),('nor_gl','nor'),('arm','arm'),('Displacement','disp')):
        k=next((x for x in f if x.lower()==key.lower()),None)
        if k and 'jpg' in f[k].get(res,{}):
            p=f'{D}/{a}_{out}.jpg'
            if not os.path.exists(p): open(p,'wb').write(get(f[k][res]['jpg']['url']))
def model(a,res):
    f=json.loads(get(f'https://api.polyhaven.com/files/{a}'))['gltf'][res]['gltf']; d=os.path.realpath(f'{D}/m/{a}')
    for k,u in {os.path.basename(f['url']):f['url'],**{k:v['url'] for k,v in f['include'].items()}}.items():
        p=os.path.realpath(f'{d}/{k}'); assert p.startswith(d+os.sep); os.makedirs(os.path.dirname(p),exist_ok=True)
        if not os.path.exists(p): open(p,'wb').write(get(u))
with cf.ThreadPoolExecutor(6) as ex:
    J={ex.submit(tex if x[0]=='t' else model,x[1],x[2]):x[1] for x in (a.split(':') for a in sys.argv[2:])}
    for j in cf.as_completed(J):
        try: j.result(); print(J[j],'ok')
        except Exception as e: print(J[j],'ERR',repr(e)[:160])
