/* Optional metric grid. CN-PC-3217420 world_area; same projection as the pins. */
(function(root){
 'use strict';
 const key='promilia-map-meter-grid-enabled';
 // Native texture = 8192². Values are sceneSize and mapOffset, not a fitted scale.
 const areas=Object.freeze({
  'tc-100000':Object.freeze({size:2100,x:11,z:-44}),
  'tc-101000':Object.freeze({size:2500,x:600,z:600})
 });
 let enabled=false,main=null;
 try{enabled=localStorage.getItem(key)==='true'}catch{}
 function geometry(mapId,config){
  const area=areas[mapId];if(!area)return null;
  const bounds=config?.bounds||[[0,0],[8192,8192]];
  const south=Math.min(bounds[0][0],bounds[1][0]),north=Math.max(bounds[0][0],bounds[1][0]);
  const west=Math.min(bounds[0][1],bounds[1][1]),east=Math.max(bounds[0][1],bounds[1][1]);
  if(![south,north,west,east].every(Number.isFinite)||north<=south||east<=west)return null;
  const lines=[];
  for(const axis of ['x','z']){
   const offset=area[axis],low=offset-area.size/2,high=offset+area.size/2;
   for(let value=Math.ceil(low/50)*50;value<=high;value+=50){
    const fraction=.5+(value-offset)/area.size;
    const at=axis==='x'?west+fraction*(east-west):south+fraction*(north-south);
    lines.push({axis,meters:value,major:value%250===0,points:axis==='x'?[[south,at],[north,at]]:[[at,west],[at,east]]});
   }
  }
  return {mapId,bounds:[[south,west],[north,east]],lines};
 }
 function createController(map){
  const paneName='meterGridPane';
  if(!map.getPane(paneName)){const pane=map.createPane(paneName);pane.style.zIndex='350';pane.style.pointerEvents='none'}
  const Grid=root.L.Layer.extend({
   onAdd(){
    this.canvas=root.L.DomUtil.create('canvas','map-meter-grid-canvas leaflet-zoom-hide',map.getPane(paneName));
    this.canvas.style.pointerEvents='none';this.canvas.setAttribute('aria-hidden','true');
    map.on('move zoom resize viewreset',this.queue,this);this.queue();
   },
   onRemove(){map.off('move zoom resize viewreset',this.queue,this);cancelAnimationFrame(this.frame);this.frame=0;this.canvas.remove();this.canvas.width=this.canvas.height=0},
   queue(){if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.draw()})},
   draw(){
    if(!this._map||!this.data)return;
    const size=map.getSize(),ratio=Math.min(2,root.devicePixelRatio||1),c=this.canvas;
    const width=Math.round(size.x*ratio),height=Math.round(size.y*ratio);
    if(c.width!==width||c.height!==height){c.width=width;c.height=height;c.style.width=size.x+'px';c.style.height=size.y+'px'}
    root.L.DomUtil.setPosition(c,map.containerPointToLayerPoint([0,0]));
    const ctx=c.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,size.x,size.y);
    ctx.save();
    const a=map.latLngToContainerPoint(this.data.bounds[0]),b=map.latLngToContainerPoint(this.data.bounds[1]);
    ctx.beginPath();ctx.rect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(a.x-b.x),Math.abs(a.y-b.y));ctx.clip();
    for(const major of [false,true]){
     ctx.beginPath();
     for(const line of this.data.lines){if(line.major!==major)continue;const p=map.latLngToContainerPoint(line.points[0]),q=map.latLngToContainerPoint(line.points[1]);ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y)}
     ctx.strokeStyle='rgba(248,255,255,.6)';ctx.lineWidth=major?3.5:2.5;ctx.stroke();
     ctx.strokeStyle=major?'rgba(35,137,190,.95)':'rgba(58,153,203,.8)';ctx.lineWidth=major?1.7:.9;ctx.stroke();
    }
    ctx.restore();
   }
  });
  const layer=new Grid();let signature='';
  return {
   update(context,value=enabled){
    const data=geometry(context?.mapId,context?.config),next=JSON.stringify([context?.mapId,data?.bounds,value]);
    if(signature===next)return;signature=next;layer.data=data;
    if(data&&value){if(!map.hasLayer(layer))layer.addTo(map);else layer.queue()}else if(map.hasLayer(layer))layer.remove();
   },
   state(){return {visible:map.hasLayer(layer),lineCount:layer.data?.lines.length||0,mapId:layer.data?.mapId||null}},
   destroy(){if(map.hasLayer(layer))layer.remove()}
  };
 }
 function save(value){
  if(typeof value!=='boolean')return {enabled};enabled=value;
  try{localStorage.setItem(key,String(enabled))}catch{}
  root.dispatchEvent(new CustomEvent('map-meter-grid-settings',{detail:{enabled}}));
  return {enabled};
 }
 function mountMain(){
  if(main||typeof map==='undefined'||!map||typeof currentMapId==='undefined')return;
  main=createController(map);
  const label=document.createElement('label');label.className='map-meter-grid-controls';label.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0;font-size:14px;line-height:1.6;cursor:pointer';
  const input=document.createElement('input');input.type='checkbox';input.id='map-meter-grid-enabled';input.style.cssText='width:18px;height:18px;flex:0 0 auto';
  const text=document.createElement('span');text.textContent='显示50米网格';
  const note=document.createElement('small');note.style.cssText='flex-basis:100%;opacity:.8';
  label.title='按游戏XZ水平坐标每50米绘制，每250米加粗';label.append(input,text,note);
  const anchor=document.getElementById('desktop-pin-controls')||document.querySelector('#map-select')?.closest('.map-switcher')||document.querySelector('#map-select')?.closest('.section');
  if(anchor)anchor.append(label);else document.querySelector('#map-select')?.closest('.map-picker')?.after(label);
  input.onchange=()=>save(input.checked);
  const refresh=()=>{
   const supported=!!areas[currentMapId];input.checked=enabled;input.disabled=!supported;
   note.textContent=supported?'每格50×50米 · 每250米加粗':'仅新芽山谷、弗利斯城邦支持50米网格';
   main.update({mapId:currentMapId,config:MAP_CONFIGS[currentMapId]});
  };
  root.addEventListener('map-meter-grid-settings',refresh);
  root.addEventListener('storage',event=>{if(event.key===key){enabled=event.newValue==='true';refresh()}});
  root.addEventListener('promilia:map-loaded',refresh);
  map.on('moveend zoomend layeradd',refresh);refresh();
 }
 root.MapMeterGrid=Object.freeze({geometry,createController,save,settings:()=>({enabled}),state:()=>main?.state()||null});
 const start=()=>setTimeout(mountMain,0);
 root.addEventListener('promilia:map-ready',mountMain);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window);
