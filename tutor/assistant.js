(() => {
  'use strict';
  if (document.getElementById('mechanics-tutor')) return;
  const assets = new URL('.', document.currentScript.src);
  const sharedApi = 'https://mechanics-study-tutor.pdk5f9j4rr.chatgpt.site';
  const localReader=location.hostname==='127.0.0.1' && location.pathname.startsWith('/book/');
  const prefKey='mechanics-tutor-v1:';
  function preference(name){try{return sessionStorage.getItem(prefKey+name);}catch{return null;}}
  function remember(name,value){try{sessionStorage.setItem(prefKey+name,value);}catch{}}
  let api=localReader?location.origin:(preference('account')==='personal'?'':sharedApi), pair='';
  const providers = {
    ecnu:{name:'DeepSeek',service:'华师大 ChatECNU',label:'DeepSeek V4.1 Flash',version:'DeepSeek-V4.1-Flash-1017',model:'ecnu-max',avatar:'ecnu',campus:true,guide:'ecnu'},
    ecnuplus:{name:'千问',service:'华师大 ChatECNU',label:'Qwen3.8-Flash-Next',model:'ecnu-plus',avatar:'qwen',campus:true,guide:'ecnu'},
    deepseek:{name:'DeepSeek',service:'DeepSeek 开放平台',label:'DeepSeek V4.1 Flash',version:'DeepSeek-V4.1-Flash-1017',model:'deepseek-flash',avatar:'ecnu',guide:'deepseek'},
    bailian:{name:'千问',service:'阿里云百炼（北京）',label:'Qwen3.7-Plus',model:'qwen3.7-plus',avatar:'qwen',guide:'bailian'},
    gemini:{name:'Gemini',service:'Google AI Studio',label:'Gemini 4 Hydrogen',model:'gemini-4-hydrogen',avatar:'gemini',guide:'gemini'}
  };
  const style = document.createElement('link');
  style.rel='stylesheet'; style.href=new URL('assistant.css',assets); document.head.append(style);
  const root=document.createElement('div'); root.id='mechanics-tutor';
  root.innerHTML='<button type="button" class="mt-pet" aria-controls="mt-panel" aria-expanded="false"><img alt=""><span></span></button>'+
    '<button type="button" class="mt-pick" hidden>问助教</button>'+
    '<section id="mt-panel" role="dialog" aria-label="力学答疑" hidden><header class="mt-head"><img alt=""><div><strong>力学答疑</strong><small></small></div><button type="button" class="mt-help" aria-expanded="false" aria-controls="mt-help-content">怎么用</button><button type="button" class="mt-close" aria-label="收起问答">×</button></header>'+
    '<div class="mt-scroll"><div class="mt-config"><label for="mt-model">模型与接口</label><select id="mt-model" class="mt-model" aria-label="选择模型和接口"></select><small class="mt-model-id"></small>'+
    '<p class="mt-intro" hidden>共享额度由站长提供，点击发送时才会把问题和引用交给模型。</p>'+
    '<details class="mt-account-options"><summary>额度与连接设置</summary><div class="mt-account"><button type="button" class="mt-connect">连接本机</button><button type="button" class="mt-shared">使用站长额度</button><a class="mt-guide" target="_blank" rel="noopener">个人接口指南</a></div>'+
    '<div class="mt-pair" hidden><label>临时连接码<input type="password" aria-label="临时连接码" autocomplete="off" maxlength="55" placeholder="端口.连接码"></label><button type="button">连接</button><small>从电脑的个人阅读器复制连接码。平台密钥填在阅读器的本机设置页。</small></div></details></div>'+
    '<div id="mt-help-content" class="mt-help-content" hidden><dl><dt>问跨页题</dt><dd>选中题号或题干，助教会查找相邻页上的题头和续文。发送前可核对下方页码；也可以写「第 206–208 页例 5」指定范围。若同页有几道题，请写出题号或框出想问的一段。</dd>'+
    '<dt>问某个公式</dt><dd>选中一句话后点「问助教」。遇到图形、上下标或识别错误，切换原书的「原页」，再点「框选讲义」把图一起带上。</dd>'+
    '<dt>选择回答方式</dt><dd>校园账号会在 ChatECNU 新页面回答文字问题。想在这里看图、追问，可连接自己的个人阅读器，或使用已启用的站长额度。</dd></dl></div>'+
    '<div class="mt-thread"></div><div class="mt-context" hidden><div><strong>引用讲义</strong><button type="button" class="mt-remove">移除</button></div><p></p><img hidden alt="框选的题图"></div></div>'+
    '<form><div class="mt-tools"><button type="button" class="mt-area">框选讲义</button><button type="button" class="mt-reset">新对话</button></div>'+
    '<textarea rows="2" maxlength="1600" aria-label="你的力学问题" placeholder="哪一步没看懂？也可以写“第243页附注为什么这样写？”"></textarea>'+
    '<div class="mt-book" aria-live="polite"></div>'+
    '<p class="mt-status" role="status"></p><div class="mt-foot"><button class="mt-send" type="submit">提问</button><a class="mt-setup" target="_blank" rel="noopener" hidden>设置个人接口</a><button type="button" class="mt-use-campus" hidden>改用华师大</button>'+
    '<div class="mt-fallback"><a target="_blank" rel="noopener noreferrer"></a><button type="button" class="mt-copy">复制问题与引用</button></div></div><small class="mt-privacy"></small></form>'+
    '<footer><a target="_blank" rel="noopener" href="https://github.com/Pal-AI-Lab/Coopanion">角色绘制 · Coopanion</a></footer></section>'+
    '<div class="mt-layer" hidden><button type="button" class="mt-cancel">拖出选区 · 点此取消</button><div class="mt-rect" hidden></div></div>';
  document.body.append(root);
  const el=s=>root.querySelector(s), panel=el('#mt-panel'), pet=el('.mt-pet'), pick=el('.mt-pick'), layer=el('.mt-layer'), rect=el('.mt-rect');
  const field=el('textarea'), status=el('.mt-status'), thread=el('.mt-thread'), scroll=el('.mt-scroll');
  const picker=el('.mt-model');
  for(const campus of [true,false]){
    const group=document.createElement('optgroup');
    group.label=campus?'华东师范大学':'模型开放平台';
    for(const [id,config] of Object.entries(providers)){
      if(Boolean(config.campus)===campus)group.append(new Option(config.service+' · '+config.label,id));
    }
    picker.append(group);
  }
  const preferredProvider=preference('provider');
  let manualProvider=Object.hasOwn(providers,preferredProvider);
  let provider=manualProvider?preferredProvider:'ecnu', quote='', image='', selection=null, quota=null, busy=false, start=null, mathReady, contextPage='', returnFocus=null, offline=false, selectionPdf=0;
  let initialModel=!manualProvider,statusSequence=0;
  el('.mt-account-options').open=!api;
  function emptyChats(){return Object.fromEntries(Object.keys(providers).map(id=>[id,[]]));}
  const sharedChats=emptyChats();
  let chats=api===sharedApi?sharedChats:emptyChats();
  const reader=()=>document.querySelector('#reader')||document.querySelector('main')||document.body;
  const viewPdf=()=>Number(document.body.dataset.textbookPdfPage)||0;
  const place=()=>[document.title,document.querySelector('#location')?.textContent,location.search,location.hash].filter(Boolean).join(' · ').slice(0,250);
  const bookHref=new URL('../textbook/index.html',assets);
  let books, bookLoading=null, preparedLink=null, previewTimer;
  let bookFocus=null, selectionRevision=0, previewRevision=0;
  function loadBooks(){
    if(!bookLoading)bookLoading=import(new URL('book-pages.mjs',assets).href).then(module=>books=module).catch(()=>{bookLoading=null;throw new Error('教材页码索引加载失败，请刷新后重试。');});
    return bookLoading;
  }
  function lessonExercise(){
    const link=document.getElementById('open-source-book');
    if(!link || !/^#\d+-\d+$/.test(location.hash))return null;
    const url=new URL(link.href);
    const id=location.hash.slice(1), page=Number(url.searchParams.get('p'));
    return url.searchParams.get('from')===id ? {id,pdf:page>=1 && page<=504?page+9:0}:null;
  }
  function bookRequest(question,module){
    const explicit=module.parsePageNumbers(question),lesson=lessonExercise();
    const last=chats[provider].at(-1);
    const reuse=!explicit.length && last?.sources?.length && last.scope===place() && last.selectionRevision===selectionRevision;
    const prior=reuse?last.sources.filter(s=>s.anchor!==false).map(s=>s.pdf):[];
    const current=selectionPdf||viewPdf()||lesson?.pdf;
    const pdfs=explicit.length?explicit:prior.length?prior:current?[current]:[];
    const originId=viewPdf()?new URLSearchParams(location.search).get('from'):'';
    return {pdfs,exerciseId:lesson && (!explicit.length || pdfs.includes(lesson.pdf)) ? lesson.id : '',
      originExerciseId:!explicit.length && /^\d+-\d+$/.test(originId||'')?originId:'',
      focus:bookFocus && pdfs.includes(bookFocus.pdf)?bookFocus:null,contextId:reuse?last.contextId:''};
  }
  function references(question,module){
    return bookRequest(question,module).pdfs;
  }
  function sourceAnchor(module,pdf){
    const a=document.createElement('a');a.href=module.pageLink(pdf);a.textContent=module.pageLabel(pdf);
    a.target='_blank';a.rel='noopener';return a;
  }
  function describeBooks(attached){
    const node=el('.mt-book');node.replaceChildren();
    try{
      const pdfs=attached?attached.sources.map(s=>s.pdf):books?references(field.value,books):[];
      if(pdfs.length){
        node.append(attached?'随问题附上 ':'正在核对教材范围 ');
        for(const pdf of pdfs)node.append(sourceAnchor(books,pdf),' ');
        if(attached?.ambiguity){
          node.append(document.createElement('br'),attached.ambiguity);
          for(const label of attached.choices||[]){
            const button=document.createElement('button');
            button.type='button';button.textContent=label;button.className='mt-topic';
            button.onclick=()=>{
              if(busy)return;
              field.value=(label+' '+field.value.trim()).trim().slice(0,field.maxLength);
              field.focus();previewBook();
            };
            node.append(' ',button);
          }
        }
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
    return module.bookContext({...input,...bookRequest(input.question,module)});
  }
  const plainMessage=(question,attached)=>[quote||image?contextPage:place(),attached.quote,(image||attached.sources.length)?'（文字提问不会附图。需要核对公式或图示时，请在对话中另附原图。）':'',question].filter(Boolean).join('\n\n');
  function previewBook(){
    const revision=++previewRevision;
    preparedLink=null;clearTimeout(previewTimer);describeBooks();
    if(!books||panel.hidden)return;
    const question=field.value.trim(), signature=campusSignature();
    if(!question && !viewPdf() && !lessonExercise() && !selectionPdf)return;
    previewTimer=setTimeout(async()=>{
      try{
        const attached=await attachBook(payloadInput(question,false));
        if(revision!==previewRevision || campusSignature()!==signature)return;
        describeBooks(attached);
        if(providers[provider].campus && question)preparedLink={signature,message:plainMessage(question,attached)};
      }catch(err){if(revision===previewRevision && campusSignature()===signature)el('.mt-book').textContent=err.message;}
    },260);
  }
  function campusSignature(){return JSON.stringify([field.value.trim(),selectionRevision,place(),provider,chats[provider].length]);}
  field.addEventListener('input',previewBook);
  document.addEventListener('textbookpagechange',()=>{if(selectionPdf && selectionPdf!==viewPdf())setQuote('');previewBook();});
  window.addEventListener('hashchange',()=>{if((quote||image) && contextPage!==place())setQuote('');previewBook();});
  const clean=text=>text.replace(/[\t \u00a0]+/g,' ').replace(/\s*\n\s*/g,'\n').trim().slice(0,3500);
  function refresh() {
    const config=providers[provider];
    const personal=api && api!==sharedApi;
    const effectiveModel=quota?.models?.[provider] || config.model;
    const available=Boolean(quota?.providers?.[provider]);
    const restricted=provider==='gemini' && quota?.geminiRestricted;
    const unknownRegion=provider==='gemini' && api===sharedApi && quota?.geminiRegion==='unknown';
    const exhausted=quota?.unlimited!==true && quota?.remaining===0;
    const ready=Boolean(api && available && !offline && !restricted && !exhausted);
    const oldReader=personal && quota && !Object.hasOwn(quota.providers,provider);
    const checking=Boolean(api && !quota && !offline);
    const guide=el('.mt-guide');
    const guideUrl=new URL('guide.html#'+config.guide,assets);
    guide.href=localReader && !oldReader?'/setup':guideUrl;
    guide.textContent=localReader && !oldReader?'管理我的个人密钥':'个人接口指南';
    el('.mt-connect').hidden=localReader;
    el('.mt-connect').setAttribute('aria-expanded',String(!el('.mt-pair').hidden));
    el('.mt-connect').textContent=pair?'断开本机':'连接本机';
    el('.mt-shared').hidden=localReader;
    el('.mt-shared').textContent=api===sharedApi?'改用个人额度':'使用站长额度';
    el('.mt-intro').hidden=api!==sharedApi || chats[provider].length>0 || (quota && !ready) || offline;
    el('.mt-shared').disabled=el('.mt-connect').disabled=busy;
    for (const img of [pet.querySelector('img'),el('.mt-head img')]) img.src=new URL(config.avatar+'.png',assets);
    pet.querySelector('span').textContent='问'+config.name;
    pet.setAttribute('aria-label','向'+config.name+'提问');
    el('.mt-head small').textContent=config.name;
    picker.value=provider;picker.disabled=busy;
    for(const option of picker.options){
      const item=providers[option.value],actual=quota?.models?.[option.value];
      const text=item.service+' · '+(actual && actual!==item.model?actual:item.label);
      if(option.textContent!==text)option.textContent=text;
    }
    const shownVersion=effectiveModel===config.model?config.version:'';
    el('.mt-model-id').textContent='API 模型 '+effectiveModel+(shownVersion?' · '+shownVersion:'');
    const hint=el('.mt-privacy');
    hint.textContent=config.campus && !ready?'校园入口发送文字，回答及最终模型以 ChatECNU 页面为准。':
      ready?'发送到'+config.service+'的内容包括问题及所引用的材料。':'';
    hint.hidden=!hint.textContent;
    const fallback=el('.mt-fallback a');
    fallback.hidden=busy || !config.campus;
    fallback.classList.toggle('mt-primary',!ready);
    if(config.campus){
      fallback.href='https://chat.ecnu.edu.cn/html/';
      fallback.textContent='用校园账号发送文字提问';
      fallback.title='使用自己的校园账号在 ChatECNU 新页面发送文字。模型由学校页面决定。';
    }else if(provider==='gemini' && (!restricted || unknownRegion) && !ready && !busy && !checking){
      fallback.hidden=false;fallback.classList.toggle('mt-primary',unknownRegion);
      fallback.href='https://aistudio.google.com/prompts/new_chat?model=gemini-4-hydrogen';
      fallback.textContent='在 Google AI Studio 打开 Hydrogen';
      fallback.title='在新标签页打开 Google 官方模型，手动粘贴问题';
    }
    const setup=el('.mt-setup');
    setup.href=oldReader?new URL('guide.html#install',assets):guide.href;
    setup.textContent=oldReader?'更新个人阅读器':'配置'+(provider==='gemini'?' Gemini':provider==='deepseek'?' DeepSeek':'百炼')+' 接口';
    setup.hidden=busy || ready || Boolean(config.campus) || Boolean(restricted);
    const useCampus=el('.mt-use-campus');
    useCampus.hidden=busy || ready || Boolean(config.campus);
    useCampus.classList.toggle('mt-primary',Boolean(restricted && !unknownRegion));
    const send=el('.mt-send');
    send.hidden=!busy && !ready;
    send.disabled=busy||!ready;
    send.textContent=busy?'正在解答…':'提问';
    el('.mt-area').disabled=el('.mt-reset').disabled=busy;
    el('.mt-remove').disabled=busy;field.readOnly=busy;
    let message='';
    if(busy)message='正在为你查阅材料并解答。';
    else if(checking)message=personal?'正在连接本机阅读器…':'正在检查共享额度…';
    else if(offline)message=personal?'未连上本机。请保持个人阅读器开启，或直接在本机讲义中提问。':'当前网络连不上站内答疑。';
    else if(restricted){
      message=unknownRegion?'共享服务无法确认访问地区，站内 Gemini 暂时不可用。可以复制问题与引用，到 AI Studio 粘贴。能否使用由 Google 根据你的地区和账号权限判断。':'当前访问地区未开放 Gemini 站内答疑。';
      if(!unknownRegion && !quota.models && !available)message='共享 Gemini 暂时不可用。';
      if(quota.configured?.gemini===false)message+=' 站长也尚未设置 Gemini 密钥。';
    }
    else if(oldReader)message='这台电脑的阅读器版本较早。请从个人接口指南下载新版，再连接此模型。';
    else if(api && !available)message=personal?'这个接口尚未设置个人密钥，请在本机设置中填写。':'站长尚未启用这个接口。';
    else if(exhausted)message='当前共享服务的可用次数已用完，可以选择个人接口或校园线路。';
    else if(ready){
      if(personal)message='使用我的个人额度，由本机直接发送。';
      else if(quota.unlimited===true)message='站长共享额度 · 本站不限次数';
      else if(Number.isFinite(quota.remaining) && Number.isFinite(quota.limit))message='站长共享额度 · '+quota.remaining+' / '+quota.limit+' 次';
      else message='站长共享额度';
    }
    else if(!config.campus)message='先配置这个平台的密钥，或选择已有额度的回答方式。';
    status.textContent=message;
  }
  async function checkStatus(){
    const target=api,token=pair;
    const sequence=++statusSequence;
    if(!target)return;
    try{
      const r=await fetch(target+'/status',{cache:'no-store',referrerPolicy:'no-referrer',
        credentials:target===location.origin?'same-origin':'omit',headers:token?{'X-Reader-Session':token}:{},signal:AbortSignal.timeout(6000)});
      if(!r.ok) throw new Error();
      const q=await r.json(); if(!q.providers) throw new Error();
      if(sequence!==statusSequence)return;
      quota=q;offline=false;
      if(initialModel && !manualProvider){
        initialModel=false;
        const canUse=id=>q.providers[id] && !(id==='gemini' && q.geminiRestricted);
        if((q.unlimited===true || q.remaining!==0) && !canUse(provider)){
          const first=Object.keys(providers).find(canUse);
          if(first){provider=first;drawChat();previewBook();}
        }
      }
      refresh();
    }catch{if(sequence===statusSequence){offline=true;quota=null;refresh();}}
  }
  function show(){
    if(panel.hidden) returnFocus=document.activeElement;
    panel.hidden=false; pet.hidden=true; pet.setAttribute('aria-expanded','true'); pick.hidden=true;
    refresh();previewBook();loadBooks().then(previewBook).catch(err=>el('.mt-book').textContent=err.message);
    (matchMedia('(pointer:fine)').matches?field:el('.mt-close')).focus({preventScroll:true});checkStatus();
  }
  function hide(){
    panel.hidden=true; pet.hidden=false; pet.setAttribute('aria-expanded','false');
    (returnFocus?.isConnected && !returnFocus.hidden && returnFocus!==document.body ? returnFocus:pet).focus({preventScroll:true});
  }
  function setQuote(text,img='',page=place(),focus=null){
    quote=clean(text); image=img; contextPage=page;
    selectionRevision++;bookFocus=focus;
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
      if(m.role==='assistant' && m.model){
        const byline=document.createElement('small');byline.className='mt-answer-model';
        byline.textContent=providers[provider].service+' · '+m.model;thread.append(byline);
      }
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
  function bookFocusForRect(rect){
    const pdf=viewPdf();
    if(!pdf)return null;
    const scan=document.querySelector('#sheet img')?.getBoundingClientRect();
    if(scan?.height && overlap(scan,rect)){
      return {pdf,top:Math.max(0,(rect.top-scan.top)/scan.height),bottom:Math.min(1,(rect.bottom-scan.top)/scan.height),
        left:Math.max(0,(rect.left-scan.left)/scan.width),right:Math.min(1,(rect.right-scan.left)/scan.width)};
    }
    const lines=Array.from(document.querySelectorAll('#transcript:not([hidden]) [data-book-top]')).filter(p=>overlap(p.getBoundingClientRect(),rect));
    if(!lines.length)return null;
    return {pdf,top:Number(lines[0].dataset.bookTop),bottom:Number(lines.at(-1).dataset.bookBottom)};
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
    const rect=r.getBoundingClientRect();
    return {text:clean(whole||container.textContent||sel.toString()),rect,page:place(),focus:bookFocusForRect(rect)};
  }
  function positionPick(){
    if(!panel.hidden||!layer.hidden){pick.hidden=true;return;}
    selection=withSelection();pick.hidden=!selection?.text;
    if(!pick.hidden){pick.style.left=Math.max(4,Math.min(innerWidth-90,selection.rect.left))+'px';pick.style.top=Math.max(3,Math.min(innerHeight-42,selection.rect.top-39))+'px';}
  }
  document.addEventListener('selectionchange',positionPick);
  window.addEventListener('scroll',()=>{pick.hidden=true;},{passive:true});
  pick.onpointerdown=e=>e.preventDefault();
  pick.onclick=()=>{if(selection)setQuote(selection.text,'',selection.page,selection.focus);show();};
  pet.onclick=()=>{const s=withSelection();if(s)setQuote(s.text,'',s.page,s.focus);show();};
  el('.mt-close').onclick=hide;
  picker.onchange=()=>{provider=picker.value;manualProvider=true;initialModel=false;remember('provider',provider);drawChat();refresh();previewBook();};
  el('.mt-use-campus').onclick=()=>{picker.value='ecnu';picker.onchange();field.focus({preventScroll:true});};
  el('.mt-help').onclick=()=>{
    const help=el('.mt-help-content');help.hidden=!help.hidden;
    el('.mt-help').setAttribute('aria-expanded',String(!help.hidden));
    if(!help.hidden)scroll.scrollTop=help.offsetTop;
  };
  el('.mt-remove').onclick=()=>setQuote('');
  function switchAccount(endpoint,token=''){
    api=endpoint;pair=token;quota=null;offline=false;
    if(!localReader)remember('account',endpoint===sharedApi?'shared':'personal');
    initialModel=!manualProvider;
    chats=endpoint===sharedApi?sharedChats:emptyChats();
    drawChat();el('.mt-pair').hidden=true;el('.mt-account-options').open=!endpoint;refresh();previewBook();checkStatus();
  }
  el('.mt-shared').onclick=()=>switchAccount(api===sharedApi?'':sharedApi);
  el('.mt-connect').onclick=()=>{
    if(pair){switchAccount('');return;}
    if(api===sharedApi)switchAccount('');
    el('.mt-pair').hidden=!el('.mt-pair').hidden;
    el('.mt-connect').setAttribute('aria-expanded',String(!el('.mt-pair').hidden));
    if(!el('.mt-pair').hidden)el('.mt-pair input').focus();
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
    return {text:clean(parts.join('')),image:photo,focus:bookFocusForRect(b)};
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
    if(result.text||result.image)setQuote(result.text,result.image,place(),result.focus);else status.textContent='选区里没有可引用的内容，再框一次正文或题图。';};
  layer.onpointercancel=()=>{if(start)finishBox();};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!layer.hidden)finishBox();else if(!panel.hidden)hide();}});
  el('.mt-fallback a').onclick=async e=>{
    if(!providers[provider].campus)return;
    if(!field.value.trim()){e.preventDefault();status.textContent='先写下问题，再用校园账号发送。';field.focus();return;}
    const question=field.value.trim(),signature=campusSignature();
    let popup;
    try{
      let message;
      if(preparedLink?.signature===signature) message=preparedLink.message;
      else if(books && !references(question,books).length && !lessonExercise() && !/\d/.test(question.normalize('NFKC')))message=plainMessage(question,{quote,sources:[]});
      else{
        e.preventDefault();status.textContent='正在准备随问题发送的教材文字…';
        popup=window.open('about:blank','_blank');
        if(popup){popup.opener=null;popup.document.title='正在打开 ChatECNU';popup.document.body.textContent='正在准备随问题发送的教材文字…';}
        const attached=await attachBook(payloadInput(question,false));
        if(campusSignature()!==signature){popup?.close();return;}
        preparedLink={signature,message:plainMessage(question,attached)};
        if(popup && !popup.closed){
          popup.location.replace('https://chat.ecnu.edu.cn/html/#/chat?submit='+encodeURIComponent(preparedLink.message));
          status.textContent='已在 ChatECNU 新页面打开文字问题。';
        }else status.textContent='文字已就绪，再点一次“用校园账号发送文字提问”即可。';
        return;
      }
      e.currentTarget.href='https://chat.ecnu.edu.cn/html/#/chat?submit='+encodeURIComponent(message);
    }catch(err){popup?.close();e.preventDefault();status.textContent=err.message;}
  };
  el('.mt-copy').onclick=async()=>{
    const question=field.value.trim();let attached;
    if(!question && !quote && !image && !viewPdf()){status.textContent='先写下问题，或选中想问的讲义内容，再复制。';field.focus();return;}
    try{attached=await attachBook(payloadInput(question,false));}catch(err){status.textContent=err.message;return;}
    try{await navigator.clipboard.writeText(plainMessage(question,attached));status.textContent='已复制问题和引用文字。';}
    catch{status.textContent='浏览器无法复制，请手动选中文本复制。';}
  };
  field.onkeydown=e=>{
    if(e.key!=='Enter'||!(e.ctrlKey||e.metaKey)||busy)return;
    e.preventDefault();
    if(!el('.mt-send').disabled)el('form').requestSubmit();
    else if(providers[provider].campus)el('.mt-fallback a').click();
  };
  el('form').onsubmit=async e=>{
    e.preventDefault();const question=field.value.trim();if(!question){field.focus();return;}
    if(busy||el('.mt-send').disabled)return;
    busy=true;refresh();
    try{
      const scope=place(),sentRevision=selectionRevision,selectedPlace=quote||image?contextPage:scope;
      const attached=await attachBook(payloadInput(question,true));
      if(place()!==scope || sentRevision!==selectionRevision)throw new Error('阅读位置已改变，请核对引用页码后再发送。');
      const history=chats[provider].slice(-4).map(m=>({role:m.role,text:m.text.slice(0,2400)}));
      const response=await fetch(api+'/ask',{method:'POST',headers:{'Content-Type':'application/json',...(pair?{'X-Reader-Session':pair}:{})},signal:AbortSignal.timeout(70000),
        body:JSON.stringify({provider,question,quote:attached.quote,image:attached.image,page:selectedPlace,history})});
      const data=await response.json();
      if(!response.ok||!data.answer)throw new Error(data.error||'问答服务暂时不可用。');
      chats[provider].push({role:'user',text:question},{role:'assistant',text:data.answer,sources:attached.sources,scope,selectionRevision:sentRevision,contextId:attached.contextId||'',model:data.model||quota?.models?.[provider]||providers[provider].model});field.value='';drawChat();busy=false;refresh();previewBook();checkStatus();
    }catch(err){busy=false;refresh();status.textContent=err instanceof TypeError?'无法连接问答服务，可以复制问题与引用后再试。':err.message;}
  };
  refresh();
})();
