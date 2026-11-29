import numpy as np, trimesh, render as R, model as M
from skimage.measure import marching_cubes
h=0.018
xs,ys,zs,F,MAT=R.grid(h)
v,f,n,_=marching_cubes(F,0.0,spacing=(h,h,h))
v+=np.array([R.X0,R.Y0,R.Z0])
# material por vértice: avalia direto nas coordenadas (empurrando para dentro)
p=v+n*0.005
fv,parts=M.field(p[:,0],p[:,1],p[:,2])
mat=M.material(p[:,0],p[:,1],p[:,2],parts)
cols=np.array([M.MAT_RGB.get(int(k),(255,0,255)) for k in range(13)],np.uint8)
vc=np.concatenate([cols[mat],np.full((len(v),1),255,np.uint8)],1)
# eixos do glTF: y para cima, frente do carro para +z; centraliza no meio do entre-eixos
v2=v.copy(); v2[:,2]-=2.2
mesh=trimesh.Trimesh(v2,f[:,::-1],vertex_colors=vc,process=False)
mesh.fix_normals()
print(len(v),len(f), 'inside frac', float((fv<0).mean()))
mesh.export('out/bernoullia_lm.glb'); mesh.export('out/bernoullia_lm.obj')
