(() => {
  'use strict';
  const panel=document.getElementById('mt-panel');
  if(!panel || panel.querySelector('.mt-panel-body'))return;

  const content=document.createElement('div');
  content.className='mt-panel-body';
  const focused=document.activeElement;
  content.append(...panel.childNodes);panel.append(content);
  if(focused && content.contains(focused))focused.focus({preventScroll:true});

  const reset=panel.querySelector('.mt-size-reset');
  const header=content.querySelector('.mt-head'),form=content.querySelector('form');
  const narrow=matchMedia('(max-width:600px), (pointer:coarse) and (max-height:600px)');
  let width=null,height=null,drag=null;
  const clamp=(value,min,max)=>Math.round(Math.min(max,Math.max(min,value)));

  function makeHandle(edge,label,orientation){
    const grip=document.createElement('div');
    grip.className='mt-grip mt-grip-'+edge;grip.dataset.edge=edge;
    if(orientation){
      grip.tabIndex=0;grip.setAttribute('role','separator');
      grip.setAttribute('aria-label',label);grip.setAttribute('aria-controls','mt-panel');
      grip.setAttribute('aria-orientation',orientation);
      grip.title=edge==='top'?'上下拖动调整高度，也可用上下方向键':'左右拖动调整宽度，也可用左右方向键';
    }else{
      grip.setAttribute('aria-hidden','true');grip.title='斜向拖动调整宽度和高度';
    }
    grip.addEventListener('pointerdown',beginDrag);
    grip.addEventListener('pointermove',moveDrag);
    grip.addEventListener('pointerup',endDrag);
    grip.addEventListener('pointercancel',cancelDrag);
    grip.addEventListener('lostpointercapture',endDrag);
    grip.addEventListener('keydown',keyResize);
    panel.append(grip);
    return grip;
  }
  const top=makeHandle('top','调整答疑面板高度','horizontal');
  const left=makeHandle('left','调整答疑面板宽度','vertical');
  makeHandle('corner','同时调整高度和宽度');

  function bounds(){
    const style=getComputedStyle(panel),v=window.visualViewport;
    const w=v?.width||document.documentElement.clientWidth,h=v?.height||window.innerHeight;
    const gap=narrow.matches?6:14;
    const maxW=Math.max(1,Math.floor(w-(parseFloat(style.scrollPaddingLeft)||gap)-(parseFloat(style.scrollPaddingRight)||gap)));
    const maxH=Math.max(1,Math.floor(h-(parseFloat(style.scrollPaddingTop)||gap)-(parseFloat(style.scrollPaddingBottom)||gap)));
    return {maxW,maxH,minW:Math.min(maxW,320),minH:Math.min(maxH,260)};
  }
  function setRange(handle,minimum,maximum,current,axis){
    handle.setAttribute('aria-valuemin',minimum);handle.setAttribute('aria-valuemax',maximum);
    handle.setAttribute('aria-valuenow',current);handle.setAttribute('aria-valuetext',axis+' '+current+' 像素');
  }
  function measure(){
    if(panel.hidden)return;
    const b=bounds(),r=panel.getBoundingClientRect();
    // When a fixed composer would hide the reading area, scroll the content as one page.
    panel.classList.toggle('mt-size-compact',r.height<header.offsetHeight+form.offsetHeight+118);
    setRange(top,Math.min(b.minH,Math.round(r.height)),b.maxH,Math.round(r.height),'高度');
    setRange(left,Math.min(b.minW,Math.round(r.width)),b.maxW,Math.round(r.width),'宽度');
  }
  function fit(){
    const b=bounds(),v=window.visualViewport;
    const bottom=v?Math.max(0,window.innerHeight-v.offsetTop-v.height):0;
    const right=v?Math.max(0,document.documentElement.clientWidth-v.offsetLeft-v.width):0;
    panel.style.setProperty('--mt-fit-height',b.maxH+'px');panel.style.setProperty('--mt-fit-width',b.maxW+'px');
    const tutor=panel.parentElement;
    tutor.style.setProperty('--mt-view-bottom',bottom+'px');tutor.style.setProperty('--mt-view-right',right+'px');
    if(width!==null && !narrow.matches)panel.style.setProperty('--mt-sized-width',clamp(width,b.minW,b.maxW)+'px');
    else panel.style.removeProperty('--mt-sized-width');
    if(height!==null)panel.style.setProperty('--mt-sized-height',clamp(height,b.minH,b.maxH)+'px');
    else panel.style.removeProperty('--mt-sized-height');
    panel.classList.toggle('mt-sized-height',height!==null);
    reset.hidden=width===null && height===null;
    measure();
  }
  function beginDrag(e){
    if(drag || !e.isPrimary || e.button!==0)return;
    const grip=e.currentTarget,r=panel.getBoundingClientRect();
    drag={grip,id:e.pointerId,x:e.clientX,y:e.clientY,w:r.width,h:r.height,width,height,b:bounds()};
    grip.setPointerCapture(e.pointerId);panel.classList.add('mt-resizing');
    e.preventDefault();
  }
  function moveDrag(e){
    if(!drag || drag.id!==e.pointerId)return;
    const edge=drag.grip.dataset.edge;
    if(edge!=='top' && !narrow.matches)width=clamp(drag.w+drag.x-e.clientX,drag.b.minW,drag.b.maxW);
    if(edge!=='left')height=clamp(drag.h+drag.y-e.clientY,drag.b.minH,drag.b.maxH);
    fit();
  }
  function endDrag(e){
    if(!drag || drag.id!==e.pointerId)return;
    const {grip,id}=drag;drag=null;panel.classList.remove('mt-resizing');
    if(grip.hasPointerCapture(id))grip.releasePointerCapture(id);
  }
  function cancelDrag(e){
    if(!drag || drag.id!==e.pointerId)return;
    width=drag.width;height=drag.height;endDrag(e);fit();
  }
  function keyResize(e){
    const isHeight=e.currentTarget===top;
    if(!isHeight && narrow.matches)return;
    const b=bounds(),r=panel.getBoundingClientRect();
    const min=isHeight?b.minH:b.minW,max=isHeight?b.maxH:b.maxW;
    const amount=e.shiftKey?48:12;
    let value=isHeight?r.height:r.width;
    if(e.key===(isHeight?'ArrowUp':'ArrowLeft'))value+=amount;
    else if(e.key===(isHeight?'ArrowDown':'ArrowRight'))value-=amount;
    else if(e.key==='Home')value=min;
    else if(e.key==='End')value=max;
    else return;
    e.preventDefault();e.stopPropagation();
    if(isHeight)height=clamp(value,min,max);else width=clamp(value,min,max);
    fit();
  }
  reset.onclick=()=>{width=null;height=null;fit();top.focus({preventScroll:true});};
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && drag){e.preventDefault();e.stopImmediatePropagation();cancelDrag({pointerId:drag.id});}
  },true);
  window.addEventListener('resize',fit,{passive:true});
  window.visualViewport?.addEventListener('resize',fit,{passive:true});
  if(window.visualViewport)window.visualViewport.addEventListener('scroll',fit,{passive:true});
  const observer=new ResizeObserver(measure);
  for(const node of [panel,header,form])observer.observe(node);
  fit();
})();
