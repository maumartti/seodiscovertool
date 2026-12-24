'use strict';
// Lightweight dependency-free accessible chart renderer. Existing HTML bars remain as fallback.
(()=>{
 const fmtLang={en:'en-US',es:'es-ES',de:'de-DE',fr:'fr-FR',it:'it-IT',pt:'pt-BR'}[document.documentElement.lang]||'en-US';
 const number=new Intl.NumberFormat(fmtLang,{maximumFractionDigits:0});
 function mount(host){
  if(host.dataset.mounted)return;
  let items;try{items=JSON.parse(host.dataset.series)}catch{return}
  if(!Array.isArray(items)||!items.some(x=>Number.isFinite(x.value)&&x.value>=0))return;
  host.dataset.mounted='yes';
  const fallback=host.querySelector('.chart-fallback'),wrap=document.createElement('div');wrap.className='chart-canvas-wrap';
  const canvas=document.createElement('canvas');canvas.tabIndex=0;canvas.setAttribute('aria-label',host.getAttribute('aria-label')||'Chart');canvas.setAttribute('role','img');
  const tip=document.createElement('div');tip.className='chart-tip';tip.hidden=true;tip.setAttribute('role','status');
  wrap.append(canvas,tip);host.append(wrap);
  const ctx=canvas.getContext('2d');if(!ctx){wrap.remove();return}
  fallback?.setAttribute('hidden','');
  let selected=-1,points=[],frame=null;
  function draw(){
   if(!host.isConnected){observer?.disconnect();return}
   const width=Math.max(280,wrap.clientWidth),height=host.classList.contains('traffic-history-chart')?300:240,dpr=Math.min(2,window.devicePixelRatio||1);
   canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);canvas.style.width=width+'px';canvas.style.height=height+'px';
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
   const left=host.classList.contains('traffic-history-chart')?86:58,right=15,top=24,bottom=40,w=width-left-right,h=height-top-bottom,base=height-bottom;
   const max=Math.max(1,...items.map(r=>Number.isFinite(r.value)?r.value:0)),magnitude=10**Math.floor(Math.log10(max)),step=Math.max(1,Math.ceil(max/4/magnitude*2)*magnitude/2),ceiling=Math.max(step*4,max);
   ctx.font='11px system-ui,sans-serif';ctx.textBaseline='middle';
   for(let i=0;i<=4;i++){
    const val=ceiling*i/4,y=base-i*h/4;ctx.strokeStyle='#dbe5f3';ctx.setLineDash(i===0?[]:[3,5]);ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(width-right,y);ctx.stroke();ctx.setLineDash([]);
    ctx.textAlign='right';ctx.fillStyle='#60728c';ctx.fillText(number.format(val),left-8,y);
   }
   const gap=w/Math.max(1,items.length);points=items.map((r,i)=>({x:left+gap*(i+.5),y:base-(Number.isFinite(r.value)?r.value:0)/ceiling*h,valid:Number.isFinite(r.value),r}));
   if(host.dataset.chart==='line'){
    // Draw only consecutive known data; never join across a missing observation.
    const segments=[];let current=[];
    points.forEach(p=>{if(p.valid)current.push(p);else if(current.length){segments.push(current);current=[]}});if(current.length)segments.push(current);
    for(const segment of segments){
     const grad=ctx.createLinearGradient(0,top,0,base);grad.addColorStop(0,'#4384ed4f');grad.addColorStop(1,'#4384ed05');
     ctx.beginPath();ctx.moveTo(segment[0].x,base);segment.forEach(p=>ctx.lineTo(p.x,p.y));ctx.lineTo(segment.at(-1).x,base);ctx.closePath();ctx.fillStyle=grad;ctx.fill();
     ctx.beginPath();segment.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle='#2965df';ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.stroke();ctx.lineWidth=1;
     segment.forEach(p=>{ctx.beginPath();ctx.arc(p.x,p.y,3.6,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#2965df';ctx.lineWidth=2;ctx.stroke();ctx.lineWidth=1});
    }
   }else{
    for(const [i,p] of points.entries())if(p.valid){const bar=Math.min(32,gap*.66),bh=Math.max(p.r.value===0?0:2,base-p.y);ctx.fillStyle=i<3?(host.dataset.palette==='rankings'?'#efb82c':'#20a687'):i<6?'#4d85ee':'#9abaff';ctx.fillRect(p.x-bar/2,base-bh,bar,bh)}
   }
   ctx.font='11px system-ui,sans-serif';ctx.fillStyle='#60728c';ctx.textAlign='center';ctx.textBaseline='top';
   points.forEach((p,i)=>{if(width>595||items.length<=6||i%2===0||i===items.length-1)ctx.fillText(String(p.r.label),p.x,base+11,Math.max(gap*1.6,40))});
   if(selected>=0&&points[selected]){
    const p=points[selected];ctx.strokeStyle='#244f9d';ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(p.x,top);ctx.lineTo(p.x,base);ctx.stroke();ctx.setLineDash([]);
    if(p.valid){ctx.beginPath();ctx.arc(p.x,p.y,6,0,Math.PI*2);ctx.fillStyle='#154eac';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();ctx.lineWidth=1}
    tip.textContent=p.r.label+' · '+(p.valid?number.format(p.r.value):'—');tip.hidden=false;tip.style.left=Math.max(4,Math.min(width-142,p.x-65))+'px';tip.style.top=Math.max(1,p.y-37)+'px';
   }else tip.hidden=true;
  }
  function schedule(){if(frame!==null)cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=null;draw()})}
  canvas.addEventListener('pointermove',e=>{const x=e.clientX-canvas.getBoundingClientRect().left;selected=points.reduce((best,p,i)=>best<0||Math.abs(p.x-x)<Math.abs(points[best].x-x)?i:best,-1);schedule()});
  canvas.addEventListener('pointerleave',()=>{selected=-1;schedule()});
  canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End','Escape'].includes(e.key))return;e.preventDefault();selected=e.key==='Escape'?-1:e.key==='Home'?0:e.key==='End'?items.length-1:Math.min(items.length-1,Math.max(0,selected+(e.key==='ArrowRight'?1:-1)));schedule()});
  canvas.addEventListener('blur',()=>{selected=-1;schedule()});
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(schedule):null;observer?.observe(wrap);draw();
 }
 globalThis.SEOCharts={render:root=>{if(root?.querySelectorAll)root.querySelectorAll('[data-chart]').forEach(mount)}};
})();
