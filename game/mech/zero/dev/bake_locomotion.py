"""Retarget neutral BVH captures to the existing infantry rig (offline).

Run retarget_motion.py --locomotion Neutral/ soldier.glb soldier-motion.glb output.glb.
100STYLE by Ian Mason, Sebastian Starke and Taku Komura, CC BY 4.0.
"""
import json
from pathlib import Path
import struct

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation as R, Slerp

# Right contact, left contact, right contact, target facing offset from travel.
CUTS = {
    'WalkForward': ('FW',531,571,611,0),
    'RunForward': ('FR',471,496,521,0),
    'WalkBack': ('BW',6084,6119,6154,180),
    'StrafeLeft': ('SW',636,676,707,90),
    'StrafeRight': ('SW',5463,5500,5542,-90),
    'RunBack': ('BR',1323,1342,1363,180),
    'RunLeft': ('SR',1507,1522,1547,90),
    'RunRight': ('SR',2733,2759,2773,-90),
}
MAP = dict(Hips='Hips', Spine='Chest', Spine1='Chest2', Spine2='Chest4',
           Neck='Neck', Head='Head')
for side in ('Right','Left'):
    for target, source in zip(('Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase'),
                              ('Collar','Shoulder','Elbow','Wrist','Hip','Knee','Ankle','Toe')):
        MAP[side+target] = side+source

def capture(path, first, last):
    names, parents, stack = [], {}, []
    with path.open() as f:
        for line in f:
            t = line.split()
            if not t: continue
            if t[0] in ('ROOT','JOINT'):
                joint = t[1]
                names.append(joint)
            elif t[0]=='End': joint = None
            elif t[0]=='{':
                if stack: parents[joint] = stack[-1]
                stack.append(joint)
            elif t[0]=='}': stack.pop()
            elif t[0]=='CHANNELS':
                assert t[-3:]==['Yrotation','Xrotation','Zrotation']
            elif line.startswith('Frame Time:'): break
        values=np.loadtxt(f,skiprows=first,max_rows=last-first+1)
    q={}
    for i,name in enumerate(names):
        rot=R.from_euler('YXZ',values[:,3+3*i:6+3*i],degrees=True)
        q[name]=q[parents[name]]*rot if i else rot
    return values[:,:3]*.01,q

def periodic(values):
    # A periodic filter evens out angular velocity where adjacent captured strides meet.
    v = gaussian_filter1d(values[:-1], .74, axis=0, mode='wrap')
    return np.vstack((v,v[0]))

def bake(Rig, read, acc, folder, model, base, output):
    rig=Rig(*read(model))
    pose=next(c for c in rig.d['animations'] if c['name']=='TPose')
    p,q,_,world,pos,scale=rig.sample(pose,0)
    nodes={rig.names['mixamorig:'+k]:v for k,v in MAP.items()}
    hip=rig.names['mixamorig:Hips']
    parent=rig.parent[hip]
    original,buf=read(base)
    out = {**original, 'accessors':[], 'bufferViews':[], 'animations':[]}
    assert [n.get('name') for n in out['nodes']] == [n.get('name') for n in rig.nodes]
    data=bytearray()
    indices={}
    def put(values,kind):
        a=np.asarray(values,dtype='<f4')
        key=(kind,a.tobytes())
        if key in indices:return indices[key]
        v={'buffer':0,'byteOffset':len(data),'byteLength':a.nbytes}
        entry={'bufferView':len(out['bufferViews']),'componentType':5126,'count':len(a),'type':kind}
        if kind=='SCALAR':entry.update(min=[float(a.min())],max=[float(a.max())])
        out['accessors'].append(entry)
        out['bufferViews'].append(v)
        data.extend(key[1])
        indices[key]=len(out['accessors'])-1
        return len(out['accessors'])-1

    # Preserve the existing non-locomotion clips. Remove the replaced clips' binary tracks.
    for anim in original['animations']:
        if anim['name'] in CUTS:continue
        for sampler in anim['samplers']:
            for field in ('input','output'):
                index=sampler[field]
                sampler[field]=put(acc(original,buf,index),original['accessors'][index]['type'])
        out['animations'].append(anim)
    for name,(code,start,mid,end,angle) in CUTS.items():
        tr,rot=capture(Path(folder)/f'Neutral_{code}.bvh',start,end)
        dv=tr[-1]-tr[0]
        view=R.from_euler('y',np.pi+np.deg2rad(angle)-np.arctan2(dv[0],dv[2]))
        u=np.linspace(0,1,2*round((end-start)/4)+1)
        # A periodic time warp matches alternate foot contacts, preserving the actor's
        # shorter shuffle and longer lead step without a rate jump at the half cycle.
        span=end-start
        frame=PchipInterpolator([-.5,0,.5,1,1.5],[mid-span,start,mid,end,mid+span])(u)-start
        times=put(u*((end-start)/60),'SCALAR')
        anim={'name':name,'samplers':[],'channels':[]}
        def track(i,values,path):
            oi=put(values,'VEC4' if path=='rotation' else 'VEC3')
            anim['channels'].append({'sampler':len(anim['samplers']),'target':{'node':i,'path':path}})
            anim['samplers'].append({'input':times,'output':oi,'interpolation':'LINEAR'})

        # Xsens T-pose has local +Z forward. The source mesh faces -Z until the game turns it.
        target={}
        def solve(i):
            if i in target:return target[i]
            root=solve(rig.parent[i]) if i in rig.parent else R.identity()
            if i in nodes:
                samples=rot[nodes[i]]
                r=Slerp(np.arange(len(samples)),samples)(frame)
                diff=(r[0]*r[-1].inv()).as_rotvec()
                r=R.from_rotvec((u[:,None]-.5)*diff)*r
                target[i]=view*r*R.from_euler('y',np.pi)*world[i]
                local=(root.inv()*target[i]).as_quat()
                for j in range(1,len(local)):
                    if local[j-1]@local[j]<0: local[j]*=-1
                local=R.from_quat(periodic(local))
                target[i]=root*local
                track(i,local.as_quat(),'rotation')
            else:target[i]=root*q[i]
            return target[i]
        for i in nodes:solve(i)
        # Remove displacement, retain the centered side-to-side balance and vertical motion.
        change=tr-tr[0]-(np.linspace(0,1,len(tr))[:,None]*dv)
        change-=np.mean(change,axis=0)
        change[:,1]+=np.mean(tr[:,1])-.98
        offset=view.apply(np.array([np.interp(frame,np.arange(len(tr)),a) for a in change.T]).T)
        offset=periodic(offset)
        # Reproject heel and toe through the destination leg lengths. Use only a shared
        # vertical correction so the captured stance width and bend remain intact.
        points={hip:pos[hip]+offset}
        gaps=[]
        for side in ('Left','Right'):
            for bone in ('UpLeg','Leg','Foot','ToeBase'):
                i=rig.names['mixamorig:'+side+bone]
                j=rig.parent[i]
                points[i]=points[j]+target[j].apply(p[i]*scale[j])
                if bone in ('Foot','ToeBase'):
                    gaps.append(points[i][:,1]-pos[i][1])
        floor=np.min(gaps,axis=0)
        if code.endswith('R'):
            # Running has a flight interval. Don't pin the pelvis to either airborne boot.
            floor=np.minimum(floor,np.median(floor))
        offset[:,1]-=periodic(floor[:,None])[:,0]
        translations=world[parent].inv().apply(pos[hip]+offset-pos[parent])/scale[parent]
        track(hip,translations,'translation')
        out['animations'].append(anim)
        print(name,round(np.linalg.norm(dv),3),round(np.mean(tr[:,1]),3))
    out['asset']['generator']='Iron Dusk locomotion retarget'
    out['asset']['copyright']='Locomotion adapted from 100STYLE by Ian Mason, Sebastian Starke and Taku Komura, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ https://zenodo.org/records/8127870'
    out['buffers'][0]['byteLength']=len(data)
    header=json.dumps(out,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    glb=struct.pack('<IIIII',0x46546c67,2,28+len(header)+len(data),len(header),0x4e4f534a)
    Path(output).write_bytes(glb+header+struct.pack('<II',len(data),0x004e4942)+data)
