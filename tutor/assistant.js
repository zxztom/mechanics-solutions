(() => {
  'use strict';
  if (document.getElementById('mechanics-tutor')) return;
  const scriptURL = new URL(document.currentScript.src);
  const assets = new URL('.',scriptURL);
  function componentURL(file){const url=new URL(file,assets);url.search=scriptURL.search;return url;}
  const sharedApi = 'https://mechanics-study-tutor.pdk5f9j4rr.chatgpt.site';
  const localReader=location.hostname==='127.0.0.1' && location.pathname.startsWith('/book/');
  const prefKey='mechanics-tutor-v1:';
  function preference(name){try{return sessionStorage.getItem(prefKey+name);}catch{return null;}}
  function remember(name,value){try{sessionStorage.setItem(prefKey+name,value);}catch{}}
  function parsePair(value){
    const match=/^(\d{1,5})\.([A-Za-z0-9_-]{32})$/.exec(value);
    if(!match || Number(match[1])<1024 || Number(match[1])>65535)return null;
    return {endpoint:'http://127.0.0.1:'+match[1],token:match[2]};
  }
  let api=localReader?location.origin:sharedApi, pair='';
  if(location.origin==='https://zxztom.github.io' && location.pathname.startsWith('/mechanics-solutions/') && location.hash.startsWith('#tutor-pair=')){
    const pairing=parsePair(location.hash.slice('#tutor-pair='.length));
    history.replaceState(history.state,'',location.pathname+location.search);
    if(pairing){api=pairing.endpoint;pair=pairing.token;}
  }
  const sharedIds=['ecnu','ecnuplus','gemini','geminiflash'];
  const providers = {
    ecnu:{name:'DeepSeek',service:'华师大 ChatECNU',label:'DeepSeek V4.1 Flash',version:'DeepSeek-V4.1-Flash-1017',model:'ecnu-max',avatar:'ecnu',campus:true,guide:'ecnu'},
    ecnuplus:{name:'千问',service:'华师大 ChatECNU',label:'Qwen3.8-Flash-Next',model:'ecnu-plus',avatar:'qwen',campus:true,guide:'ecnu'},
    deepseek:{name:'DeepSeek',service:'DeepSeek 开放平台',label:'DeepSeek V4.1 Flash',version:'DeepSeek-V4.1-Flash-1017',model:'deepseek-flash',avatar:'ecnu',guide:'deepseek'},
    bailian:{name:'千问',service:'阿里云百炼（北京）',label:'Qwen3.7-Plus',model:'qwen3.7-plus',avatar:'qwen',guide:'bailian'},
    gemini:{name:'Gemini',service:'Google AI Studio',label:'Gemini 4 Hydrogen',model:'gemini-4-hydrogen',avatar:'gemini',guide:'gemini'},
    geminiflash:{name:'Gemini',service:'Google AI Studio',label:'Gemini 3.8 Flash',model:'gemini-3.8-flash',avatar:'gemini',guide:'gemini'},
    custom:{name:'个人助教',service:'自定义接口',label:'自定义模型',model:'',avatar:'',guide:'custom'}
  };
  if(!document.querySelector('link[data-mt-style]')){
    const style=document.createElement('link');style.rel='stylesheet';style.dataset.mtStyle='';
    style.href=componentURL('assistant.css');document.head.append(style);
  }
  const root=document.createElement('div'); root.id='mechanics-tutor';
  root.innerHTML='<div class="mt-view-switch" role="group" aria-label="学习视图" hidden><button class="mt-show-reader" type="button" aria-pressed="true">讲解</button><button class="mt-show-tutor" type="button" aria-controls="mt-panel" aria-pressed="false">AI 助教</button></div>'+
    '<button type="button" class="mt-pick" hidden>问助教</button>'+
    '<aside id="mt-panel" aria-label="力学答疑" tabindex="-1" hidden><div class="mt-panel-body"><header class="mt-head"><img alt=""><div><strong>力学答疑</strong><small></small></div><button type="button" class="mt-reset" hidden>新对话</button><button type="button" class="mt-help" aria-expanded="false" aria-controls="mt-help-content">怎么用</button></header>'+
    '<div class="mt-scroll"><div class="mt-config"><label for="mt-model">回答模型</label><select id="mt-model" class="mt-model" aria-label="选择模型和接口"></select><label for="mt-thinking" class="mt-thinking-label" hidden>思考强度</label><select id="mt-thinking" class="mt-thinking" hidden></select>'+
    '<details class="mt-account-options"><summary>使用自己的接口</summary><p class="mt-account-note"></p><div class="mt-account"><a class="mt-guide" target="_blank" rel="noopener">下载与设置阅读器</a><button type="button" class="mt-connect">连接本机</button><button type="button" class="mt-shared">使用站长额度</button></div>'+
    '<div class="mt-pair" hidden><label>临时连接码<input type="password" aria-label="临时连接码" autocomplete="off" maxlength="55" placeholder="端口.连接码"></label><button type="button">连接</button><small>从电脑的个人阅读器复制连接码。平台密钥填在阅读器的本机设置页。</small></div></details></div>'+
    '<div id="mt-help-content" class="mt-help-content" hidden><dl><dt>问跨页题</dt><dd>选中题号或题干，助教会查找相邻页上的题头和续文。发送前可核对下方页码；也可以写「第 206–208 页例 5」指定范围。若同页有几道题，请写出题号或框出想问的一段。</dd>'+
    '<dt>问某个公式</dt><dd>选中一句话后点「问助教」。遇到图形、上下标或识别错误，切换原书的「原页」，打开「＋ 引用」并选「框选讲义」把图一起带上。</dd>'+
    '<dt>追问讲解中的一步</dt><dd>选中讲义里的文字，点「问助教」。也可选中助教的回答，再点「引用选段」。手机可在页顶切换「讲解」与「AI 助教」，保留问题和对话。</dd><dt>选择回答方式</dt><dd>站内提问会发送问题和引用。校园账号在 ChatECNU 新页面回答文字问题，图片请在校园页面另附。</dd><dt>当前 API 模型</dt><dd class="mt-model-id"></dd></dl><a class="mt-full-guide">完整使用指南</a> <a href="https://github.com/Pal-AI-Lab/Coopanion" target="_blank" rel="noopener">角色绘制 · Coopanion</a></div>'+
    '<p class="mt-empty-tip">选中讲解里的文字，点「问助教」，就能带着原文提问。</p><div class="mt-thread"></div><div class="mt-context" hidden><div><strong>引用讲义</strong><button type="button" class="mt-remove">移除</button></div><p></p><img hidden alt="框选的题图"></div></div>'+
    '<form><div class="mt-composer"><textarea id="mt-question" enterkeyhint="send" aria-describedby="mt-shortcuts" rows="2" maxlength="1600" aria-label="你的力学问题" placeholder="想问哪一步？例如：第 243 页附注为什么这样写？"></textarea>'+
    '<div class="mt-composer-bar"><details class="mt-attach"><summary><span aria-hidden="true">＋</span> 引用</summary><div class="mt-tools"><button type="button" class="mt-to-reader">去正文选段</button><button type="button" class="mt-area">框选讲义</button></div></details>'+
    '<span class="mt-shortcuts" id="mt-shortcuts">Enter 发送 · Shift / Ctrl + Enter 换行</span>'+
    '<div class="mt-composer-actions">'+
    '<a class="mt-campus-open" href="https://chat.ecnu.edu.cn/html/" target="_blank" rel="noopener noreferrer" title="复制问题与引用，打开 ChatECNU 后粘贴并手动发送" hidden>复制并去校园页</a>'+
    '<button class="mt-send" type="submit" aria-label="发送问题" disabled>↑</button></div></div></div>'+
    '<div class="mt-book" aria-live="polite"></div><label class="mt-image-option" hidden><input type="checkbox">附上教材图片 <small></small></label>'+
    '<p class="mt-google-terms" hidden>Google 在中国大陆不提供此服务。使用 Google 模型须年满 18 岁并符合其<a href="https://ai.google.dev/gemini-api/docs/available-regions" target="_blank" rel="noopener">地区要求</a>和<a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noopener">使用条款</a>。</p><p class="mt-status" role="status"></p><div class="mt-foot"><button type="button" class="mt-use-campus" hidden>改用华师大</button><button type="button" class="mt-personal-google" hidden>使用我的 Google 密钥</button><a class="mt-setup" target="_blank" rel="noopener" hidden>添加个人接口</a>'+
    '<button type="button" class="mt-retry" hidden>重新连接</button><div class="mt-fallback"><a target="_blank" rel="noopener noreferrer"></a><button type="button" class="mt-copy">复制问题与引用</button></div></div>'+
    '</form>'+
    '</div></aside><div class="mt-divider" role="separator" aria-orientation="vertical" aria-controls="mt-panel" aria-label="调整讲解与助教栏宽度" title="左右拖动或按方向键调宽；双击或按 Enter 恢复默认" tabindex="0" hidden></div>'+
    '<div class="mt-layer" hidden><button type="button" class="mt-cancel">拖出选区 · 点此取消</button><div class="mt-rect" hidden></div></div>';
  document.body.append(root);
  const el=s=>root.querySelector(s), panel=el('#mt-panel'), pick=el('.mt-pick'), layer=el('.mt-layer'), rect=el('.mt-rect');
  const wide=matchMedia('(min-width: 1000px)');
  const field=el('textarea'), status=el('.mt-status'), thread=el('.mt-thread'), scroll=el('.mt-scroll');
  el('.mt-full-guide').href=new URL('guide.html',assets);
  el('.mt-full-guide').target='_blank';el('.mt-full-guide').rel='noopener';
  const attachmentMenu=el('.mt-attach');
  el('form').prepend(el('.mt-context'));
  const sendButton=el('.mt-send');
  function syncSendButton(){sendButton.disabled=sendButton.hidden || busy || !field.value.trim();}
  // Some IMEs commit immediately before the Enter keydown that confirmed the candidate.
  let composing=false,justCommitted=false,commitTimer;
  field.addEventListener('compositionstart',()=>{composing=true;justCommitted=false;});
  field.addEventListener('compositionend',()=>{
    composing=false;justCommitted=true;clearTimeout(commitTimer);
    commitTimer=setTimeout(()=>{justCommitted=false;},65);
  });
  field.addEventListener('keyup',e=>{if(e.key==='Enter')justCommitted=false;});
  function dismissAttachments(event){
    if(attachmentMenu.open && !attachmentMenu.contains(event.target))attachmentMenu.open=false;
  }
  document.addEventListener('pointerdown',dismissAttachments);
  document.addEventListener('focusin',dismissAttachments);
  el('.mt-tools').addEventListener('click',()=>{attachmentMenu.open=false;});
  attachmentMenu.addEventListener('keydown',event=>{
    if(event.key==='Escape' && attachmentMenu.open){
      event.preventDefault();event.stopPropagation();
      attachmentMenu.open=false;attachmentMenu.querySelector('summary').focus();
    }
  });
  const picker=el('.mt-model');
  const scopeKey=()=>api===sharedApi?'shared-provider':'personal-provider';
  const allowedIds=()=>api===sharedApi?sharedIds:Object.keys(providers);
  const preferredProvider=preference(scopeKey()) || preference('provider');
  let manualProvider=allowedIds().includes(preferredProvider);
  let provider=manualProvider?preferredProvider:'ecnu', quote='', image='', selection=null, quota=null, busy=false, start=null, mathReady, contextPage='', offline=false, selectionPdf=0;
  let initialModel=api===sharedApi || !manualProvider,statusSequence=0;
  let googleSetup=false;
  const imageChoices=new Map();
  const thinkingChoices=new Map();
  const levelLabels={off:'关闭',on:'开启',low:'低',medium:'中',high:'高',max:'最高',xhigh:'超高',default:'平台默认'};
  // ChatECNU names these settings by meaning; the two APIs encode them differently.
  const campusLevels={'ecnu-max':{off:'关闭',low:'中',high:'高',max:'超高'},'ecnu-plus':{off:'关闭',low:'中',medium:'高',xhigh:'超高'}};
  function thinkingPreference(model){
    return scopeKey()+'-'+(providers[provider].campus && campusLevels[model]?'campus':provider+'-'+model)+'-effort';
  }
  let quotedAnswer=null, renderer;
  const answerRows=new WeakMap();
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
    const answerPages=quotedAnswer?.sources?.filter(s=>s.anchor!==false).map(s=>s.pdf)||[];
    const pdfs=explicit.length?explicit:answerPages.length?answerPages:prior.length?prior:current?[current]:[];
    const originId=viewPdf()?new URLSearchParams(location.search).get('from'):'';
    return {pdfs,exerciseId:!quotedAnswer && lesson && (!explicit.length || pdfs.includes(lesson.pdf)) ? lesson.id : '',
      originExerciseId:!explicit.length && /^\d+-\d+$/.test(originId||'')?originId:'',
      focus:bookFocus && pdfs.includes(bookFocus.pdf)?bookFocus:null,contextId:!explicit.length && quotedAnswer?quotedAnswer.contextId:reuse?last.contextId:''};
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
      if(!attached && !field.value.trim() && !quote && !image){
        const pdf=viewPdf()||lessonExercise()?.pdf||0;
        if(pdf){
          const page=document.createElement('a');
          page.href=bookHref.href+'?'+(pdf>9?'p='+(pdf-9):'pdf='+pdf);
          page.textContent=pdf>9?'教材第 '+(pdf-9)+' 页':'书前第 '+pdf+' 张';
          page.target='_blank';page.rel='noopener';node.append(page);
        }
        return;
      }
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
        node.append(a);
      }
    }catch(err){node.textContent=err.message;}
  }
  function payloadInput(question,withImage){
    return {question,withImage,selectionText:quotedAnswer?'引用助教回答：\n'+quote:quote,selectionImage:withImage?image:''};
  }
  async function attachBook(input){
    const module=await loadBooks();
    return module.bookContext({...input,...bookRequest(input.question,module)});
  }
  const plainMessage=(question,attached)=>[quote||image?contextPage:place(),attached.quote,(image||attached.sources.length)?'（文字提问不会附图。需要核对公式或图示时，请在对话中另附原图。）':'',question].filter(Boolean).join('\n\n');
  function previewBook(){
    syncSendButton();
    const revision=++previewRevision;
    preparedLink=null;clearTimeout(previewTimer);
    if(panel.hidden)return;
    describeBooks();
    const question=field.value.trim(), signature=campusSignature();
    if(!question && !quote && !image)return;
    if(!books){
      if(viewPdf() || lessonExercise() || selectionPdf || /\d/.test(question.normalize('NFKC')))
        loadBooks().then(()=>{if(revision===previewRevision)previewBook();}).catch(err=>{if(revision===previewRevision)el('.mt-book').textContent=err.message;});
      return;
    }
    previewTimer=setTimeout(async()=>{
      try{
        const attached=await attachBook(payloadInput(question,false));
        if(revision!==previewRevision || campusSignature()!==signature)return;
        describeBooks(attached);
        if(question)preparedLink={signature,message:plainMessage(question,attached)};
      }catch(err){if(revision===previewRevision && campusSignature()===signature)el('.mt-book').textContent=err.message;}
    },260);
  }
  function campusSignature(){return JSON.stringify([field.value.trim(),selectionRevision,place(),provider,chats[provider].length]);}
  function clearCopyPreview(){el('.mt-manual-copy')?.remove();}
  field.addEventListener('input',()=>{clearCopyPreview();previewBook();});
  document.addEventListener('textbookpagechange',()=>{if(selectionPdf && selectionPdf!==viewPdf())setQuote('');previewBook();});
  function updateLessonContext(){clearCopyPreview();if((quote||image) && contextPage!==place())setQuote('');previewBook();}
  window.addEventListener('hashchange',updateLessonContext);
  document.addEventListener('mechanicslessonchange',updateLessonContext);
  const clean=text=>text.replace(/[\t \u00a0]+/g,' ').replace(/\s*\n\s*/g,'\n').trim().slice(0,3500);
  function modelIds(q){
    if(api===sharedApi)return sharedIds;
    if(!q)return [provider];
    // A local reader advertises only the accounts that the reader configured.
    const configured=allowedIds().filter(id=>q.providers[id]);
    if(manualProvider && !configured.includes(provider))configured.push(provider);
    return configured.length?configured:[provider];
  }
  function refresh() {
    const config=providers[provider], personal=api!==sharedApi;
    const effectiveModel=quota?.models?.[provider] || config.model;
    const isGoogle=config.guide==='gemini';
    const exhausted=!personal && quota?.unlimited!==true && quota?.remaining===0;
    const ready=Boolean(quota?.providers?.[provider] && !offline && !exhausted);
    const checking=!quota && !offline;
    const canOpenGoogle=isGoogle;
    const options=el('.mt-account-options'),guide=el('.mt-guide');
    options.querySelector('summary').textContent=personal?'管理我的接口':'使用自己的接口';
    const setupSection=provider==='custom'?'custom':isGoogle?'google':'';
    const localSetup=personal?new URL('/setup'+(setupSection?'#'+setupSection:''),api).href:'';
    guide.href=personal?localSetup:new URL('guide.html#'+(googleSetup?'google-personal':'install'),assets);
    guide.textContent=personal?'打开本机接口设置':googleSetup?'Google 密钥与阅读器设置':'下载与设置阅读器';
    el('.mt-account-note').textContent=personal?'在本机设置中添加接口或修改模型，保存后回到这里。':
      googleSetup?'在电脑的个人阅读器填入 Google 密钥，确认年满 18 岁并身处支持地区，再连接本机。':
      '用个人阅读器连接校园、DeepSeek 官方、百炼、Google 或自定义模型。已有阅读器可直接连接。';
    el('.mt-connect').hidden=localReader || Boolean(pair);
    el('.mt-connect').disabled=el('.mt-shared').disabled=busy;
    el('.mt-connect').setAttribute('aria-expanded',String(!el('.mt-pair').hidden));
    el('.mt-shared').hidden=!pair;
    const portrait=el('.mt-head img');portrait.hidden=!config.avatar;
    if(config.avatar && !panel.hidden)portrait.src=new URL(config.avatar+'.png',assets);
    else if(!config.avatar)portrait.removeAttribute('src');
    el('.mt-head small').textContent=config.name;
    el('.mt-empty-tip').hidden=busy || chats[provider].length>0;
    const ids=modelIds(quota);
    if(ids.join(',')!==Array.from(picker.options,o=>o.value).join(','))picker.replaceChildren(...ids.map(id=>new Option('',id)));
    for(const option of picker.options){
      const item=providers[option.value],actual=quota?.models?.[option.value];
      const compactService=item.campus?'华师大':item.guide==='gemini'?'Google':item.service;
      const unavailable=!personal && quota && !quota.providers[option.value];
      const text=(actual && actual!==item.model?actual:item.label)+' · '+compactService+(unavailable?'（共享暂不可用）':'');
      if(option.textContent!==text)option.textContent=text;
    }
    picker.value=provider;picker.disabled=busy;
    const think=el('.mt-thinking'),levels=quota?.thinkingLevels?.[provider]||[];
    const labels=providers[provider].campus && campusLevels[effectiveModel] || levelLabels;
    think.hidden=el('.mt-thinking-label').hidden=levels.length<2;
    if(think.options.length!==levels.length || levels.some((id,i)=>think.options[i].value!==id || think.options[i].text!==(labels[id]||id))){
      think.replaceChildren(...levels.map(id=>new Option(labels[id]||id,id)));
    }
    const pref=thinkingPreference(effectiveModel),selectedLabel=thinkingChoices.get(pref) || preference(pref);
    think.value=levels.find(id=>labels[id]===selectedLabel) || quota?.thinkingDefaults?.[provider] || levels[0] || '';
    think.disabled=busy;
    el('.mt-google-terms').hidden=!isGoogle;
    const imageOption=el('.mt-image-option');
    imageOption.hidden=!personal;
    const imageInput=imageOption.querySelector('input');
    imageInput.checked=imageChoices.get(provider) ?? provider!=='custom';
    imageInput.disabled=busy;
    imageOption.querySelector('small').textContent=imageInput.checked?'':'仅发送引用文字';
    el('.mt-model-id').textContent=config.service+' · '+(effectiveModel||'请先配置模型')+(effectiveModel===config.model && config.version?' · '+config.version:'');
    const fallback=el('.mt-fallback a');
    const showCampusLink=!busy && (config.campus || !personal && (offline || checking));
    const showStudioLink=canOpenGoogle && !ready && !busy && !checking;
    const campusLink=el('.mt-campus-open');
    campusLink.hidden=!showCampusLink;
    campusLink.classList.toggle('mt-primary',showCampusLink && !busy && !ready && !checking && !personal && !showStudioLink);
    fallback.hidden=!showStudioLink;
    if(showStudioLink){
      fallback.href='https://aistudio.google.com/prompts/new_chat?model='+encodeURIComponent(effectiveModel);
      fallback.textContent='在 Google AI Studio 打开 '+(provider==='geminiflash'?'Flash':'Hydrogen');
      fallback.title='在新标签页打开 Google 官方模型，手动粘贴问题';
    }
    el('.mt-copy').hidden=busy || ready || checking || (!showStudioLink && (showCampusLink || !offline));
    el('.mt-retry').hidden=busy || !offline;
    el('.mt-personal-google').hidden=personal || !showStudioLink;
    const setup=el('.mt-setup');
    setup.hidden=busy || !personal || ready || checking;
    setup.href=localSetup || guide.href;
    setup.textContent=isGoogle?'在本机设置 Google 密钥':'打开本机接口设置';
    const campusModelReady=!exhausted && sharedIds.some(id=>providers[id].campus && quota?.providers?.[id]);
    el('.mt-use-campus').hidden=busy || ready || Boolean(config.campus) || !campusModelReady || personal;
    el('.mt-use-campus').classList.toggle('mt-primary',!el('.mt-use-campus').hidden && !showStudioLink);
    const send=el('.mt-send');
    send.hidden=!busy && !ready;
    syncSendButton();
    send.setAttribute('aria-label',busy?'正在解答':'发送问题');
    send.title=busy?'正在解答':'发送问题（Enter）';
    el('.mt-shortcuts').hidden=!ready || busy;
    el('.mt-to-reader').disabled=busy;
    el('.mt-reset').hidden=!chats[provider].length;
    el('.mt-area').disabled=el('.mt-reset').disabled=el('.mt-remove').disabled=busy;
    field.readOnly=busy;
    let message='';
    if(busy)message='正在准备引用并解答…';
    else if(checking)message=personal?'正在连接本机阅读器…':'正在检查共享模型…';
    else if(offline)message=personal?'未连上本机阅读器。请保持阅读器开启后重新连接。':'当前网络连不上共享助教。可以重试，或点「复制并去校园页」。';
    else if(!quota?.providers?.[provider]){
      message=personal?'请在本机设置添加接口。':config.campus?'共享模型暂未开通。华师大同学可用校园账号继续。':'站长尚未启用这个共享模型。';
    }else if(exhausted)message='当前共享服务的可用次数已用完。';
    else if(ready){
      if(personal)message='使用我的个人额度，由本机直接发送。';
      else if(quota.unlimited===true)message='站长共享额度 · 本站不限次数';
      else if(Number.isFinite(quota.remaining) && Number.isFinite(quota.limit))message='站长共享额度 · '+quota.remaining+' / '+quota.limit+' 次';
      else message='站长共享额度';
    }
    status.textContent=message;
  }
  async function checkStatus(){
    const target=api,token=pair;
    const sequence=++statusSequence;
    if(!target)return;
    try{
      const r=await fetch(target+'/status',{cache:'no-store',referrerPolicy:'no-referrer',
        credentials:target===location.origin?'same-origin':'omit',headers:token?{'X-Reader-Session':token}:{},signal:AbortSignal.timeout(target===sharedApi?12000:6000)});
      if(!r.ok) throw new Error();
      const q=await r.json(); if(!q.providers) throw new Error();
      if(sequence!==statusSequence)return;
      if(target!==sharedApi && Number.isInteger(quota?.settingsRevision) && quota.settingsRevision!==q.settingsRevision){
        chats=emptyChats();imageChoices.clear();drawChat();previewBook();
      }
      quota=q;offline=false;
      if((initialModel && (target===sharedApi || !manualProvider)) || !modelIds(q).includes(provider)){
        initialModel=false;
        const canUse=id=>q.providers[id];
        if((q.unlimited===true || q.remaining!==0) && !canUse(provider)){
          const first=modelIds(q).find(canUse);
          if(first){provider=first;drawChat();previewBook();}
        }
      }
      refresh();
    }catch{if(sequence===statusSequence)connectionFailed();}
  }
  function connectionFailed(){
    ++statusSequence;offline=true;quota=null;refresh();
  }
  el('.mt-retry').onclick=()=>{offline=false;quota=null;refresh();checkStatus();};
  let mobileChat=Boolean(pair),savedReadingPosition=null,splitLoading=false,statusRequested=false;
  const inactiveReadingNodes=new Set();
  function makeInactive(node){
    if(node instanceof HTMLElement && node!==root && !node.inert && !node.matches('script,style,link,template,noscript')){
      node.inert=true;inactiveReadingNodes.add(node);
    }
  }
  const readingChanges=new MutationObserver(records=>{
    for(const record of records)for(const node of record.addedNodes)makeInactive(node);
  });
  function viewport(){
    const screen=window.visualViewport;
    if(!wide.matches){
      document.body.style.setProperty('--mt-visual-top',(screen?.offsetTop||0)+'px');
      document.body.style.setProperty('--mt-visual-height',Math.floor(screen?.height||window.innerHeight)+'px');
    }else{
      document.body.style.removeProperty('--mt-visual-top');
      document.body.style.removeProperty('--mt-visual-height');
    }
  }
  function compactPanel(){
    if(!panel.hidden)panel.classList.toggle('mt-size-compact',
      panel.clientHeight<el('.mt-head').offsetHeight+el('form').offsetHeight+118);
  }
  const paneObserver=new ResizeObserver(compactPanel);
  for(const node of [panel,el('.mt-head'),el('form')])paneObserver.observe(node);
  function workspace(){
    const single=!wide.matches,cover=single && mobileChat;
    if(cover && !savedReadingPosition){
      savedReadingPosition=[window.scrollX,window.scrollY];
      for(const node of document.body.children)makeInactive(node);
      readingChanges.observe(document.body,{childList:true});
    }
    document.body.classList.toggle('mt-mobile-chat',cover);
    panel.hidden=single && !mobileChat;
    el('.mt-view-switch').hidden=!single;
    el('.mt-divider').hidden=single;
    el('.mt-show-reader').setAttribute('aria-pressed',String(!cover));
    el('.mt-show-tutor').setAttribute('aria-pressed',String(cover));
    if(!cover && savedReadingPosition){
      readingChanges.disconnect();
      for(const node of inactiveReadingNodes)node.inert=false;
      inactiveReadingNodes.clear();
      window.scrollTo({left:savedReadingPosition[0],top:savedReadingPosition[1],behavior:'instant'});
      savedReadingPosition=null;
    }
    pick.hidden=true;viewport();refresh();previewBook();
    if(!single && !splitLoading){
      splitLoading=true;
      const script=document.createElement('script');script.src=componentURL('panel-size.js');
      script.onerror=()=>{script.remove();splitLoading=false;};
      document.head.append(script);
    }
    if(!panel.hidden && !statusRequested){statusRequested=true;checkStatus();}
  }
  function show(){
    if(!wide.matches)mobileChat=true;
    workspace();
    (wide.matches && matchMedia('(pointer:fine)').matches?field:panel).focus({preventScroll:true});
  }
  function showReader(focusText=false){
    mobileChat=false;workspace();
    if(focusText){
      const target=reader();
      if(!target.hasAttribute('tabindex'))target.tabIndex=-1;
      target.focus({preventScroll:true});
    }else if(!wide.matches)el('.mt-show-reader').focus({preventScroll:true});
  }
  wide.addEventListener('change',()=>{
    if(!wide.matches && panel.contains(document.activeElement) && layer.hidden)mobileChat=true;
    workspace();
  });
  window.addEventListener('resize',viewport,{passive:true});
  window.visualViewport?.addEventListener('resize',viewport,{passive:true});
  window.visualViewport?.addEventListener('scroll',viewport,{passive:true});
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden && !panel.hidden && !busy && api!==sharedApi)checkStatus();
  });
  function setQuote(text,img='',page=place(),focus=null,answer=null){
    clearCopyPreview();
    quote=clean(text); image=img; contextPage=page;
    quotedAnswer=answer;
    selectionRevision++;bookFocus=focus;
    selectionPdf=quote||image?viewPdf():0;
    const card=el('.mt-context'); card.hidden=!quote&&!image;
    card.querySelector('strong').textContent=answer?'引用助教回答':'引用讲义';
    card.querySelector('p').textContent=quote; const preview=card.querySelector('img');
    preview.hidden=!image; if(image)preview.src=image; else preview.removeAttribute('src');previewBook();
  }
  function loadMath(){
    if(!mathReady){
      const sheets=document.querySelector('link[data-katex],link[rel="stylesheet"][href*="katex"]');
      const embedded=(location.protocol==='file:' || /offline\.html$/i.test(location.pathname)) &&
        Array.from(document.querySelectorAll('style')).some(tag=>tag.textContent.includes('KaTeX_Main'));
      const css=embedded || sheets?.sheet ? Promise.resolve():new Promise(resolve=>{
        const link=sheets||document.createElement('link');
        const timer=setTimeout(done,6000);
        function done(){clearTimeout(timer);resolve();}
        link.addEventListener('load',done,{once:true});link.addEventListener('error',done,{once:true});
        if(!sheets){link.rel='stylesheet';link.href=new URL('../ui/math/katex.css',assets);link.dataset.katex='';document.head.append(link);}
      });
      const js=window.katex?Promise.resolve():new Promise(resolve=>{
        const script=document.createElement('script');script.src=new URL('katex.js',assets);
        script.onload=script.onerror=resolve;document.head.append(script);
      });
      mathReady=Promise.all([css,js]).then(()=>window.katex||null);
    }
    return mathReady;
  }
  function continueAnswer(message){
    if(busy)return;
    const existing=field.value.trim();
    setQuote(message.text.slice(-1800),'',message.scope||place(),null,message);
    if(!existing)field.value='请从上一段中断的地方继续，补全公式和接下来的推导。';
    field.focus({preventScroll:true});previewBook();
    if(!existing && !el('.mt-send').disabled)el('form').requestSubmit();
  }
  async function displayAnswer(node,message){
    try{
      renderer ||= import(new URL('answer-render.mjs',assets).href).catch(error=>{renderer=null;throw error;});
      const result=await (await renderer).renderAnswer(node,message.text,loadMath,message.truncated);
      if(!message.truncated && !result.incomplete)return;
      const notice=document.createElement('div'),note=document.createElement('span'),follow=document.createElement('button');
      notice.className='mt-truncated';note.textContent=message.truncated?'回答达到输出上限。':'回答中有未闭合的公式。';
      follow.type='button';follow.textContent='继续讲解';follow.onclick=()=>continueAnswer(message);
      notice.append(note,follow);node.append(notice);
    }catch{
      const detail=document.createElement('details'),summary=document.createElement('summary'),raw=document.createElement('pre');
      summary.textContent='讲解排版未加载 · 查看模型原文';raw.textContent=message.text;detail.append(summary,raw);node.replaceChildren(detail);
    }
  }
  const renderedMessages=new WeakMap();
  function drawChat(focusReply=false){
    const fragment=document.createDocumentFragment();let lastReply=null;
    for(const m of chats[provider]){
      let row=renderedMessages.get(m);
      if(!row){
        row=document.createElement('article');row.className='mt-message';
        renderedMessages.set(m,row);
        if(m.role==='assistant' && m.model){
          const byline=document.createElement('small');byline.className='mt-answer-model';
          byline.textContent=providers[provider].service+' · '+m.model+(m.effortLabel?' · 思考'+m.effortLabel:'');row.append(byline);
        }
        const p=document.createElement('div');p.className='mt-'+m.role;
        if(m.role==='assistant'){answerRows.set(p,m);displayAnswer(p,m);}else p.textContent=m.text;
        row.append(p);
        if(m.sources?.length && books){
          const cited=document.createElement('small');cited.className='mt-cited';cited.append('教材依据：');
          for(const s of m.sources)cited.append(sourceAnchor(books,s.pdf),s.scan?'（图文） ':'（文字） ');
          row.append(cited);
        }
      }
      fragment.append(row);if(m.role==='assistant')lastReply=row;
    }
    thread.replaceChildren(fragment);
    if(focusReply && lastReply)requestAnimationFrame(()=>{scroll.scrollTop+=lastReply.getBoundingClientRect().top-scroll.getBoundingClientRect().top-8;});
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
    const parent=r.commonAncestorContainer.nodeType===1?r.commonAncestorContainer:r.commonAncestorContainer.parentElement;
    const answer=answerRows.get(parent.closest('.mt-assistant'));
    if(!answer && (!reader().contains(parent)||root.contains(parent)))return null;
    const container=document.createElement('div');container.append(r.cloneContents());
    for(const k of container.querySelectorAll('.katex'))k.replaceWith(k.querySelector('annotation')?.textContent||k.textContent);
    for(const k of container.querySelectorAll('.katex-mathml,.mt-truncated,script,style,button'))k.remove();
    for(const block of container.querySelectorAll('p,li,h1,h2,h3,h4,h5,h6,br'))block.after('\n');
    const whole=parent.closest('.katex')?.querySelector('annotation')?.textContent;
    const rect=r.getBoundingClientRect();
    return {text:clean(whole||container.textContent||sel.toString()),rect,page:answer?.scope||place(),focus:answer?null:bookFocusForRect(rect),answer};
  }
  function positionPick(){
    if(busy||!layer.hidden){pick.hidden=true;return;}
    selection=withSelection();pick.hidden=!selection?.text;
    if(!pick.hidden){
      pick.textContent=selection.answer?'引用选段':'问助教';
      pick.style.left=Math.max(4,Math.min(innerWidth-pick.offsetWidth-4,selection.rect.left))+'px';
      const top=selection.rect.top>54?selection.rect.top-pick.offsetHeight-6:selection.rect.bottom+6;
      pick.style.top=Math.max(3,Math.min(innerHeight-pick.offsetHeight-4,top))+'px';
    }
  }
  document.addEventListener('selectionchange',positionPick);
  document.addEventListener('scroll',()=>{pick.hidden=true;},{passive:true,capture:true});
  window.addEventListener('scroll',()=>{pick.hidden=true;},{passive:true});
  pick.onpointerdown=e=>e.preventDefault();
  pick.onclick=()=>{
    if(!selection || busy)return;
    setQuote(selection.text,'',selection.page,selection.focus,selection.answer);getSelection()?.removeAllRanges();pick.hidden=true;
    if(panel.hidden)show();else field.focus({preventScroll:true});
  };
  function openFromLauncher(){const s=withSelection();if(s && !busy)setQuote(s.text,'',s.page,s.focus,s.answer);show();}
  root.addEventListener('mechanicsopen',openFromLauncher);
  el('.mt-show-reader').onclick=()=>showReader();
  el('.mt-show-tutor').onclick=show;
  el('.mt-to-reader').onclick=()=>showReader(true);
  document.addEventListener('keydown',e=>{
    if(!wide.matches && mobileChat && (e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='k' &&
      !e.isComposing && !composing && document.getElementById('chapter-jump') && document.getElementById('search')){
      showReader(); // The reader's shortcut can now focus its search field.
    }
  },true);
  picker.onchange=()=>{provider=picker.value;manualProvider=true;initialModel=false;remember(scopeKey(),provider);drawChat();refresh();previewBook();};
  el('.mt-thinking').onchange=e=>{
    const model=quota?.models?.[provider] || providers[provider].model;
    const key=thinkingPreference(model),label=e.currentTarget.selectedOptions[0].text;
    thinkingChoices.set(key,label);remember(key,label);
  };
  el('.mt-image-option input').onchange=e=>{imageChoices.set(provider,e.currentTarget.checked);refresh();};
  el('.mt-use-campus').onclick=()=>{picker.value=sharedIds.find(id=>providers[id].campus && quota?.providers?.[id]) || 'ecnu';picker.onchange();field.focus({preventScroll:true});};
  el('.mt-help').onclick=()=>{
    const help=el('.mt-help-content');help.hidden=!help.hidden;
    el('.mt-help').setAttribute('aria-expanded',String(!help.hidden));
    if(!help.hidden)scroll.scrollTop=help.offsetTop;
  };
  el('.mt-remove').onclick=()=>setQuote('');
  function switchAccount(endpoint,token=''){
    api=endpoint;pair=token;quota=null;offline=false;
    // A pairing code stays in this tab's memory; a reload starts on the shared account.
    const saved=googleSetup && token && providers[provider].guide==='gemini'?provider:preference(scopeKey());
    manualProvider=allowedIds().includes(saved);
    provider=manualProvider?saved:'ecnu';initialModel=endpoint===sharedApi || !manualProvider;
    chats=endpoint===sharedApi?sharedChats:emptyChats();imageChoices.clear();
    googleSetup=false;
    drawChat();el('.mt-pair').hidden=true;el('.mt-account-options').open=false;refresh();previewBook();checkStatus();
  }
  el('.mt-shared').onclick=()=>{switchAccount(sharedApi);field.focus({preventScroll:true});};
  el('.mt-personal-google').onclick=()=>{
    googleSetup=true;const options=el('.mt-account-options');
    options.open=true;refresh();el('.mt-guide').focus();
  };
  el('.mt-account-options').ontoggle=()=>{
    if(!el('.mt-account-options').open){googleSetup=false;el('.mt-pair').hidden=true;refresh();}
  };
  el('.mt-connect').onclick=()=>{
    const box=el('.mt-pair');box.hidden=!box.hidden;
    el('.mt-connect').setAttribute('aria-expanded',String(!box.hidden));
    if(!box.hidden)box.querySelector('input').focus();
  };
  el('.mt-pair input').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el('.mt-pair button').click();}};
  el('.mt-pair button').onclick=()=>{
    const input=el('.mt-pair input'),connection=parsePair(input.value.trim());
    if(!connection){status.textContent='请粘贴本机阅读器显示的连接码。模型密钥应填在本机设置页。';input.value='';input.focus();return;}
    input.value='';switchAccount(connection.endpoint,connection.token);field.focus({preventScroll:true});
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
  el('.mt-area').onclick=()=>{showReader();layer.hidden=false;el('.mt-cancel').focus({preventScroll:true});};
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
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && !e.isComposing && !composing && e.keyCode!==229){if(!layer.hidden)finishBox();else if(!wide.matches && mobileChat)showReader();}});
  function copyQuestion(openCampus){
    const question=field.value.trim(), signature=campusSignature();
    if(openCampus && !question && !quote && !image)return true;
    if(!question && !quote && !image && !viewPdf()){
      status.textContent='先写下问题，或选中想问的讲义内容，再复制。';
      field.focus();return false;
    }
    const visible=payloadInput(question,false);
    const visibleDraft=[quote||image?contextPage:place(),visible.selectionText,'（仅附当时可见的文字。需要图示时请在对话中另附原图。）',question].filter(Boolean).join('\n\n');
    const cached=preparedLink?.signature===signature && preparedLink;
    const draft=cached?Promise.resolve(cached):attachBook(visible).then(attached=>
      campusSignature()===signature
        ? {message:plainMessage(question,attached)}
        : {message:visibleDraft,visibleOnly:true}
    ).catch(()=>({message:visibleDraft,visibleOnly:true}));

    // Start the clipboard operation before the native link opens a new tab.
    // ClipboardItem can receive the text once any adjacent pages have loaded.
    let write;
    try{
      if(cached && navigator.clipboard?.writeText)write=navigator.clipboard.writeText(cached.message);
      else if(navigator.clipboard?.write && typeof ClipboardItem==='function'){
        const text=draft.then(({message})=>new Blob([message],{type:'text/plain'}));
        write=navigator.clipboard.write([new ClipboardItem({'text/plain':text})]);
      }else write=draft.then(({message})=>navigator.clipboard.writeText(message));
    }catch{write=Promise.reject();}
    Promise.all([draft,write.then(()=>true,()=>false)]).then(([result,copied])=>{
      if(signature!==campusSignature())return;
      clearCopyPreview();
      if(copied){
        const what=result.visibleOnly?'已复制问题和可见文字，教材附页尚未载入。':'已复制问题和引用。';
        status.textContent=what+(openCampus?'在校园页粘贴，选好思考档位后再发送。':'');
        return;
      }
      const box=document.createElement('textarea');box.className='mt-manual-copy';box.readOnly=true;
      box.setAttribute('aria-label','可手动复制的问题与引用');box.value=result.message;
      el('form').append(box);box.focus({preventScroll:true});box.select();
      status.textContent=openCampus?'浏览器未允许自动复制。请手动复制下方文字，回校园页粘贴后发送。':'浏览器未允许自动复制。请手动复制下方文字。';
    });
    return true;
  }
  el('.mt-copy').onclick=()=>copyQuestion(false);
  el('.mt-campus-open').onclick=e=>{if(!copyQuestion(true))e.preventDefault();};
  field.onkeydown=e=>{
    if(e.key!=='Enter' || e.defaultPrevented || composing || e.isComposing || e.keyCode===229 || e.altKey)return;
    if(justCommitted){e.preventDefault();return;}
    if(busy){e.preventDefault();return;}
    if(e.ctrlKey || e.metaKey){
      e.preventDefault();
      if(field.value.length-(field.selectionEnd-field.selectionStart)<field.maxLength){
        field.setRangeText('\n',field.selectionStart,field.selectionEnd,'end');
        field.dispatchEvent(new Event('input',{bubbles:true}));
      }
      return;
    }
    if(e.shiftKey)return;
    e.preventDefault();
    if(e.repeat || !field.value.trim())return;
    if(!sendButton.disabled)el('form').requestSubmit(sendButton);
    else {
      const campus=el('.mt-campus-open');
      if(!campus.hidden && campus.classList.contains('mt-primary'))campus.click();
    }
  };
  el('form').onsubmit=async e=>{
    e.preventDefault();const question=field.value.trim();if(!question){field.focus();return;}
    if(busy||el('.mt-send').disabled)return;
    busy=true;refresh();
    try{
      const scope=place(),sentRevision=selectionRevision,selectedPlace=quote||image?contextPage:scope;
      const settingsRevision=api!==sharedApi?quota?.settingsRevision:undefined;
      const sendImages=api===sharedApi || el('.mt-image-option input').checked;
      const attached=await attachBook(payloadInput(question,sendImages));
      if(place()!==scope || sentRevision!==selectionRevision)throw new Error('阅读位置已改变，请核对引用页码后再发送。');
      const history=chats[provider].slice(-4).map(m=>({role:m.role,text:m.role==='assistant'?m.text.slice(-2400):m.text.slice(0,2400)}));
      const thinkingLevel=el('.mt-thinking').hidden?undefined:el('.mt-thinking').value;
      const effortLabel=thinkingLevel?el('.mt-thinking').selectedOptions[0]?.text:'';
      const googleEligible=api===sharedApi && providers[provider].guide==='gemini'?true:undefined;
      let data,response;
      try{
        response=await fetch(api+'/ask',{method:'POST',headers:{'Content-Type':'application/json',...(pair?{'X-Reader-Session':pair}:{})},signal:AbortSignal.timeout(200000),
          body:JSON.stringify({provider,question,quote:attached.quote,image:sendImages?attached.image:'',page:selectedPlace,history,settingsRevision,thinkingLevel,googleEligible})});
        data=await response.json();
      }catch{
        connectionFailed();
        throw new Error(api===sharedApi?'共享线路没有返回答复。问题已保留，可重新连接或用校园账号提问。':'未收到本机阅读器的答复。问题已保留，请检查阅读器后重新连接。');
      }
      if(response.status===409 && api!==sharedApi){
        await checkStatus();
        throw new Error('个人接口设置已更新。请核对回答模型，再次发送。');
      }
      if(!response.ok||!data.answer){
        if(data.truncated)throw new Error((data.error||'模型达到输出上限，还没有返回正文。')+' 可以缩小问题范围后再发送。');
        throw new Error(data.error||'问答服务暂时不可用。');
      }
      if(settingsRevision!==undefined && quota?.settingsRevision!==settingsRevision)throw new Error('个人接口设置已更新，请核对模型后再提问。');
      chats[provider].push({role:'user',text:question},{role:'assistant',text:data.answer,effortLabel,truncated:data.truncated===true,sources:attached.sources,scope,selectionRevision:sentRevision,contextId:attached.contextId||'',model:data.model||quota?.models?.[provider]||providers[provider].model});field.value='';clearCopyPreview();drawChat(true);busy=false;refresh();previewBook();checkStatus();
    }catch(err){busy=false;refresh();if(el('.mt-campus-open').hidden)el('.mt-copy').hidden=false;status.textContent=err instanceof TypeError?'无法连接问答服务，可以复制问题与引用后再试。':err.message;}
  };
  // Apply the remembered split before showing the panes or fetching the drag handler.
  if(wide.matches){
    try{
      const stored=Number(localStorage.getItem('mechanics-tutor-v1:side-width'));
      if(Number.isFinite(stored) && stored>=320)
        document.body.style.setProperty('--mt-side-width','clamp(320px,'+Math.round(stored)+'px,min(56vw,calc(100vw - 540px)))');
    }catch{}
  }
  document.body.classList.add('mt-workspace-active');
  workspace();
})();
