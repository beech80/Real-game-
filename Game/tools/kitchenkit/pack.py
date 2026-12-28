import json,struct,os,sys,io,gzip
import numpy as np
from PIL import Image
src,out=sys.argv[1:3]
d=os.path.join(src,'addons/kaykit_restaurant_bits/Assets/gltf')
names=sorted(f[:-5] for f in os.listdir(d) if f.endswith('.gltf'))
want=set('''stove_multi_decorated stove_single extractorhood oven fridge_A_decorated fridge_B kitchencounter_straight_A_decorated kitchencounter_straight_decorated kitchencounter_sink kitchencounter_straight_B kitchencounter_straight_A kitchencabinet kitchentable_A_large_decorated
table_round_A_decorated table_round_A_small_decorated table_round_A table_round_B chair_A chair_B chair_stool crate_buns crate_carrots crate_lettuce crate_tomatoes crate_potatoes crate_onions crate_cheese food_burger food_dinner food_stew food_vegetableburger pot_A_stew pot_large pan_A cuttingboard knife plate plate_small bowl menu ketchup mustard papertowel dishrack_plates shelf_papertowel_decorated jar_A_medium jar_B_medium jar_C_medium jar_D_medium food_ingredient_tomato food_ingredient_lettuce food_ingredient_cheese'''.split())
print('missing',want-set(names))
J={'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'accessors':[],'bufferViews':[],'materials':[{'name':'MAT_R_Kit','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':0.7}}],'textures':[{'source':0}],'images':[{'mimeType':'image/png','bufferView':0}]}
B=bytearray();CT={5126:('f4',4),5123:('u2',2),5125:('u4',4),5121:('u1',1)};N={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def view(b,t=None):
    while len(B)%4:B.append(0)
    v={'buffer':0,'byteOffset':len(B),'byteLength':len(b)}
    if t:v['target']=t
    B.extend(b);J['bufferViews'].append(v);return len(J['bufferViews'])-1
tex=[f for f in os.listdir(d) if f.endswith('.png')];im=Image.open(os.path.join(d,tex[0])).convert('RGB');print('tex',tex,im.size)
im=im.resize((512,512),Image.LANCZOS) if im.size[0]>512 else im
o=io.BytesIO();im.save(o,'PNG',optimize=True);view(o.getvalue())
def mat(n):
    t=np.array(n.get('translation',[0,0,0]));q=n.get('rotation',[0,0,0,1]);s=np.array(n.get('scale',[1,1,1]));x,y,z,w=q
    R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    M=np.eye(4);M[:3,:3]=R*s;M[:3,3]=t;return M
tri=0
for nm in sorted(want&set(names)):
    g=json.load(open(os.path.join(d,nm+'.gltf')));buf=[open(os.path.join(d,b['uri']),'rb').read() for b in g['buffers']]
    def acc(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];t,sz=CT[a['componentType']];n=N[a['type']]
        assert v.get('byteStride',n*sz)==n*sz
        return np.frombuffer(buf[v['buffer']],t,a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
    P,Nn,U,I=[],[],[],[];base=0
    def walk(i,M):
        global base
        n=g['nodes'][i];M=M@mat(n)
        if 'mesh' in n:
            for p in g['meshes'][n['mesh']]['primitives']:
                a=p['attributes'];v=acc(a['POSITION']);R=np.linalg.inv(M[:3,:3]).T;nn=acc(a['NORMAL'])@R.T;nn/=np.linalg.norm(nn,axis=1,keepdims=True)
                P.append(v@M[:3,:3].T+M[:3,3]);Nn.append(nn);U.append(acc(a['TEXCOORD_0']));I.append(acc(p['indices']).ravel().astype('u4')+base);base+=len(v)
        for c in n.get('children',[]):walk(c,M)
    base=0
    for r in g['scenes'][0]['nodes']:walk(r,np.eye(4))
    P,Nn,U,I=[np.concatenate(x) for x in(P,Nn,U,I)];tri+=len(I)//3
    A=[]
    for arr,ty,ct,tg in((P.astype('f4'),'VEC3',5126,34962),(Nn.astype('f4'),'VEC3',5126,34962),(U.astype('f4'),'VEC2',5126,34962),(I.astype('u2'),'SCALAR',5123,34963)):
        a={'bufferView':view(arr.tobytes(),tg),'componentType':ct,'count':len(arr),'type':ty}
        if ty=='VEC3':a['min']=arr.min(0).tolist();a['max']=arr.max(0).tolist()
        J['accessors'].append(a);A.append(len(J['accessors'])-1)
    J['meshes'].append({'name':nm,'primitives':[{'attributes':{'POSITION':A[0],'NORMAL':A[1],'TEXCOORD_0':A[2]},'indices':A[3],'material':0}]})
    J['nodes'].append({'name':nm,'mesh':len(J['meshes'])-1});J['scenes'][0]['nodes'].append(len(J['nodes'])-1)
    print(nm,len(I)//3,np.round(P.min(0),2).tolist(),np.round(P.max(0),2).tolist())
while len(B)%4:B.append(0)
J['buffers']=[{'byteLength':len(B)}];j=json.dumps(J,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
glb=struct.pack('<III',0x46546C67,2,28+len(j)+len(B))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(B),0x4E4942)+bytes(B)
open(out,'wb').write(gzip.compress(glb,9,mtime=0));print('tris',tri,'kb',os.path.getsize(out)//1024)
