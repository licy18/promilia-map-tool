const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const context={document:{readyState:'loading',addEventListener(){}},localStorage:{getItem:()=>null,setItem(){}},dispatchEvent(){},addEventListener(){},CustomEvent:class{}};
context.window=context;vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/map-meter-grid.js'),'utf8'),context);
const grid=context.MapMeterGrid;
test('fresh profile is opt-in and unsupported map has no assumed scale',()=>{
 assert.equal(grid.settings().enabled,false);assert.equal(grid.geometry('tc-200000'),null);assert.equal(grid.geometry('tc-100010'),null);
 grid.save(true);assert.equal(grid.settings().enabled,true);grid.save('false');assert.equal(grid.settings().enabled,true);grid.save(false);
});
test('50m grid matches independent native world-to-pixel reference coordinates',()=>{
 for(const [id,size,ox,oz,count]of [['tc-100000',2100,11,-44,84],['tc-101000',2500,600,600,102]]){
  const data=grid.geometry(id);assert.equal(data.lines.length,count);
  for(const line of data.lines){
   const [p,q]=line.points,axis=line.axis==='x'?1:0;
   assert.equal(p[axis],q[axis]);
   const meters=(p[axis]/8192-.5)*size+(line.axis==='x'?ox:oz);
   assert(Math.abs(meters-line.meters)<1e-9);assert.equal(line.major,line.meters%250===0);
  }
  for(const axis of ['x','z']){
   const lines=data.lines.filter(l=>l.axis===axis);
   for(let n=1;n<lines.length;n++)assert(Math.abs(lines[n].points[0][axis==='x'?1:0]-lines[n-1].points[0][axis==='x'?1:0]-8192*50/size)<1e-9);
  }
 }
 const origin=grid.geometry('tc-100000').lines.find(l=>l.axis==='x'&&l.meters===0);
 assert(Math.abs(origin.points[0][1]-4053.089523809524)<1e-9);
 const north=grid.geometry('tc-100000').lines.find(l=>l.axis==='z'&&l.meters===1000);
 assert(Math.abs((8192-north.points[0][0])-23.405714285714286)<1e-9);
});
