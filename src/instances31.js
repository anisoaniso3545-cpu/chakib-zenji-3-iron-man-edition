// Hot paths use only affine matrices and packed Float32 instance buffers.
// Keep a single monomorphic store site separate from Matrix4.toArray (also
// used with extensible JS arrays by the authoring and geometry paths).
export function instance(mesh,i,m){
  const a=mesh.instanceMatrix.array,e=m.elements,k=i*16
  a[k]=e[0];a[k+1]=e[1];a[k+2]=e[2];a[k+3]=0
  a[k+4]=e[4];a[k+5]=e[5];a[k+6]=e[6];a[k+7]=0
  a[k+8]=e[8];a[k+9]=e[9];a[k+10]=e[10];a[k+11]=0
  a[k+12]=e[12];a[k+13]=e[13];a[k+14]=e[14];a[k+15]=e[15]
}
export function tint(mesh,i,c,gain=1){
  const a=mesh.instanceColor.array,k=i*3
  a[k]=c.r*gain;a[k+1]=c.g*gain;a[k+2]=c.b*gain
}
