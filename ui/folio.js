/* 力学讲义 | 只增强已有界面。所有路由、资源地址与习题数据均由原阅读器维护。 */
(() => {
'use strict';
const $=(s,within=document)=>within.querySelector(s);
const $$=(s,within=document)=>Array.from(within.querySelectorAll(s));
const icon=path=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+path+'</svg>';
const search=icon('<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>');
const spread=icon('<path d="M3 4.5h18v15H3zM14 5v14m-7-9 3 2-3 2"/>');
const book=icon('<path d="M12 6.5C9.3 4.9 6.2 4.6 2.5 5v13c3.8-.6 6.9-.3 9.5 1.4 2.6-1.7 5.7-2 9.5-1.4V5c-3.5-.4-6.7-.1-9.5 1.5Zm0 0v13"/>');
function pendulum(){
  let ticks='';
  for(let a=-65;a<=65;a+=2.5){
    const major=a%10===0;
    ticks+='<path transform="rotate('+a+' 135 20)" d="M135 152v'+(major?6:3)+'" opacity="'+(major?.75:.35)+'"/>';
  }
  return '<svg class="folio-plate" aria-hidden="true" viewBox="0 0 270 178" fill="none" xmlns="http://www.w3.org/2000/svg">'+
    '<defs><pattern id="folio-grid" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M0 14V0h14" stroke="currentColor" stroke-width=".65" opacity=".22"/></pattern><pattern id="folio-hatch" width="4" height="4" patternTransform="rotate(37)" patternUnits="userSpaceOnUse"><path d="M0 0v4" stroke="#fff8df" stroke-width="1"/></pattern></defs>'+
    '<path fill="url(#folio-grid)" d="M16 5h238v162H16z"/><g stroke="currentColor" stroke-width="1.1">'+ticks+
    '<path d="M18.1 74.4a129 129 0 0 0 233.8 0" opacity=".65"/><path d="M135 20v144m0-144L54.8 114" stroke-dasharray="4 4" opacity=".62"/>'+
    '<circle cx="54.8" cy="114" r="10" fill="#fcfaf2" stroke-dasharray="3 3"/><circle cx="135" cy="143.5" r="10" fill="#fffdf7"/><path d="M107 14h56m-51-1 6-6m2 6 6-6m2 6 6-6m2 6 6-6m2 6 6-6m2 6 6-6M135 14v6"/>'+
    '<path d="m135 20 80.2 94" stroke-width="2.15"/><circle cx="135" cy="20" r="3.1" fill="#fcfaf3" stroke-width="2"/><path d="M135 61a41 41 0 0 0 26.6-9.8m-1.8 5.2 2.4-5.8-6.2.6" stroke="#ac4c2d"/>'+
    '<path d="M79 135a117 117 0 0 0 30 10m-5-5.5 5.5 5.5-7.5 2" stroke-width="1.3"/></g>'+
    '<circle cx="215.2" cy="114" r="13" stroke="#83371e" stroke-width="1.6" fill="#b95830"/><circle cx="215.2" cy="114" r="12" fill="url(#folio-hatch)"/><circle cx="211" cy="109" r="2" fill="#fff3de"/>'+
    '<g fill="currentColor" font-family="Georgia,serif" font-style="italic" font-size="16"><text x="116" y="33">O</text><text x="185" y="68">ℓ</text><text x="149" y="77" fill="#a74728">θ</text><text x="233" y="111">m</text></g></svg>';
}
function button(id,html){
  const b=document.createElement('button');b.type='button';if(id)b.id=id;b.innerHTML=html;return b;
}
function init(){
  const retry=$('main.book #retry'),txt=$('#view-text'),scan=$('#view-scan');
  if(retry&&txt&&scan){
    const continued=button('folio-read-text','切到本页文字');
    continued.onclick=()=>{txt.click();txt.focus();};
    retry.before(continued);
    function fallback(){continued.hidden=retry.hidden||scan.getAttribute('aria-pressed')!=='true';}
    const observer=new MutationObserver(fallback);
    observer.observe(retry,{attributes:true,attributeFilter:['hidden']});
    observer.observe(scan,{attributes:true,attributeFilter:['aria-pressed']});
    fallback();return;
  }
  const reader=$('#reader'),body=document.body,header=$('body>header'),items=$('#class-homework-items'),resources=$('#reading-resources');
  if(!reader||!header||!body.classList.contains('lecture-app')||$('#folio-search'))return;
  const cover=document.createElement('section');cover.className='folio-cover';cover.setAttribute('aria-label','讲义扉页');
  cover.innerHTML='<div class="folio-caption"><p class="folio-edition"></p><div class="folio-title"><h1>习题解析</h1><span></span></div></div>'+pendulum();
  const nav=document.createElement('nav');nav.id='folio-lesson-nav';nav.setAttribute('aria-label','本次作业题目');nav.hidden=true;
  const homework=$('#class-homework');
  (homework||reader).before(cover);reader.before(nav);
  const searchBtn=button('folio-search',search+'<span>找题</span><kbd>Ctrl K</kbd>');
  searchBtn.setAttribute('aria-label','搜索题号或关键词');searchBtn.title='搜索题号或关键词（Ctrl / ⌘ + K）';
  searchBtn.onclick=()=>{
    const toggle=$('#directory-toggle'),menu=$('#menu');
    const target=toggle&&toggle.getClientRects().length?toggle:menu;
    if(target&&target.getAttribute('aria-expanded')!=='true')target.click();
    const field=$('#search');if(field){field.focus({preventScroll:true});field.select();}
  };
  const focus=button('folio-focus',spread+'<span>专注</span>');
  function setFocus(on){
    body.classList.toggle('folio-focused',on);
    focus.setAttribute('aria-pressed',String(on));
    $('span',focus).textContent=on?'展开助教':'专注';
    focus.title=on?'恢复助教分栏':'收起助教，专注阅读';
  }
  setFocus(false);focus.onclick=()=>setFocus(!body.classList.contains('folio-focused'));
  header.append(searchBtn,focus);
  document.addEventListener('click',e=>{if(e.target.closest('.mt-pick,.mt-show-tutor'))setFocus(false);},true);
  const brand=$('#brand');
  if(brand){brand.insertAdjacentHTML('afterbegin',book);brand.title='回到全书目录';}
  const cfg=$('a[href="/setup"]',header);
  if(cfg){cfg.setAttribute('aria-label',cfg.textContent);cfg.title=cfg.textContent;cfg.classList.add('folio-setup');cfg.insertAdjacentHTML('afterbegin',icon('<path d="M3 7h5m4 0h9M3 17h10m4 0h4"/><circle cx="10" cy="7" r="2.3"/><circle cx="15" cy="17" r="2.3"/>'));}
  const number=()=>$('#reader article[id^="card-"]')?.id.slice(5)||'';
  let prompts;
  function tutor(){
    const tip=$('#mt-panel .mt-empty-tip'),field=$('#mt-question');
    if(!tip||!field||prompts)return;
    prompts=document.createElement('section');prompts.className='folio-prompts';
    prompts.setAttribute('aria-label','把提问草稿填入输入框');
    prompts.innerHTML='<h3>想从哪一步开始？</h3><p>点一下填入草稿，修改后再发送。</p>';
    const tips=[
      ['先画图，再列方程','请先画出示意图，说明各个量的方向，再解释第一条方程是怎么列出来的。'],
      ['给我一点提示，先别说答案','请先给我一个提示，让我自己继续算。不要直接告诉我最后的答案。'],
      ['帮我检查推导','请沿用我的方法，找出推导里第一处不成立的地方，并说明原因。我的推导是：']
    ];
    for(const [title,text] of tips){
      const row=button('',title+icon('<path d="M4 12h15m-6-6 6 6-6 6"/>'));
      row.onclick=()=>{
        const id=number();
        if(field.value||field.disabled||field.readOnly){field.focus();return;}
        field.value=(/^\d+-\d+$/.test(id)?'关于习题 '+id+'，':'')+text;
        field.dispatchEvent(new Event('input',{bubbles:true}));field.focus();
      };prompts.append(row);
    }
    tip.before(prompts);
    const update=()=>{prompts.hidden=!!field.value||field.disabled||field.readOnly||tip.hidden;};
    field.addEventListener('input',update);
    new MutationObserver(update).observe(field,{attributes:true,attributeFilter:['disabled','readonly']});
    new MutationObserver(update).observe(tip,{attributes:true,attributeFilter:['hidden']});
    update();
  }
  function lesson(){
    const current=number();
    const links=items?$$('a',items).map(a=>({id:a.dataset.card||(a.hash||'').slice(1),title:a.textContent.trim()})).filter(i=>/^\d+-\d+$/.test(i.id)):[];
    nav.hidden=!links.some(i=>i.id===current);
    if(nav.hidden)return;
    const back=button('','今日作业');back.dataset.card='home';nav.replaceChildren(back);
    for(const item of links){
      const b=button('',item.id);b.title=item.title;b.setAttribute('aria-label',item.title);
      b.dataset.card=item.id;if(item.id===current)b.setAttribute('aria-current','page');
      nav.append(b);
    }
  }
  function folder(){
    if(!items)return;
    for(const a of $$('a',items)){
      if($('.folio-num',a))continue;
      const id=a.dataset.card||(a.hash||'').slice(1),title=a.textContent.trim();
      if(!/^\d+-\d+$/.test(id)||!title.startsWith(id))continue;
      const n=document.createElement('span'),t=document.createElement('span');n.className='folio-num';n.textContent=id;t.className='folio-label';t.textContent=title.slice(id.length).trim();
      a.replaceChildren(n,' ',t);
    }
    lesson();
  }
  function page(){
    const home=reader.classList.contains('resource-home');
    cover.hidden=!home;
    if(home){
      const title=$('h1',reader),edition=$('.eyebrow',reader);
      $('.folio-edition',cover).textContent=edition?.textContent||'舒幼生《力学（物理类）》第二版';
      $('.folio-title h1',cover).textContent=title?.textContent||'习题解析';
      const chapters=window.mechanicsBook?.chapters||[];
      const count=chapters.reduce((sum,ch)=>sum+Number(ch.count||0),0);
      $('.folio-title span',cover).textContent=count?chapters.length+' 章   /   '+count+' 题':'';
      if(resources&&resources.parentElement!==cover)cover.append(resources);
      const resume=$('[data-resume]',reader);
      $('.folio-resume',cover)?.remove();
      if(resume){
        const jump=resume.cloneNode(true);jump.className='folio-resume';$('.folio-caption',cover).append(jump);
        resume.hidden=true;
      }
      for(const tile of $$('.chapter-tile',reader)){
        const ch=chapters.find(c=>c.n==tile.dataset.card.split('-')[0]);
        if(!ch||$('.folio-total',tile))continue;
        const total=document.createElement('span');total.className='folio-total';total.textContent=ch.count?ch.count+' 题':'导引';tile.append(total);
      }
    }
    lesson();tutor();
  }
  new MutationObserver(page).observe(reader,{childList:true,attributes:true,attributeFilter:['class']});
  if(items)new MutationObserver(folder).observe(items,{childList:true});
  if(!$('#mt-panel')){
    const observer=new MutationObserver(()=>{if($('#mt-panel')){observer.disconnect();tutor();}});
    observer.observe(body,{childList:true});
  }
  body.classList.add('folio-mounted');
  folder();page();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();