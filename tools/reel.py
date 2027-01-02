# python3 -I tools/reel.py <dossier de travail> : planches d'images du rendu réaliste → js/data/reel/*.js (webp en base64).
# Tout vient de Poly Haven (licence CC0, libre de droits) : sols, sapins, herbes, buissons, ciels. Le dossier de travail contient
# ph/tex/<nom>_<carte>.jpg (sols), ph/ciel/<nom>_<4k|2k>.hdr (ciels) et reel/brut/*.a|.n (arbres et herbes photographiés de huit côtés).
import sys,io,os,json,base64,numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter
S=sys.argv[1].rstrip('/')+'/'; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','js','data','reel')+'/'; rng=np.random.default_rng(7)
def webp(im,q,**k): b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6,**k); return b.getvalue()
def ecrire(nom,entete,D):
    t='// %s\n// Fabriqué par tools/reel.py à partir de Poly Haven (CC0). Ne pas modifier à la main.\nexport default {\n'%entete+''.join('  %s: %s,\n'%(k,json.dumps(v,separators=(',',':')) if not isinstance(v,bytes) else "'data:image/webp;base64,"+base64.b64encode(v).decode()+"'") for k,v in D.items())+'};\n'
    open(OUT+nom+'.js','w').write(t); print(nom,len(t)//1024,'Ko',{k:len(v)//1024 for k,v in D.items() if isinstance(v,bytes)})
quoi=sys.argv[2:] or ['sols','arbres','ciels']
if 'sols' in quoi:
    L=['asphalt_02','leafy_grass','withered_grass','forest_ground_04','gravel_ground_01','rock_face_03','rocky_terrain_02','worn_asphalt']; D={'noms':L}
    for i,n in enumerate(L):
        g=lambda c,t=1024: Image.open(S+'ph/tex/%s_%s.jpg'%(n,c)).resize((t,t),Image.LANCZOS)
        D['c%d'%i]=webp(g('Diffuse').convert('RGB'),60); D['n%d'%i]=webp(g('nor_gl').convert('RGB'),52); m=Image.new('L',(1536,512))
        for k,c in enumerate(('Displacement','Rough','AO')):
            a=np.asarray(g(c,512).convert('L'),float)
            if c=='Displacement': lo,hi=np.percentile(a,1),np.percentile(a,99); a=np.clip((a-lo)/(hi-lo),0,1)*255
            m.paste(Image.fromarray(a.astype(np.uint8)),(k*512,0))
        D['m%d'%i]=webp(m,52)
    ecrire('sols','Sols photographiés : couleur (c), relief (n) et hauteur | rugosité | creux (m), un jeu par matière',D)
def brut(n,w,h,k): return np.frombuffer(open(S+'reel/brut/%s.%dx%d.%s'%(n,w,h,k),'rb').read(),np.uint8).reshape(h,w,4).copy()
# la couleur déborde sous la partie transparente : pas de liseré sombre autour des aiguilles
def deborder(a):
    c=a[...,:3].astype(float); p=a[...,3:].astype(float)/255; C,P=c*p,p.copy(); out=C.copy(); W=P.copy()
    for r in (1,2,4,8,16,32,64):
        k=lambda x: uniform_filter(x,(2*r+1,2*r+1,0),mode='constant')
        C2,P2=k(C),k(P); m=(W[...,0]<.02)&(P2[...,0]>.004); out[m]=(C2/np.maximum(P2,1e-6))[m]; W[m]=1; 
    m=p[...,0]>.02; out[m]=c[m]; z=W[...,0]<.02; out[z]=c[m].mean(0) if m.any() else 0; return np.dstack([np.clip(out,0,255),a[...,3]]).astype(np.uint8)
if 'arbres' in quoi:
    E=['sap-a','sap-b','fir-a','fir-b']; A=np.zeros((2048,2048,4),np.uint8); N=np.zeros((2048,2048,4),np.uint8)
    for j,e in enumerate(E):
        for i in range(8): A[j*512:j*512+512,i*256:i*256+256]=deborder(brut('%s-%d'%(e,i),256,512,'a')); N[j*512:j*512+512,i*256:i*256+256]=deborder(brut('%s-%d'%(e,i),256,512,'n'))
    B=['br-sapa0','br-sapa1','br-sapb0','br-sapb1','br-fira0','br-fira1','br-firb0','br-firb1']; F=np.zeros((1024,1024,4),np.uint8); G=F.copy(); Q={q['nom']:q for q in json.load(open(S+'reel/branches.json'))}; fb=[]
    for k,b in enumerate(B): x,y=k%2*512,k//2*256; F[y:y+256,x:x+512]=deborder(brut(b,512,256,'a')); G[y:y+256,x:x+512]=deborder(brut(b,512,256,'n')); q=Q[b]; fb.append([round(q['l'],3),round(q['y'][0],3),round(q['y'][1],3)])
    # touffes : plusieurs pieds réunis ; buissons : un par case
    H=np.zeros((512,1024,4),np.uint8); L2={n:(w,h) for n,w,h in json.load(open(S+'reel/herbes2.json'))}; cases=[(['h-grass_medium_01-%dv-%d'%(k,z) for k in (1,2,9,10,8) for z in (0,1)],9),(['h-grass_medium_02-%dv-%d'%(k,z) for k in (1,2,3,4) for z in (0,1)],6),(['h-grass_medium_01-%ds-%d'%(k,z) for k in (1,2,9,10,8) for z in (0,1)],9),(['h-grass_medium_02-%ds-%d'%(k,z) for k in (1,2,3,4) for z in (0,1)],6)]
    for c,(noms,nb) in enumerate(cases):
        im=Image.new('RGBA',(256,256))
        for t in range(nb):
            n=noms[int(rng.integers(len(noms)))]; w,h=L2[n]; a=Image.fromarray(brut(n,w,h,'a')); e=min(1,250/max(w,h)); a=a.resize((max(1,int(w*e)),max(1,int(h*e))),Image.LANCZOS); x=int(4+(248-a.width)*(t+rng.random()*.6)/nb) if nb>1 else 0; im.alpha_composite(a,(max(0,min(x,256-a.width)),256-a.height+int(3*rng.random())))
        H[0:256,c*256:c*256+256]=deborder(np.asarray(im).copy())
    hb=[]
    for c in range(4):
        im=Image.new('RGBA',(256,256)); nb=[11,8,13,9][c]
        for t in range(nb):
            n='h-shrub_02-%dv-%d'%(int(rng.integers(4)),t%2); w,h=L2[n]; a=Image.fromarray(brut(n,w,h,'a')); e=min(250/w,250/h)*(.55+.4*t/nb); a=a.resize((max(1,int(w*e)),max(1,int(h*e))),Image.LANCZOS)
            if rng.random()<.5: a=a.transpose(Image.FLIP_LEFT_RIGHT)
            m=np.asarray(a).astype(float); m[...,:3]*=.5+.5*t/nb; a=Image.fromarray(m.astype(np.uint8)); x=int(128-a.width/2+rng.normal()*34); im.alpha_composite(a,(max(0,min(x,256-a.width)),256-a.height))
        H[256:512,c*256:c*256+256]=deborder(np.asarray(im).copy()); hb.append(1)
    T=json.load(open(S+'reel/pieces.json'))['arbres']; sq={}
    for e,n in zip(E,('fir_sapling_medium_a_LOD0','fir_sapling_medium_b_LOD0','fir_tree_01_a_LOD0','fir_tree_01_b_LOD0')): sq[e]={'H':round(T[n]['H']+.1,2),'R':{'fir-a':3.7,'fir-b':3.3,'sap-a':2.9,'sap-b':2.35}[e],'B':[int(round(v*100)) for b in T[n]['B'] for v in b]}
    rgb=lambda a: Image.fromarray(a[...,:3]); tr=Image.open(S+'ph/fir_tree_01/textures/fir_tree_01_trunk_a_diff_1k.jpg').convert('RGB').resize((256,1024),Image.LANCZOS) if 0 else Image.open(S+'ph/fir_tree_01/textures/fir_tree_01_bark_diff_1k.jpg').convert('RGB').resize((512,512),Image.LANCZOS)
    ecrire('arbres','Sapins : huit vues de chacun (v, vn), branches (b, bn), squelette des branches (arbres, en cm : base, milieu, bout, demi-largeur), écorce, herbes et buissons (h)',{'arbres':sq,'branches':fb,'buissons':hb,'v':webp(Image.fromarray(A),74,alpha_quality=70),'vn':webp(rgb(N).resize((1024,1024),Image.BOX),70),'b':webp(Image.fromarray(F),76,alpha_quality=75),'bn':webp(rgb(G).resize((512,512),Image.BOX),70),'e':webp(tr,70),'h':webp(Image.fromarray(H),78,alpha_quality=80)})
if 'ciels' in quoi:
    def hdr(p):
        b=open(p,'rb').read(); i=b.index(b'\n\n')+2; j=b.index(b'\n',i); r=b[i:j].split(); h,w=int(r[1]),int(r[3]); q=j+1; out=np.zeros((h//2,w,4),np.uint8)
        for y in range(h//2):
            assert b[q]==2 and b[q+1]==2; q+=4
            for c in range(4):
                x=0; row=out[y,:,c]
                while x<w:
                    n=b[q]
                    if n>128: n-=128; row[x:x+n]=b[q+1]; q+=2
                    else: row[x:x+n]=np.frombuffer(b,np.uint8,n,q+1); q+=n+1
                    x+=n
        return out[...,:3]*np.where(out[...,3]>0,np.ldexp(1.0,out[...,3].astype(int)-136),0)[...,None]
    D={}
    for k,n,r,W,q in (('jour','kloofendal_48d_partly_cloudy_puresky','4k',4096,92),('couchant','qwantani_sunset_puresky','2k',2048,96),('couvert','kloofendal_overcast_puresky','2k',2048,92),('nuit','qwantani_night_puresky','4k',2048,97)):
        a=hdr(S+'ph/ciel/%s_%s.hdr'%(n,r)); h,w,_=a.shape; l=a.mean(2); m=np.unravel_index(uniform_filter(l,5).argmax(),l.shape); med=float(np.median(l)); v=a/med/(10 if k=='nuit' else 1) # la nuit, les lueurs sont bien plus fortes que le fond : on les range plus serré
        y=(v/(v+1))**(1/2.2); im=Image.fromarray((np.clip(y,0,1)*255+.5).astype(np.uint8)).resize((W,W//4),Image.LANCZOS); D[k]=webp(im,q); D[k+'S']=[round((m[1]+.5)/w,4),round(90-(m[0]+.5)/h*90,1),round(med,4)]
    ecrire('ciels','Ciels : moitié haute, en projection cylindrique, lumière v rangée en (v/(v+1))^(1/2,2) ; S : place du soleil (tour, degrés) et lumière médiane',D)
