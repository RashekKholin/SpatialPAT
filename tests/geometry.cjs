
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const source = html.split('<script>')[1].split('const app=document')[0];
const {nextQuestion} = Function(source + ';return {nextQuestion};')();
const normalize = points => {
 const minX = Math.min(...points.map(p => p[0]));
 const minY = Math.min(...points.map(p => p[1]));
 return [...new Set(points.map(p => [p[0]-minX,p[1]-minY].join(',')))].sort().join(';');
};
function equivalent(a,b) {
 return [-1,1].some(sign => [0,1,2,3].some(turns => {
  const rotated = a.map(([x,y]) => {
   let p = [x*sign,y];
   for(let i=0;i<turns;i++) p=[p[1],-p[0]];
   return p;
  });
  return normalize(rotated)===normalize(b);
 }));
}
function random(seed) {
 let state=seed>>>0;
 return n => {state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*n)};
}
const texts = svg => [...svg.matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map(m=>m[1]);
let checked=0;
for(let type=0;type<6;type++) for(let level=0;level<3;level++) for(let seed=0;seed<300;seed++) {
 const q=nextQuestion(type,seed,level);
 assert.equal(new Set(q.choices).size,q.choices.length);
 assert.ok(q.key>=0 && q.key<q.choices.length);
 assert.ok(!q.diagram.includes('NaN'));
 if(type===0 && q.evidence.kind==='profile'){
  const lengths=p=>p.map((a,i)=>{const b=p[(i+1)%p.length];return Math.hypot(a[0]-b[0],a[1]-b[1]).toFixed(7)}).sort().join(',');
  const correct=lengths(q.evidence.shape);
  assert.equal(q.evidence.options.filter(p=>lengths(p)===correct).length,1);
  assert.equal(lengths(q.evidence.options[q.key]),correct);
 }
 if(type===0 && q.evidence.kind==='projection') {
  const projections=[[1,2],[0,2],[0,1]].map(pair=>q.evidence.cubes.map(c=>pair.map(i=>c[i])));
  const valid=q.evidence.options.map(o=>projections.some(p=>equivalent(o,p)));
  assert.equal(valid.filter(Boolean).length,1);
  assert.ok(valid[q.key]);
 }
 if(type===1 && !q.prompt.includes("plate")) {
  const heights=q.why.match(/Front heights are ([\d, ]+)/)[1].split(',').map(Number);
  const target=q.why.match(/end heights ([\d, ]+)/)[1].split(',').map(Number);
  const valid=q.choices.map(option=>{
   const polygons=[...option.matchAll(/points="([^"]+)"/g)];
   const depths=polygons.map(m=>{const ys=m[1].split(' ').map(p=>Number(p.split(',')[1]));return Math.round((Math.max(...ys)-Math.min(...ys))/17)});
   return target.every((height,depth)=>Math.max(...heights.filter((v,i)=>depths[i]>depth))===height);
  });
  assert.equal(valid.filter(Boolean).length,1);assert.ok(valid[q.key]);
 }
 if(type===2) {
  const angles=[...q.diagram.matchAll(/d="M ([^"]+)"/g)].map(m=>{
   const v=m[1].replaceAll('L','').trim().split(/\s+/).map(Number);
   const a=[v[0]-v[2],v[1]-v[3]],b=[v[4]-v[2],v[5]-v[3]];
   return Math.acos((a[0]*b[0]+a[1]*b[1])/(Math.hypot(...a)*Math.hypot(...b)));
  });
  const order=[0,1,2,3].sort((a,b)=>angles[a]-angles[b]).map(i=>i+1).join(' → ');
  assert.equal(q.choices[q.key],order);
 }
 if(type===3) {
  const circles=svg=>[...svg.matchAll(/<circle cx="([^"]+)" cy="([^"]+)"/g)].map(m=>[(Number(m[1])-30)/12,(Number(m[2])-8)/12]);
  const punch=circles(q.diagram).at(-1);
  let expected=[];
  for(let x=.5;x<6;x++)for(let y=.5;y<6;y++){
   let a=q.diagram.includes('right third')?Math.min(x,8-x):Math.min(x,6-x),b=Math.min(y,6-y);
   if(q.diagram.includes('over the diagonal')&&a>b)[a,b]=[b,a];
   if(a===punch[0]&&b===punch[1])expected.push([x,y]);
  }
  const signature=p=>p.map(v=>v.join(',')).sort().join(';');
  const valid=q.choices.map(c=>signature(circles(c))===signature(expected));
  assert.equal(valid.filter(Boolean).length,1);assert.ok(valid[q.key]);
 }
 if(type===4 && !q.audit) {
  const rand=random(seed),size=4,occupied=new Set();
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const height=1+rand(level+2);
   for(let z=0;z<height;z++)occupied.add([x,y,z].join(','));
  }
  const target=1+rand(4);let count=0;
  for(const key of occupied){
   const p=key.split(',').map(Number);
   let exposed=0;
   for(const delta of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1]])
    if(!occupied.has(p.map((v,i)=>v+delta[i]).join(',')))exposed++;
   if(exposed===target)count++;
  }
  assert.equal(Number(q.choices[q.key]),count);
 }
 if(type===5 && !q.prompt.includes("prism")) {
  const labels=texts(q.diagram);
  // Fold the net around its center B. The front B, upper tab E,
  // and right neighbor C form the reference visible corner.
  const normals=[[-1,0,0],[0,0,1],[1,0,0],[0,0,-1],[0,1,0],[0,-1,0]];
  const valid=q.choices.map(option=>{
   const [top,left,right]=texts(option).map(label=>normals[labels.indexOf(label)]);
   const cross=[top[1]*left[2]-top[2]*left[1],top[2]*left[0]-top[0]*left[2],top[0]*left[1]-top[1]*left[0]];
   return cross.every((v,i)=>v===right[i]);
  });
  assert.equal(valid.filter(Boolean).length,1);assert.ok(valid[q.key]);
 }

 if(q.audit){
 const {units,target}=q.audit;
 const occupied=new Set(units.map(p=>p.join(',')));
 const total=units.filter(([x,y,z])=>[[x-1,y,z],[x+1,y,z],[x,y-1,z],[x,y+1,z],[x,y,z+1]].filter(p=>!occupied.has(p.join(','))).length===target).length;
 assert.ok(total>0);assert.equal(Number(q.choices[q.key]),total);
 assert.ok(!q.diagram.includes('height table'));
 }
 if(q.prompt.includes('plate?')){
 const diagrams=q.diagram.match(/<svg[\s\S]*?<\/svg>/g);
 const circle=diagrams[0].match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/);
 const center=q.prompt.includes('front view')?Number(circle[1]):Number(circle[2])+2;
 const path=v=>v.match(/<path d="([^"]+)"/)[1];
 const supplied=path(diagrams[1]);
 const match=q.choices.map(v=>{
 const drawing=path(v);
 return drawing.split(' ')[1]==center-Number(circle[3]) && drawing.replace(/M [\d.]+/g,'M x')===supplied.replace(/M [\d.]+/g,'M x');
 });
 assert.equal(match.filter(Boolean).length,1);assert.ok(match[q.key]);
 }
 if(q.prompt.includes('triangular prism')){
 const net=texts(q.diagram);
 assert.deepEqual(texts(q.choices[q.key]),[net[4],net[2],net[1]]);
 }

 checked++;
}
console.log(checked+' questions passed geometric checks across six sections and three difficulties.');
