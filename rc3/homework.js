addEventListener('DOMContentLoaded', () => {
  'use strict';
  const status = document.getElementById('class-homework-status');
  const source = document.getElementById('class-homework-source');
  const items = document.getElementById('class-homework-items');
  const archive = document.getElementById('class-homework-archive');
  const history = document.getElementById('class-homework-history');
  const count = document.getElementById('class-homework-count');
  const button = document.getElementById('class-homework-refresh');
  const toggle = document.getElementById('class-homework-website');
  const syncButton = document.getElementById('class-homework-sync');
  const syncStatus = document.getElementById('class-homework-sync-status');
  const actionNote = document.getElementById('class-homework-action-note');
  const snapshot = JSON.parse(document.getElementById('class-homework-snapshot').textContent);
  const cards = JSON.parse(document.getElementById('reader-catalog').textContent).cards;
  const titles = new Map(cards.filter(card => card.kind==='problem').map(card => [card.id, card.title]));
  const date = new Intl.DateTimeFormat('zh-CN', {year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',timeZone:'Asia/Shanghai',hourCycle:'h23'});
  let signature = '', reading, mutating = false, refreshTimer, current;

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
  function schedule(delay){
    clearTimeout(refreshTimer);
    refreshTimer=setTimeout(()=>{if(!document.hidden)refresh();},delay);
  }
  function websiteControls(data, ready){
    const site=data.site||{enabled:false,status:'off'};
    toggle.checked=site.enabled;
    toggle.disabled=!ready||mutating;
    syncButton.hidden=!site.enabled;
    syncButton.disabled=mutating||site.status==='syncing';
    const labels={off:'网站同步已关闭',pending:'等待首次同步',syncing:'正在同步班级网站',
      ok:'已读取班级网站',unchanged:'网站作业没有更新',older:'网站返回较旧的作业，已保留较新的记录',
      network:'暂时连不上班级网站，已保留原作业',invalid:'网站作业格式不正确，已保留原作业',
      storage:'无法保存同步状态，请检查本机设置'};
    const label=(labels[site.status]||labels.off)+(site.lastSuccess?' · 上次成功 '+date.format(new Date(site.lastSuccess)):'');
    const message=label+(site.autoPaused?' · 本次自动重试已结束，可点「立即同步」':'');
    if(syncStatus.textContent!==message)syncStatus.textContent=message;
    if(ready&&site.enabled&&['pending','syncing'].includes(site.status))schedule(650);
  }
  function render(data){
    const {site,...readingState}=data;
    const next=JSON.stringify(readingState);
    if(next===signature)return;
    signature=next;
    const expanded=new Set(Array.from(history.querySelectorAll('details[open]'), row=>row.dataset.title));
    const focused=document.activeElement.closest('#class-homework a');
    const lastFocused=focused?.dataset.card;
    status.textContent=detailsText(data);
    if(data.source==='checklist'){
      source.textContent='来源：本机清单 · 上次成功核对 '+date.format(new Date(data.bridgeCheckedAt));
    }else if(data.source==='website'){
      source.textContent='来源：班级网站';
    }else{
      source.textContent='来源：随包附带的作业快照';
    }
    if(data.bridgeState==='unreadable')source.textContent+=' · 本机清单暂时无法读取';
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
  function refresh(){
    if(reading)return reading;
    button.disabled=true;
    reading=(async()=>{
      try{
        const response=await fetch('/homework',{cache:'no-store',signal:AbortSignal.timeout(5000)});
        if(!response.ok)throw new Error('local reader unavailable');
        current=await response.json();
        websiteControls(current,true);
        render(current);
      }catch{
        websiteControls(current||snapshot,false);
        actionNote.textContent='暂时读不到本机讲义状态，当前显示不变。';
      }finally{reading=undefined;button.disabled=false;}
    })();
    return reading;
  }
  async function change(endpoint, payload){
    if(mutating)return;
    mutating=true;
    actionNote.textContent='';
    toggle.disabled=true;
    syncButton.disabled=true;
    try{
      const response=await fetch('/homework/'+endpoint,{method:'POST',
        headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(5000)});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||'请刷新讲义后重试。');
      if(result.result==='cooldown')actionNote.textContent='刚核对过网站，请等 30 秒再试。';
    }catch(error){actionNote.textContent=error.message||'暂时不能修改，请重试。';}
    finally{
      mutating=false;
      if(reading)await reading;
      await refresh();
    }
  }
  button.addEventListener('click',()=>{actionNote.textContent='';refresh();});
  toggle.addEventListener('change',()=>change('preference',{enabled:toggle.checked}));
  syncButton.addEventListener('click',()=>change('sync',{}));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  setInterval(()=>{if(!document.hidden)refresh();},30000);
  render(snapshot);
  websiteControls(snapshot,false);
  refresh();
});
