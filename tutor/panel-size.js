(() => {
  'use strict';
  const divider=document.querySelector('#mechanics-tutor .mt-divider');
  if(!divider || divider.dataset.ready)return;
  divider.dataset.ready='true';
  const wide=matchMedia('(min-width: 1000px)'),storageKey='mechanics-tutor-v1:side-width';
  let preferred=null,drag=null;
  try {
    const saved=Number(localStorage.getItem(storageKey));
    if(Number.isFinite(saved) && saved>=320)preferred=saved;
  }catch{}
  function limits(){
    const viewport=document.documentElement.clientWidth;
    return {max:Math.floor(Math.min(viewport-540,viewport*.56)),standard:Math.round(Math.min(600,Math.max(360,viewport*.36)))};
  }
  function constrain(value){
    return Math.max(320,Math.min(limits().max,Math.round(value)));
  }
  function paint(){
    const line=document.body.style;
    if(!wide.matches || preferred===null)line.removeProperty('--mt-side-width');
    else line.setProperty('--mt-side-width',constrain(preferred)+'px');
    if(!wide.matches)return;
    const {standard,max}=limits(),width=constrain(preferred??standard);
    divider.setAttribute('aria-valuemin','320');divider.setAttribute('aria-valuemax',String(max));
    divider.setAttribute('aria-valuenow',String(width));divider.setAttribute('aria-valuetext','助教栏宽 '+width+' 像素');
  }
  function save(){
    try{
      if(preferred===null)localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey,String(preferred));
    }catch{}
  }
  function restore(){preferred=null;paint();save();}
  function stop(saveChange){
    if(!drag)return;
    const {id,original}=drag;drag=null;
    if(!saveChange){preferred=original;paint();}else save();
    document.body.classList.remove('mt-divider-dragging');
    if(divider.hasPointerCapture(id))divider.releasePointerCapture(id);
  }
  divider.addEventListener('pointerdown',e=>{
    if(!wide.matches || drag || e.button!==0 || !e.isPrimary)return;
    drag={id:e.pointerId,x:e.clientX,width:Number(divider.getAttribute('aria-valuenow')),original:preferred};
    divider.setPointerCapture(e.pointerId);divider.focus({preventScroll:true});
    document.body.classList.add('mt-divider-dragging');e.preventDefault();
  });
  divider.addEventListener('pointermove',e=>{
    if(!drag || drag.id!==e.pointerId)return;
    preferred=constrain(drag.width+drag.x-e.clientX);paint();
  });
  divider.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId)stop(true);});
  divider.addEventListener('pointercancel',e=>{if(drag?.id===e.pointerId)stop(false);});
  divider.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)stop(true);});
  divider.addEventListener('dblclick',restore);
  divider.addEventListener('keydown',e=>{
    if(!wide.matches)return;
    if(e.key==='Escape' && drag){e.preventDefault();e.stopPropagation();stop(false);return;}
    if(e.key==='Enter'){e.preventDefault();restore();return;}
    const step=e.shiftKey?48:12,current=Number(divider.getAttribute('aria-valuenow'));
    const next={ArrowLeft:current+step,ArrowRight:current-step,Home:320,End:limits().max}[e.key];
    if(typeof next!=='number')return;
    e.preventDefault();e.stopPropagation();preferred=constrain(next);paint();save();
  });
  wide.addEventListener('change',()=>{stop(true);paint();});
  window.addEventListener('resize',paint,{passive:true});
  paint();
})();
