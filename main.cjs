// r6: conditional two-pass emit for large cells; see README.md.
const fs=require('fs');
const Q=/[",\n\r]/;
const inDir=process.env.MAKEFUN_INPUT_DIR||'/input';
const outDir=process.env.MAKEFUN_OUTPUT_DIR||'/output';
const file=fs.readdirSync(inDir)[0];
const text=fs.readFileSync(inDir+'/'+file,'utf8');
const rowsIn=JSON.parse(text);
const nRows=rowsIn.length;
// r6: two-pass when cells are large (bytes/row high); else one storing pass.
const twoPass=nRows>0&&text.length>nRows*700;
const names=[],reg=Object.create(null),leaves=[];
const root={p:'',i:-1,k:Object.create(null)};
let idxArr=new Int32Array(65536),cellArr=new Array(65536),nc=0;
const starts=new Int32Array(nRows+1);
let touched=new Int32Array(8192),vals=new Array(8192),cnt=0;
function cellOf(v){
 const t=typeof v;
 if(t==='string')return !Q.test(v)?v:v.includes('"')?'"'+v.replaceAll('"','""')+'"':'"'+v+'"';
 if(t==='number')return String(v);
 if(t==='boolean')return v?'true':'false';
 if(v===null)return '';
 if(v.length===0)return '[]';
 if(v.length===1){
  const e=v[0],et=typeof e;
  if(et==='number')return '['+e+']';
  if(et==='boolean')return e?'[true]':'[false]';
  if(e===null)return '[null]';
 }
 const j=JSON.stringify(v);
 return j.includes('"')?'"'+j.replaceAll('"','""')+'"':j.includes(',')?'"'+j+'"':j;
}
function register(kid){
 let idx=reg[kid.name];
 if(idx===undefined){idx=names.length;reg[kid.name]=idx;names.push(kid.name);}
 kid.i=idx;leaves.push(kid);
}
// Pass 1 of two-pass: register columns only, format nothing.
function walkReg(o,node){
 for(const k in o){
  let kid=node.k[k];
  if(kid===undefined){const name=node.p+k;kid={name,p:name+'.',i:-1,k:Object.create(null)};node.k[k]=kid;}
  const v=o[k];
  if(v!==null&&typeof v==='object'&&!Array.isArray(v))walkReg(v,kid);
  else if(kid.i<0)register(kid);
 }
}
// Single storing pass: register and keep finished cells flat.
function walkStore(o,node){
 for(const k in o){
  let kid=node.k[k];
  if(kid===undefined){const name=node.p+k;kid={name,p:name+'.',i:-1,k:Object.create(null)};node.k[k]=kid;}
  const v=o[k];
  if(v!==null&&typeof v==='object'&&!Array.isArray(v)){walkStore(v,kid);continue;}
  if(kid.i<0)register(kid);
  if(nc===idxArr.length){const b=new Int32Array(nc*2);b.set(idxArr);idxArr=b;cellArr.length=nc*2;}
  idxArr[nc]=kid.i;cellArr[nc]=cellOf(v);nc++;
 }
}
// Pass 2 of two-pass: place this row's cells at sorted positions
// in the reused touched/vals buffers.
function walkPlace(o,node){
 for(const k in o){
  const kid=node.k[k],v=o[k];
  if(v!==null&&typeof v==='object'&&!Array.isArray(v)){walkPlace(v,kid);continue;}
  if(cnt===touched.length){const b=new Int32Array(cnt*2);b.set(touched);touched=b;vals.length=cnt*2;}
  touched[cnt]=kid.i;vals[cnt]=cellOf(v);cnt++;
 }
}
if(twoPass){for(let r=0;r<nRows;r++)walkReg(rowsIn[r],root);}
else{for(let r=0;r<nRows;r++){walkStore(rowsIn[r],root);starts[r+1]=nc;}}
const sorted=names.slice().sort(),ncols=sorted.length;
const posOf=new Int32Array(ncols);
for(let p=0;p<ncols;p++)posOf[reg[sorted[p]]]=p;
const header=sorted.map(s=>s.includes('"')?'"'+s.replaceAll('"','""')+'"':Q.test(s)?'"'+s+'"':s);
const outPath=outDir+'/'+file.replace(/\.in$/,'.out');
// Sparse stored table: comma-filled Buffer, cells at byte offsets.
if(!twoPass&&nRows>0&&ncols>0&&nc*6<nRows*ncols){
 for(let j=0;j<nc;j++)idxArr[j]=posOf[idxArr[j]];
 let total=ncols;
 for(let q=0;q<ncols;q++)total+=Buffer.byteLength(header[q]);
 const cellBytes=new Uint32Array(nc);
 for(let j=0;j<nc;j++)cellBytes[j]=Buffer.byteLength(cellArr[j]);
 const rowOff=new Uint32Array(nRows+1);rowOff[0]=total;
 let maxCnt=0;
 for(let r=0;r<nRows;r++){
  const c=starts[r+1]-starts[r];
  if(c>maxCnt)maxCnt=c;
  let len=ncols;
  for(let j=starts[r];j<starts[r+1];j++)len+=cellBytes[j];
  total+=len;rowOff[r+1]=total;
 }
 if(total<=67108864&&maxCnt<1048576){
  const out=Buffer.alloc(total);out.fill(44);
  let hp=0;
  for(let q=0;q<ncols;q++){hp+=out.write(header[q],hp);hp++;}
  out[hp-1]=10;
  let packed=new Float64Array(1024);
  for(let r=0;r<nRows;r++){
   const s0=starts[r],c=starts[r+1]-s0;
   out[rowOff[r+1]-1]=10;
   if(c===0)continue;
   if(packed.length<c)packed=new Float64Array(c*2);
   for(let j=0;j<c;j++)packed[j]=idxArr[s0+j]*1048576+j;
   const sub=packed.subarray(0,c);sub.sort();
   let p=rowOff[r],prev=0;
   for(let j=0;j<c;j++){
    const pk=sub[j],pos=(pk/1048576)|0;
    p+=pos-prev;prev=pos;
    p+=out.write(cellArr[s0+(pk-pos*1048576)],p);
   }
  }
  fs.writeFileSync(outPath,out);
  process.exit(0);
 }
}
if(twoPass){for(let i=0;i<leaves.length;i++)leaves[i].i=posOf[leaves[i].i];}
else{for(let j=0;j<nc;j++)idxArr[j]=posOf[idxArr[j]];}
const commas=[''];
for(let g=1;g<=ncols;g++)commas.push(commas[g-1]+',');
const cells=new Array(ncols).fill('');let dirty=false;
let out=header.join(',')+'\n';
// Emit touched/vals[0..c): sparse comma runs, dense reused-array join.
function emit(c){
 if(c*4<ncols){
  for(let i=1;i<c;i++){const p=touched[i],v=vals[i];let j=i-1;
   while(j>=0&&touched[j]>p){touched[j+1]=touched[j];vals[j+1]=vals[j];j--;}
   touched[j+1]=p;vals[j+1]=v;}
  let line='',prev=-1;
  for(let i=0;i<c;i++){line+=commas[prev<0?touched[i]:touched[i]-prev]+vals[i];prev=touched[i];}
  out+=line+commas[prev<0?(ncols>0?ncols-1:0):ncols-1-prev]+'\n';
 }else{
  if(dirty&&c<ncols)cells.fill('');
  for(let i=0;i<c;i++)cells[touched[i]]=vals[i];
  out+=cells.join(',')+'\n';
  if(c<ncols){for(let i=0;i<c;i++)cells[touched[i]]='';dirty=false;}
  else dirty=true;
 }
}
if(twoPass){
 for(let r=0;r<nRows;r++){cnt=0;walkPlace(rowsIn[r],root);emit(cnt);}
}else{
 for(let r=0;r<nRows;r++){
  const s0=starts[r],c=starts[r+1]-s0;
  if(c*4>=ncols){
   if(dirty&&c<ncols)cells.fill('');
   for(let j=s0;j<s0+c;j++)cells[idxArr[j]]=cellArr[j];
   out+=cells.join(',')+'\n';
   if(c<ncols){for(let j=s0;j<s0+c;j++)cells[idxArr[j]]='';dirty=false;}
   else dirty=true;
  }else{
   if(c>touched.length){touched=new Int32Array(c);vals=new Array(c);}
   for(let j=0;j<c;j++){touched[j]=idxArr[s0+j];vals[j]=cellArr[s0+j];}
   emit(c);
  }
 }
}
fs.writeFileSync(outPath,out);
