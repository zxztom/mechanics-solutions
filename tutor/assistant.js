(() => {
  'use strict';
  if (document.getElementById('mechanics-tutor')) return;
  const assets = new URL('.', document.currentScript.src);
  const sharedApi = 'https://mechanics-study-tutor.pdk5f9j4rr.chatgpt.site';
  const localReader=location.hostname==='127.0.0.1' && location.pathname.startsWith('/book/');
  let api=localReader?location.origin:'', pair='';
  const providers = {
    ecnu:{name:'DeepSeek 娘',service:'华师大 ChatECNU',link:'https://chat.ecnu.edu.cn/'},
    gemini:{name:'Gemini 娘',service:'Google AI Studio',link:'https://aistudio.google.com/prompts/new_chat'}
  };
  const style = document.createElement('link');
  style.rel='stylesheet'; style.href=new URL('assistant.css',assets); document.head.append(style);
  const root=document.createElement('div'); root.id='mechanics-tutor';
  root.innerHTML='<button type="button" class="mt-pet" aria-controls="mt-panel" aria-expanded="false"><img alt=""><span></span></button>'+
    '<button type="button" class="mt-pick" hidden>问助教</button>'+
    '<section id="mt-panel" role="dialog" aria-label="力学答疑" hidden><header class="mt-head"><img alt=""><div><strong>力学答疑</strong><small></small></div><button type="button" class="mt-close" aria-label="收起问答">×</button></header>'+
    '<div class="mt-tabs" role="group" aria-label="选择助教"><button type="button" data-provider="ecnu">DeepSeek 娘</button><button type="button" data-provider="gemini">Gemini 娘</button></div>'+
    '<div class="mt-scroll"><div class="mt-account"><a class="mt-guide" target="_blank" rel="noopener">第一次用？申请个人 API</a><button type="button" class="mt-connect">连接本机</button><button type="button" class="mt-shared">使用站长额度</button></div>'+
    '<div class="mt-pair" hidden><label>本机阅读器显示的临时连接码<input type="password" aria-label="临时连接码" autocomplete="off" maxlength="55" placeholder="端口.连接码"></label><button type="button">连接</button></div>'+
    '<div class="mt-thread"></div><div class="mt-context" hidden><div><strong>引用讲义</strong><button type="button" class="mt-remove">移除</button></div><p></p><img hidden alt="框选的题图"></div></div>'+
    '<form><div class="mt-tools"><button type="button" class="mt-area">框选讲义</button><button type="button" class="mt-reset">新对话</button></div>'+
    '<textarea rows="2" maxlength="1600" aria-label="你的力学问题" placeholder="哪一步没看懂？也可以写“第243页附注为什么这样写？”"></textarea>'+
    '<div class="mt-book" aria-live="polite"></div>'+
    '<p class="mt-status" role="status"></p><div class="mt-foot"><small class="mt-privacy"></small><button class="mt-send" type="submit">提问</button></div>'+
    '<div class="mt-fallback" hidden><button type="button" class="mt-copy">复制问题与引用</button><a target="_blank" rel="noopener noreferrer"></a></div></form>'+
    '<footer><a target="_blank" rel="noopener" href="https://github.com/Pal-AI-Lab/Coopanion">角色绘制 · Coopanion</a></footer></section>'+
    '<div class="mt-layer" hidden><button type="button" class="mt-cancel">拖出选区 · 点此取消</button><div class="mt-rect" hidden></div></div>';
  document.body.append(root);
  const el=s=>root.querySelector(s), panel=el('#mt-panel'), pet=el('.mt-pet'), pick=el('.mt-pick'), layer=el('.mt-layer'), rect=el('.mt-rect');
  const field=el('textarea'), status=el('.mt-status'), thread=el('.mt-thread'), scroll=el('.mt-scroll');
  let provider='ecnu', quote='', image='', selection=null, quota=null, busy=false, start=null, mathReady, contextPage='', returnFocus=null, offline=false, selectionPdf=0;
  const chats={ecnu:[],gemini:[]};
  const reader=()=>document.querySelector('#reader')||document.querySelector('main')||document.body;
  const viewPdf=()=>Number(document.body.dataset.textbookPdfPage)||0;
  const place=()=>[document.title,document.querySelector('#location')?.textContent,location.search,location.hash].filter(Boolean).join(' · ').slice(0,250);
  const bookHref=new URL('../textbook/index.html',assets);
  let books, bookLoading=null, preparedLink=null, previewTimer;
  function loadBooks(){
    if(!bookLoading)bookLoading=import(new URL('book-pages.mjs',assets).href).then(module=>books=module).catch(()=>{bookLoading=null;throw new Error('教材页码索引加载失败，请刷新后重试。');});
    return bookLoading;
  }
  function references(question,module){
    const explicit=module.parsePageNumbers(question);
    if(explicit.length)return explicit;
    if(selectionPdf && (quote||image))return [selectionPdf];
    if(viewPdf())return [viewPdf()];
    if(quote||image)return [];
    const last=chats[provider].at(-1);
    return last?.scope===place()?(last.sources||[]).map(s=>s.pdf):[];
  }
  function sourceAnchor(module,pdf){
    const a=document.createElement('a');a.href=module.pageLink(pdf);a.textContent=module.pageLabel(pdf);
    a.target='_blank';a.rel='noopener';return a;
  }
  function describeBooks(){
    const node=el('.mt-book');node.replaceChildren();
    try{
      const pdfs=books?references(field.value,books):[];
      if(pdfs.length){
        node.append('提问时附上 ');
        for(const pdf of pdfs)node.append(sourceAnchor(books,pdf),' ');
      }else{
        const a=document.createElement('a');a.href=bookHref;a.target='_blank';a.rel='noopener';a.textContent='查看原书';
        node.append('写“第243页”即可按页提问。',a);
      }
    }catch(err){node.textContent=err.message;}
  }
  function payloadInput(question,withImage){
    return {question,withImage,selectionText:quote,selectionImage:image};
  }
  async function attachBook(input){
    const module=await loadBooks();
    const pdfs=references(input.question,module);
    return module.bookContext({...input,pdfs});
  }
  const plainMessage=(question,attached)=>[quote||image?contextPage:place(),attached.quote,(image||attached.sources.length)?'（文字提问不会附图。需要核对公式或图示时，请在对话中另附原图。）':'',question].filter(Boolean).join('\n\n');
  function previewBook(){
    preparedLink=null;clearTimeout(previewTimer);describeBooks();
    if(!books||!field.value.trim()||provider!=='ecnu')return;
    const question=field.value.trim(), signature=campusSignature();
    try{if(!references(question,books).length)return;}catch{return;}
    previewTimer=setTimeout(async()=>{
      try{
        const attached=await attachBook(payloadInput(question,false));
        if(campusSignature()===signature)preparedLink={signature,message:plainMessage(question,attached)};
      }catch{}
    },260);
  }
  function campusSignature(){return JSON.stringify([field.value.trim(),quote,!!image,contextPage,selectionPdf,place(),provider,chats[provider].length]);}
  field.addEventListener('input',previewBook);
  document.addEventListener('textbookpagechange',()=>{if(selectionPdf && selectionPdf!==viewPdf())setQuote('');previewBook();});
  const clean=text=>text.replace(/[\t \u00a0]+/g,' ').replace(/\s*\n\s*/g,'\n').trim().slice(0,3500);
  function refresh() {
    const config=providers[provider];
    const personal=api && api!==sharedApi;
    const guide=el('.mt-guide');
    guide.href=localReader?'/setup':new URL('guide.html#'+provider,assets);
    guide.textContent=localReader?'管理我的个人密钥':'申请与使用个人 API';
    el('.mt-connect').hidden=localReader;
    el('.mt-connect').textContent=pair?'断开本机':'连接本机';
    el('.mt-shared').hidden=localReader;
    el('.mt-shared').textContent=api===sharedApi?'返回个人额度':'使用站长额度';
    el('.mt-shared').disabled=el('.mt-connect').disabled=busy;
    for (const img of [pet.querySelector('img'),el('.mt-head img')]) img.src=new URL(provider+'.png',assets);
    pet.querySelector('span').textContent='问'+config.name;
    pet.setAttribute('aria-label','向'+config.name+'提问');
    el('.mt-head small').textContent=config.service;
    for(const btn of root.querySelectorAll('[data-provider]')) {
      btn.setAttribute('aria-pressed',String(btn.dataset.provider===provider)); btn.disabled=busy;
    }
    el('.mt-privacy').textContent='提问时将问题及引用发给'+config.service;
    const fallback=el('.mt-fallback a');
    fallback.href=config.link; fallback.textContent=provider==='ecnu'?'用校园账号发送文字提问':'打开 Google AI Studio';
    const waiting=quota && !quota.providers[provider], exhausted=quota && quota.remaining===0;
    el('.mt-fallback').hidden=provider!=='ecnu'&&!(waiting||exhausted||offline);
    el('.mt-send').disabled=busy||!api||!!waiting||!!exhausted||offline;
    el('.mt-area').disabled=el('.mt-reset').disabled=busy;
    status.textContent=busy?'正在解答…':offline?'当前网络连不上站内答疑。':waiting?'站长尚未启用这位助教。':exhausted?'今日全站额度已用完，北京时间零点恢复。':quota?'今日全站剩余 '+quota.remaining+' / '+quota.limit+' 次':'';
    if(provider==='gemini' && quota?.geminiRestricted){
      status.textContent='当前访问地区未开放 Gemini 站内答疑，可切换到 DeepSeek 娘。';el('.mt-fallback').hidden=true;
    }else if(provider==='gemini' && (waiting||offline)) status.textContent+=' Google AI Studio 仅面向其支持地区。';
    if(!busy && !api)status.textContent='使用自己的额度：先看申请指南，再连接本机。';
    if(!busy && personal){
      status.textContent=offline?'未连上本机。请打开个人阅读器，或在本机讲义中提问。':waiting?'请在本机设置中填写这家模型的个人密钥。':quota?'使用我的个人额度，由本机直接发送。':'正在连接本机…';
    }
    if(!busy && api===sharedApi && quota?.providers[provider] && !exhausted)status.textContent='站长共享额度 · '+quota.remaining+' / '+quota.limit+' 次';
  }
  async function checkStatus(){
    const target=api;
    if(!target)return;
    try{
      const r=await fetch(target+'/status',{cache:'no-store',headers:pair?{'X-Reader-Session':pair}:{},signal:AbortSignal.timeout(6000)});
      if(!r.ok) throw new Error();
      const q=await r.json(); if(!q.providers) throw new Error();
      if(target===api){quota=q; offline=false;refresh();}
    }catch{if(target===api){offline=true;quota=null;refresh();}}
  }
  function show(){
    if(panel.hidden) returnFocus=document.activeElement;
    panel.hidden=false; pet.hidden=true; pet.setAttribute('aria-expanded','true'); pick.hidden=true;
    refresh();previewBook();loadBooks().then(previewBook).catch(err=>el('.mt-book').textContent=err.message);field.focus({preventScroll:true});checkStatus();
  }
  function hide(){
    panel.hidden=true; pet.hidden=false; pet.setAttribute('aria-expanded','false');
    (returnFocus?.isConnected && !returnFocus.hidden && returnFocus!==document.body ? returnFocus:pet).focus({preventScroll:true});
  }
  function setQuote(text,img='',page=place()){
    quote=clean(text); image=img; contextPage=page;
    selectionPdf=quote||image?viewPdf():0;
    const card=el('.mt-context'); card.hidden=!quote&&!image;
    card.querySelector('p').textContent=quote; const preview=card.querySelector('img');
    preview.hidden=!image; if(image)preview.src=image; else preview.removeAttribute('src');previewBook();
  }
  function loadMath(){
    if(window.katex) return Promise.resolve(window.katex);
    if(!mathReady) mathReady=new Promise(resolve=>{
      const s=document.createElement('script'); s.src=new URL('katex.js',assets);
      s.onload=()=>resolve(window.katex); s.onerror=()=>resolve(null); document.head.append(s);
    });
    return mathReady;
  }
  async function renderText(node,text){
    node.textContent=text;
    const pattern=/\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)|\$\$([\s\S]*?)\$\$|\$([^$\n]+)\$/g;
    const matches=[...text.matchAll(pattern)];
    if(!matches.length)return;
    const katex=await loadMath(); if(!katex)return;
    let pos=0;const frag=document.createDocumentFragment();
    for(const m of matches){
      frag.append(text.slice(pos,m.index));const span=document.createElement('span');
      katex.render(m[1]??m[2]??m[3]??m[4],span,{displayMode:m[1]!=null||m[3]!=null,throwOnError:false,trust:false,maxSize:20,maxExpand:500});
      frag.append(span);pos=m.index+m[0].length;
    }
    frag.append(text.slice(pos));node.replaceChildren(frag);
  }
  function drawChat(){
    thread.replaceChildren();
    for(const m of chats[provider]){
      const p=document.createElement('div');p.className='mt-'+m.role;
      if(m.role==='assistant')renderText(p,m.text);else p.textContent=m.text;
      thread.append(p);
      if(m.sources?.length && books){
        const cited=document.createElement('small');cited.className='mt-cited';cited.append('随问题发送：');
        for(const s of m.sources)cited.append(sourceAnchor(books,s.pdf),s.scan?'（图文） ':'（仅 OCR） ');
        thread.append(cited);
      }
    }
    scroll.scrollTop=scroll.scrollHeight;
  }
  function withSelection(){
    const sel=getSelection();
    if(!sel?.rangeCount||sel.isCollapsed) return null;
    const r=sel.getRangeAt(0);
    if(!reader().contains(r.commonAncestorContainer)||root.contains(r.commonAncestorContainer))return null;
    const container=document.createElement('div');container.append(r.cloneContents());
    for(const k of container.querySelectorAll('.katex'))k.replaceWith(k.querySelector('annotation')?.textContent||k.textContent);
    for(const k of container.querySelectorAll('.katex-mathml,script,style'))k.remove();
    const parent=r.commonAncestorContainer.nodeType===1?r.commonAncestorContainer:r.commonAncestorContainer.parentElement;
    const whole=parent.closest('.katex')?.querySelector('annotation')?.textContent;
    return {text:clean(whole||container.textContent||sel.toString()),rect:r.getBoundingClientRect(),page:place()};
  }
  function positionPick(){
    if(!panel.hidden||!layer.hidden){pick.hidden=true;return;}
    selection=withSelection();pick.hidden=!selection?.text;
    if(!pick.hidden){pick.style.left=Math.max(4,Math.min(innerWidth-90,selection.rect.left))+'px';pick.style.top=Math.max(3,Math.min(innerHeight-42,selection.rect.top-39))+'px';}
  }
  document.addEventListener('selectionchange',positionPick);
  window.addEventListener('scroll',()=>{pick.hidden=true;},{passive:true});
  pick.onpointerdown=e=>e.preventDefault();
  pick.onclick=()=>{if(selection)setQuote(selection.text,'',selection.page);show();};
  pet.onclick=()=>{const s=withSelection();if(s)setQuote(s.text,'',s.page);show();};
  el('.mt-close').onclick=hide;
  for(const btn of root.querySelectorAll('[data-provider]'))btn.onclick=()=>{provider=btn.dataset.provider;drawChat();refresh();previewBook();};
  el('.mt-remove').onclick=()=>setQuote('');
  function switchAccount(endpoint,token=''){
    api=endpoint;pair=token;quota=null;offline=false;chats.ecnu=[];chats.gemini=[];drawChat();el('.mt-pair').hidden=true;refresh();previewBook();checkStatus();
  }
  el('.mt-shared').onclick=()=>switchAccount(api===sharedApi?'':sharedApi);
  el('.mt-connect').onclick=()=>{
    if(pair){switchAccount('');return;}
    el('.mt-pair').hidden=!el('.mt-pair').hidden;if(!el('.mt-pair').hidden)el('.mt-pair input').focus();
  };
  el('.mt-pair button').onclick=()=>{
    const input=el('.mt-pair input'),match=/^(\d{1,5})\.([A-Za-z0-9_-]{32})$/.exec(input.value.trim());
    if(!match||Number(match[1])>65535||Number(match[1])<1024){status.textContent='请粘贴本机阅读器显示的连接码。模型密钥应填在本机设置页。';input.value='';return;}
    input.value='';switchAccount('http://127.0.0.1:'+match[1],match[2]);
  };
  el('.mt-reset').onclick=()=>{chats[provider]=[];field.value='';setQuote('');drawChat();refresh();field.focus();};
  const overlap=(a,b)=>a.width>0&&a.height>0&&a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom;
  function cropped(img,b){
    const a=img.getBoundingClientRect(), x=Math.max(a.left,b.left), y=Math.max(a.top,b.top);
    const w=Math.min(a.right,b.right)-x,h=Math.min(a.bottom,b.bottom)-y;
    if(w<3||h<3||!img.naturalWidth)return '';
    const canvas=document.createElement('canvas'),scale=Math.min(1.6,760/Math.max(w,h));
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,(x-a.left)*img.naturalWidth/a.width,(y-a.top)*img.naturalHeight/a.height,w*img.naturalWidth/a.width,h*img.naturalHeight/a.height,0,0,canvas.width,canvas.height);
    const data=canvas.toDataURL('image/jpeg',0.72);return data.length<=500000?data:'';
  }
  function extractBox(b){
    const content=reader(), parts=[];let photo='',lastBlock=null,size=0;
    const walk=document.createTreeWalker(content,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
      acceptNode(n){
        if(n.nodeType===1){
          if(n===root||n.matches('nav,button,script,style,footer,[hidden],summary .pill'))return NodeFilter.FILTER_REJECT;
          if(n.matches('.katex,img'))return NodeFilter.FILTER_ACCEPT;
          if(n.getClientRects().length&&!overlap(n.getBoundingClientRect(),b))return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_SKIP;
        }
        return n.textContent.trim()&&!n.parentElement.closest('.katex,script,style')?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;
      }
    });
    let n;while(size<3500&&(n=walk.nextNode())){
      let chunk='', node=n.nodeType===1?n:n.parentElement;
      if(n.nodeType===1){
        if(!overlap(n.getBoundingClientRect(),b))continue;
        if(n.matches('img')){if(!photo){try{photo=cropped(n,b);}catch{}}chunk=n.alt||'';}
        else chunk=n.querySelector('annotation')?.textContent||'';
      }else{
        const r=new Range();r.selectNodeContents(n);
        if(!Array.from(r.getClientRects()).some(a=>overlap(a,b)))continue;
        for(let i=0;i<n.length&&chunk.length<3500;i++){r.setStart(n,i);r.setEnd(n,i+1);if(overlap(r.getBoundingClientRect(),b))chunk+=n.data[i];}
      }
      if(!chunk)continue;const block=node.closest('p,li,td,th,h1,h2,h3,h4,figure');
      if(block!==lastBlock)parts.push('\n');parts.push(chunk);lastBlock=block;size+=chunk.length;
    }
    return {text:clean(parts.join('')),image:photo};
  }
  function finishBox(){layer.hidden=true;rect.hidden=true;start=null;show();}
  el('.mt-area').onclick=()=>{panel.hidden=true;layer.hidden=false;el('.mt-cancel').focus();};
  el('.mt-cancel').onclick=finishBox;
  layer.onpointerdown=e=>{if(e.target.closest('button')||!e.isPrimary||e.button!==0)return;
    start={x:e.clientX,y:e.clientY};layer.setPointerCapture(e.pointerId);rect.hidden=false;box(e);};
  function box(e){
    const left=Math.min(start.x,e.clientX),top=Math.min(start.y,e.clientY),right=Math.max(start.x,e.clientX),bottom=Math.max(start.y,e.clientY);
    Object.assign(rect.style,{left:left+'px',top:top+'px',width:right-left+'px',height:bottom-top+'px'});
    return {left,top,right,bottom};
  }
  layer.onpointermove=e=>{if(start)box(e);};
  layer.onpointerup=e=>{if(!start)return;const result=extractBox(box(e));finishBox();
    if(result.text||result.image)setQuote(result.text,result.image);else status.textContent='选区里没有可引用的内容，再框一次正文或题图。';};
  layer.onpointercancel=()=>{if(start)finishBox();};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!layer.hidden)finishBox();else if(!panel.hidden)hide();}});
  el('.mt-fallback a').onclick=async e=>{
    if(provider!=='ecnu')return;
    if(!field.value.trim()){e.preventDefault();status.textContent='先写下问题，再用校园账号发送。';field.focus();return;}
    const question=field.value.trim(),signature=campusSignature();
    try{
      let message;
      if(preparedLink?.signature===signature) message=preparedLink.message;
      else if(books && !references(question,books).length) message=plainMessage(question,{quote,sources:[]});
      else{
        e.preventDefault();status.textContent='正在准备随问题发送的教材文字…';
        const attached=await attachBook(payloadInput(question,false));
        if(campusSignature()!==signature)return;
        preparedLink={signature,message:plainMessage(question,attached)};
        status.textContent='文字已就绪，再点一次“用校园账号发送文字提问”即可。';return;
      }
      e.currentTarget.href='https://chat.ecnu.edu.cn/html/#/chat?submit='+encodeURIComponent(message);
    }catch(err){e.preventDefault();status.textContent=err.message;}
  };
  el('.mt-copy').onclick=async()=>{
    const question=field.value.trim();let attached;
    try{attached=await attachBook(payloadInput(question,false));}catch(err){status.textContent=err.message;return;}
    try{await navigator.clipboard.writeText(plainMessage(question,attached));status.textContent='已复制问题和引用文字。';}
    catch{status.textContent='浏览器无法复制，请手动选中文本复制。';}
  };
  field.onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();if(!el('.mt-send').disabled)el('form').requestSubmit();}};
  el('form').onsubmit=async e=>{
    e.preventDefault();const question=field.value.trim();if(!question){field.focus();return;}
    if(busy||el('.mt-send').disabled)return;
    busy=true;refresh();
    try{
      const scope=place(),selectedPlace=quote||image?contextPage:scope;
      const attached=await attachBook(payloadInput(question,true));
      const history=chats[provider].slice(-4).map(m=>({role:m.role,text:m.text.slice(0,2400)}));
      const response=await fetch(api+'/ask',{method:'POST',headers:{'Content-Type':'application/json',...(pair?{'X-Reader-Session':pair}:{})},signal:AbortSignal.timeout(70000),
        body:JSON.stringify({provider,question,quote:attached.quote,image:attached.image,page:selectedPlace,history})});
      const data=await response.json();
      if(!response.ok||!data.answer)throw new Error(data.error||'问答服务暂时不可用。');
      chats[provider].push({role:'user',text:question},{role:'assistant',text:data.answer,sources:attached.sources,scope});field.value='';drawChat();busy=false;refresh();previewBook();checkStatus();
    }catch(err){busy=false;refresh();status.textContent=err instanceof TypeError?'无法连接问答服务，可以复制问题到官方对话。':err.message;el('.mt-fallback').hidden=false;}
  };
  refresh();
})();
