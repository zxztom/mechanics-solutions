addEventListener('DOMContentLoaded', () => {
  'use strict';
  const status = document.getElementById('class-homework-status');
  const source = document.getElementById('class-homework-source');
  const items = document.getElementById('class-homework-items');
  const archive = document.getElementById('class-homework-archive');
  const history = document.getElementById('class-homework-history');
  const count = document.getElementById('class-homework-count');
  const button = document.getElementById('class-homework-refresh');
  const snapshot = JSON.parse(document.getElementById('class-homework-snapshot').textContent);
  const cards = JSON.parse(document.getElementById('reader-catalog').textContent).cards;
  const titles = new Map(cards.filter(card => card.kind==='problem').map(card => [card.id, card.title]));
  const date = new Intl.DateTimeFormat('zh-CN', {year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',timeZone:'Asia/Shanghai',hourCycle:'h23'});
  let signature = '', checking = false;

  function node(parent,tag,content,cls){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(content)el.textContent=content;
    parent.append(el);
    return el;
  }
  function links(parent, questions, expanded){
    for(const label of questions){
      const id=label.normalize('NFKC').trim().replace(/\s+/g,'').replace(/[—–−]/g,'-');
      const row=node(parent,'li','');
      if(!titles.has(id)){row.textContent=label;continue;}
      const title=id+' '+titles.get(id);
      const link=node(row,'a',expanded?title:id);
      link.href='#'+id;
      link.dataset.card=id;
      if(!expanded)link.setAttribute('aria-label',title);
    }
  }
  function detailsText(entry){
    return entry.title+(entry.due?' · 截止 '+entry.due:'')+(entry.note?' · '+entry.note:'');
  }
  function render(data){
    const next=JSON.stringify(data);
    if(next===signature)return;
    signature=next;
    const expanded=new Set(Array.from(history.querySelectorAll('details[open]'), row=>row.dataset.title));
    const focused=document.activeElement.closest('#class-homework a');
    const lastFocused=focused?.dataset.card;
    status.textContent=detailsText(data);
    if(data.source==='checklist'){
      source.textContent='来源：本机课程清单 · 上次核对 '+date.format(new Date(data.checkedAt));
    }else{
      const reason=data.bridgeState==='unreadable'?'本机清单暂时无法读取':'尚未读到本机课程清单';
      source.textContent='来源：发布版作业快照 · '+reason+'，上次核对：暂无本机记录';
    }
    items.replaceChildren();
    links(items,data.questions,true);
    history.replaceChildren();
    for(const work of data.history){
      const section=node(history,'details','','hw-archive-item');
      section.dataset.title=work.title;
      section.open=expanded.has(work.title);
      const heading=node(section,'summary',work.title);
      node(heading,'span',work.questions.length?work.questions.length+' 题':'预习','hw-count');
      if(work.questions.length)links(node(section,'ul',''),work.questions,false);
      if(work.due)node(section,'p','截止 '+work.due);
      if(work.note)node(section,'p',work.note);
    }
    count.textContent='共 '+data.history.length+' 次';
    archive.hidden=!data.history.length;
    if(lastFocused)document.querySelector('#class-homework a[data-card="'+CSS.escape(lastFocused)+'"]')?.focus({preventScroll:true});
  }
  async function refresh(){
    if(checking)return;
    checking=true;
    button.disabled=true;
    try{
      const response=await fetch('/homework',{cache:'no-store',signal:AbortSignal.timeout(5000)});
      if(!response.ok)throw new Error('local bridge unavailable');
      const data=await response.json();
      render(data);
    }catch{render({...snapshot,bridgeState:'unreadable'});}
    finally{checking=false;button.disabled=false;}
  }
  button.addEventListener('click',refresh);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  setInterval(()=>{if(!document.hidden)refresh();},30000);
  render(snapshot);
  refresh();
});
