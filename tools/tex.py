import numpy as np,sys,os
from PIL import Image
o=sys.argv[1]; job=sys.argv[2]
L=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); G=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055)
S={'asphalt':('asphalt_04',(112,110,106),2048,2048,.85),'sand':('coast_sand_05',(227,212,191),2048,2048,.8),'grass':('sparse_grass',(128,131,74),2048,1024,.9),'concrete':('concrete_floor_worn_001',(170,165,155),1024,1024,.9),'deck':('weathered_planks',(168,156,140),1024,1024,1),'plaster':('white_plaster_02',(236,234,230),1024,1024,1)}
if job in S:
    n,t,sz,nz,ct=S[job]; a=Image.open(f'../ph/{n}.Diffuse.jpg').convert('RGB').resize((sz,sz),Image.LANCZOS); a=L(np.asarray(a,'f4')/255); m=a.mean((0,1)); print(job,'mean was',(G(m)*255).round())
    r=(a/m)**ct; r/=r.mean((0,1)); a=np.clip(G(r*L(np.array(t)/255)),0,1); Image.fromarray((a*255+.5).astype('u1')).save(f'{o}/{job}.jpg',quality=82,optimize=True,progressive=True)
    Image.open(f'../ph/{n}.nor_gl.jpg').convert('RGB').resize((nz,nz),Image.LANCZOS).save(f'{o}/{job}-n.jpg',quality=84,optimize=True,subsampling=0)
    Image.open(f'../ph/{n}.Rough.jpg').convert('L').resize((1024,1024),Image.LANCZOS).save(f'{o}/{job}-r.jpg',quality=80,optimize=True)
else:
    n,k,g={'day':('kloofendal_48d_partly_cloudy_puresky',4,1.6),'dusk':('belfast_sunset_puresky',6,.62),'night':('qwantani_night_puresky',1,.16)}[job]
    a=np.fromfile(f'../ph/{n}.raw','<f4').reshape(2048,4096,4)[:1064,:,:3]*g
    if job=='night': a=a*np.array([.62,.85,1.55],'f4')
    # soft shoulder so bright cloud edges and the sun keep their shape
    a=np.where(a>k*.6,k*.6+(k*.4)*(1-np.exp(-(a-k*.6)/(k*.4))),a); e=(np.clip(a/k,0,1)**(1/2.2))*255; e+=np.random.default_rng(1).random(e.shape)-.5
    Image.fromarray(np.clip(e+.5,0,255).astype('u1')).save(f'{o}/sky-{job}.jpg',quality=88,optimize=True,progressive=True)
    r=lambda el:np.median(a[int((90-el)/180*2048)-6:int((90-el)/180*2048)+6].reshape(-1,3),0).round(3); print(job,'hor',r(2),'top',r(45))
