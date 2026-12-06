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
    '<aside id="mt-panel" aria-label="力学答疑" tabindex="-1" hidden><div class="mt-panel-body"><header class="mt-head"><img alt=""><strong>力学答疑</strong><button type="button" class="mt-reset" hidden>新对话</button><button type="button" class="mt-help" aria-expanded="false" aria-controls="mt-help-content">怎么用</button></header>'+
    '<div class="mt-scroll"><div class="mt-config"><label for="mt-model">模型</label><select id="mt-model" class="mt-model" aria-label="选择模型和接口"></select><label for="mt-thinking" class="mt-thinking-label" hidden>思考强度</label><select id="mt-thinking" class="mt-thinking" hidden></select>'+
    '<details class="mt-account-options"><summary>使用自己的接口</summary><p class="mt-account-note"></p><div class="mt-account"><a class="mt-guide" target="_blank" rel="noopener">下载与设置阅读器</a><button type="button" class="mt-connect">连接本机</button><button type="button" class="mt-shared">使用站长额度</button></div>'+
    '<div class="mt-pair" hidden><label>临时连接码<input type="password" aria-label="临时连接码" autocomplete="off" maxlength="55" placeholder="端口.连接码"></label><button type="button">连接</button><small>从电脑的个人阅读器复制连接码。平台密钥填在阅读器的本机设置页。</small></div></details></div>'+
    '<div id="mt-help-content" class="mt-help-content" hidden><dl><dt>问跨页题</dt><dd>选中题号或题干，助教会查找相邻页上的题头和续文。发送前可核对下方页码；也可以写「第 206–208 页例 5」指定范围。若同页有几道题，请写出题号或框出想问的一段。</dd>'+
    '<dt>问某个公式</dt><dd>选中一句话后点「问助教」。遇到图形、上下标或识别错误，切换原书的「原页」，打开「＋ 附件」并选「框选讲义」把图一起带上。</dd>'+
    '<dt>追问讲解中的一步</dt><dd>选中讲义里的文字，点「问助教」。也可选中助教的回答，再点「引用选段」。手机可在页顶切换「讲解」与「AI 助教」，保留问题和对话。</dd><dt>选择回答方式</dt><dd>截图可直接粘贴、拖进输入框，或从「＋ 附件」添加。站内会直接发送图片。打开校园页时，问题会填入输入框，图片会尝试复制到剪贴板。把图粘进去后，再选思考强度并发送。</dd><dt>当前 API 模型</dt><dd class="mt-model-id"></dd></dl><a class="mt-full-guide">完整使用指南</a> <a href="https://github.com/Pal-AI-Lab/Coopanion" target="_blank" rel="noopener">角色绘制 · Coopanion</a></div>'+
    '<p class="mt-empty-tip">选中正文，点「问助教」即可引用。</p><div class="mt-thread"></div><div class="mt-context" hidden><div><strong>引用讲义</strong><button type="button" class="mt-remove">移除</button></div><p></p><img hidden alt="框选的题图"></div></div>'+
    '<form><div class="mt-composer"><div class="mt-photo" hidden><img alt="待发送的图片"><span>图片</span><button type="button" aria-label="移除图片">×</button></div>'+
    '<input class="mt-image-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" aria-label="选择图片" hidden>'+
    '<textarea id="mt-question" enterkeyhint="send" aria-describedby="mt-shortcuts" rows="2" maxlength="1600" aria-label="你的力学问题" placeholder="写下问题，或粘贴截图…"></textarea>'+
    '<div class="mt-composer-bar"><details class="mt-attach"><summary><span aria-hidden="true">＋</span> 附件</summary><div class="mt-tools"><button type="button" class="mt-upload">添加图片</button><button type="button" class="mt-to-reader">去正文选段</button><button type="button" class="mt-area">框选讲义</button></div></details>'+
    '<span class="mt-shortcuts" id="mt-shortcuts">Enter 发送 · Shift / Ctrl + Enter 换行</span>'+
    '<div class="mt-composer-actions">'+
    '<button type="button" class="mt-campus-open" title="将问题和讲义带到 ChatECNU，确认后由你发送" hidden>去校园页提问</button>'+
    '<button class="mt-send" type="submit" aria-label="发送问题" disabled>↑</button></div></div></div>'+
    '<p class="mt-photo-status" role="status"></p><div class="mt-book" aria-live="polite"></div><label class="mt-image-option" hidden><input type="checkbox">自动附上教材图片</label>'+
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
  const attachedFile=el('.mt-image-file'), photoStrip=el('.mt-photo'), composer=el('.mt-composer');
  let photo=null, loadingPhoto=false, photoVersion=0, draftVersion=0;
  const hasPrompt=()=>Boolean(field.value.trim() || image || photo);
  function syncSendButton(){sendButton.disabled=sendButton.hidden || busy || campusOpening || loadingPhoto || !hasPrompt();}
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
  let books, bookLoading=null, previewTimer, campusOpening=false, quotedSection=null;
  let bookFocus=null, selectionRevision=0, previewRevision=0;
  function loadBooks(){
    if(!bookLoading)bookLoading=import(componentURL('book-pages.mjs').href).then(module=>books=module).catch(()=>{bookLoading=null;throw new Error('教材页码索引加载失败，请刷新后重试。');});
    return bookLoading;
  }
  function lessonExercise(){
    const link=document.getElementById('open-source-book');
    if(!link || !/^#\d+-\d+$/.test(location.hash))return null;
    const url=new URL(link.href);
    const id=location.hash.slice(1), page=Number(url.searchParams.get('p'));
    return url.searchParams.get('from')===id ? {id,pdf:page>=1 && page<=504?page+9:0}:null;
  }
  function bookPosition(){
    const pdf=viewPdf(),lesson=lessonExercise();
    const last=chats[provider].findLast(message=>message.role==='assistant');
    const prior=last?.sources?.length && last.scope===place() && last.selectionRevision===selectionRevision ? last:null;
    return {lesson,prior,answer:quotedAnswer,focus:bookFocus,current:selectionPdf||pdf||lesson?.pdf,
      originId:pdf?new URLSearchParams(location.search).get('from'):''};
  }
  function bookRequest(question,module,position=bookPosition()){
    const explicit=module.parsePageNumbers(question), {lesson,prior,answer,focus,current,originId}=position;
    const previousPages=prior?.sources.filter(s=>s.anchor!==false).map(s=>s.pdf)||[];
    const answerPages=answer?.sources?.filter(s=>s.anchor!==false).map(s=>s.pdf)||[];
    const pdfs=explicit.length?explicit:answerPages.length?answerPages:previousPages.length?previousPages:current?[current]:[];
    return {pdfs,exerciseId:!answer && lesson && (!explicit.length || pdfs.includes(lesson.pdf)) ? lesson.id : '',
      originExerciseId:!explicit.length && /^\d+-\d+$/.test(originId||'')?originId:'',
      focus:focus && pdfs.includes(focus.pdf)?focus:null,contextId:!explicit.length?(answer||prior)?.contextId:''};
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
              field.value=(label+' '+field.value.trim()).trim().slice(0,field.maxLength);
              draftVersion++;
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
  const campusUrl='https://chat.ecnu.edu.cn/html/#/welcome';
  const omitLecture='nav,footer,button,script,style,[hidden],.layered-note,.study-footer,.learning-guide,.source,.knowledge-source,.review-return,.back-reference';
  function currentLecture(){
    if(viewPdf())return null;
    const content=reader();
    if(quotedSection?.isConnected && content.contains(quotedSection))return quotedSection;
    const sections=Array.from(content.querySelectorAll('.study-section'));
    if(sections.length)return sections.find(node=>node.getBoundingClientRect().bottom>Math.min(180,innerHeight/3))||sections.at(-1);
    return content.querySelector(':scope > article');
  }
  function lectureSnapshot(withImage){
    const section=currentLecture();
    if(!section)return {text:'',image:''};
    let text='', focusAt=0, foundFocus=false;
    const block='p,section,article,div,li,summary,h1,h2,h3,h4,h5,figure,tr,.equation,.math-block';
    function visit(node){
      if(node.nodeType===Node.TEXT_NODE){text+=node.data.replace(/\s+/g,' ');return;}
      if(!(node instanceof HTMLElement)||node.matches(omitLecture)||!isLaidOut(node))return;
      if(node.matches('.katex')){
        const tex=node.querySelector('annotation[encoding="application/x-tex"]')?.textContent.replace(/\s+/g,' ');
        if(tex){const mark=node.closest('.equation,.math-block,.katex-display,.prose-display')?'$$':'$';text+=mark+tex+mark;}
        return;
      }
      if(node.matches('img')){
        const src=node.currentSrc || node.src;
        text+='\n[讲义插图'+(node.alt?'：'+node.alt:'')+(/^https?:/.test(src)?' '+src:'')+']\n';
        return;
      }
      const separate=node.matches(block);
      if(separate){
        text+='\n';
        if(!foundFocus && node.matches('p,h2,h3,.equation,.math-block') && node.getBoundingClientRect().bottom>Math.min(160,innerHeight/3)){
          focusAt=text.length;foundFocus=true;
        }
      }
      if(node.matches('details:not([open])'))return;
      if(node.matches('br'))text+='\n';
      if(node.matches('td,th') && node.previousElementSibling)text+=' | ';
      for(const child of node.childNodes)visit(child);
      if(separate)text+='\n';
    }
    visit(section);
    const normalize=value=>value.replace(/ +/g,' ').replace(/ *\n */g,'\n').replace(/\n{2,}/g,'\n').trim();
    const max=6200, full=normalize(text);
    if(full.length>max){
      const exact=quote?full.indexOf(quote.slice(0,80)):-1;
      const focus=exact>=0?exact:normalize(text.slice(0,focusAt)).length;
      const start=Math.max(0,Math.min(focus-1200,full.length-4700));
      const line=full.lastIndexOf('\n',start);
      const from=line>=0?line+1:start, to=from>1450?from+4650:max;
      text=(from>1450?full.slice(0,1450)+'\n［中间略］\n':'')+full.slice(from>1450?from:0,to)+(to<full.length?'\n［其余讲义略］':'');
    }else text=full;
    let photo='';
    if(withImage && !image){
      const figures=Array.from(section.querySelectorAll('img')).filter(node=>node.naturalWidth && isLaidOut(node));
      const figure=figures.find(node=>{
        const box=node.getBoundingClientRect();
        return box.bottom>0 && box.top<innerHeight;
      })||figures[0];
      if(figure){try{photo=cropped(figure,figure.getBoundingClientRect());}catch{}}
    }
    return {text,image:photo};
  }
  function isLaidOut(node){return node.checkVisibility?.() ?? Boolean(node.getClientRects().length);}
  function payloadInput(question,withImage){
    const lecture=lectureSnapshot(withImage && !photo);
    const prior=chats[provider].filter(message=>!message.draft && !message.failed && !message.pending).slice(-2);
    const priorTurn=prior[1]?.role==='assistant' && prior[1].scope===place() && !quotedAnswer ?
      '最近一轮站内问答\n学生：'+prior[0].text.slice(0,600)+'\n助教：'+prior[1].text.slice(-2000):'';
    return {question,withImage:withImage && !photo,lectureText:lecture.text,selectionText:quotedAnswer?'引用助教回答：\n'+quote:quote,
      selectionImage:photo?.data||image||lecture.image,page:quote||image?contextPage:place(),priorTurn,position:bookPosition()};
  }
  async function attachBook(input){
    const position=input.position||bookPosition();
    const module=await loadBooks();
    return module.bookContext({...input,...bookRequest(input.question,module,position)});
  }
  function baseAttachment(input){
    return {quote:[input.selectionText && '读者引用的内容\n'+input.selectionText,
      input.lectureText && '当前讲义（题干及已展开的正文，公式用 LaTeX）\n'+input.lectureText].filter(Boolean).join('\n\n'),
      image:input.selectionImage,sources:[],contextId:'',missing:true};
  }
  async function attachmentForSend(input){
    try{return await attachBook(input);}
    catch(error){
      const fallback=baseAttachment(input);
      if(!fallback.quote && !fallback.image)throw error;
      return fallback;
    }
  }
  function plainMessage(input,attached){
    const pages=attached.sources.map(({pdf})=>books.pageLabel(pdf)+' '+books.pageLink(pdf)).join('\n');
    return ['问题：'+input.question,'阅读位置：'+input.page,attached.quote,pages && '教材原页\n'+pages,input.priorTurn,
      input.selectionImage?'这条问题有一张截图，请附图后再发送。':pages?'如需核对图片，可打开原页。':''].filter(Boolean).join('\n\n');
  }
  function previewBook(){
    syncSendButton();
    const revision=++previewRevision;
    clearTimeout(previewTimer);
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
        const input={question,selectionText:quote};
        const attached=await attachBook(input);
        if(revision!==previewRevision || campusSignature()!==signature)return;
        describeBooks(attached);
      }catch(err){if(revision===previewRevision && campusSignature()===signature)el('.mt-book').textContent=err.message;}
    },260);
  }
  function campusSignature(){return JSON.stringify([draftVersion,selectionRevision,place(),provider,chats[provider].length]);}
  function clearCopyPreview(){el('.mt-manual-copy')?.remove();}
  field.addEventListener('input',()=>{draftVersion++;clearCopyPreview();previewBook();});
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
    el('.mt-model-id').textContent=config.service+' · '+(effectiveModel||'请先配置模型')+(effectiveModel===config.model && config.version?' · '+config.version:'');
    const fallback=el('.mt-fallback a');
    const showCampusLink=!busy && (config.campus || !personal && (offline || checking));
    const showStudioLink=canOpenGoogle && !ready && !busy && !checking;
    const campusLink=el('.mt-campus-open');
    campusLink.hidden=!showCampusLink;
    campusLink.disabled=campusOpening;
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
    el('.mt-shortcuts').hidden=!ready;
    el('.mt-reset').hidden=!chats[provider].length;
    el('.mt-reset').disabled=busy;
    let message='';
    if(busy)message='正在解答上一问…';
    else if(checking)message=personal?'正在连接本机阅读器…':'正在检查共享模型…';
    else if(offline)message=personal?'未连上本机阅读器。请保持阅读器开启后重新连接。':'当前网络连不上共享助教。可以重试，或点「去校园页提问」。';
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
  function setQuote(text,img='',page=place(),focus=null,answer=null,section=null){
    clearCopyPreview();
    quote=clean(text); image=img; contextPage=page;
    quotedAnswer=answer;quotedSection=section;
    selectionRevision++;bookFocus=focus;
    selectionPdf=quote||image?viewPdf():0;
    const card=el('.mt-context'); card.hidden=!quote&&!image;
    card.querySelector('strong').textContent=answer?'引用助教回答':'引用讲义';
    card.querySelector('p').textContent=quote; const preview=card.querySelector('img');
    preview.hidden=!image; if(image)preview.src=image; else preview.removeAttribute('src');previewBook();
  }
  function setPhoto(value){
    clearCopyPreview();
    photo=value;
    photoStrip.hidden=!value;
    const preview=photoStrip.querySelector('img');
    if(value)preview.src=value.data;else preview.removeAttribute('src');
    photoStrip.querySelector('span').textContent=value?.label||'图片';
    draftVersion++;
    previewBook();
  }
  async function readPhoto(file,label){
    if(!file)return;
    const version=++photoVersion;
    loadingPhoto=true;syncSendButton();
    let url;
    try{
      if(file.size>25*1024*1024)throw new Error('图片超过 25 MB。请裁剪或缩小后再添加。');
      url=URL.createObjectURL(file);
      const bitmap=new Image();bitmap.src=url;await bitmap.decode();
      if(version!==photoVersion)return;
      const canvas=document.createElement('canvas');
      let data='';
      for(const edge of [1800,1400,1050,760]){
        const scale=Math.min(1,edge/Math.max(bitmap.naturalWidth,bitmap.naturalHeight));
        canvas.width=Math.max(1,Math.round(bitmap.naturalWidth*scale));
        canvas.height=Math.max(1,Math.round(bitmap.naturalHeight*scale));
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
        data=canvas.toDataURL('image/jpeg',.86);
        if(data.startsWith('data:image/jpeg;base64,') && data.length<=500000)break;
        data='';
      }
      if(!data)throw new Error('图片未能压缩，请裁剪后重试。');
      if(image)setQuote(quote,'',contextPage,bookFocus,quotedAnswer,quotedSection);
      setPhoto({data,label});
      photoStrip.querySelector('span').title=label;
      el('.mt-photo-status').textContent='';
    }catch(error){
      if(version===photoVersion)el('.mt-photo-status').textContent=error instanceof DOMException?'图片无法读取，请使用 PNG、JPG 或 WebP。':error.message;
    }finally{
      if(url)URL.revokeObjectURL(url);
      if(version===photoVersion){loadingPhoto=false;syncSendButton();}
    }
  }
  el('.mt-upload').onclick=()=>attachedFile.click();
  attachedFile.onchange=()=>{
    const file=attachedFile.files[0];
    attachedFile.value='';
    if(file){readPhoto(file,file.name);field.focus({preventScroll:true});}
  };
  photoStrip.querySelector('button').onclick=()=>{
    photoVersion++;loadingPhoto=false;setPhoto(null);field.focus({preventScroll:true});
  };
  field.addEventListener('paste',event=>{
    const item=[...(event.clipboardData?.items||[])].find(item=>item.kind==='file' && item.type.startsWith('image/'));
    const file=item?.getAsFile() || [...(event.clipboardData?.files||[])].find(file=>file.type.startsWith('image/'));
    if(!file)return;
    event.preventDefault();readPhoto(file,'截图');
  });
  function draggedFiles(event){return Array.from(event.dataTransfer?.types||[]).includes('Files');}
  composer.addEventListener('dragover',event=>{
    if(draggedFiles(event)){event.preventDefault();event.dataTransfer.dropEffect='copy';}
  });
  composer.addEventListener('drop',event=>{
    if(!draggedFiles(event))return;
    event.preventDefault();
    const file=[...event.dataTransfer.files].find(file=>file.type.startsWith('image/'));
    if(file)readPhoto(file,file.name);
    else el('.mt-photo-status').textContent='请选择 PNG、JPG 或 WebP 图片。';
  });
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
  function drawChat(scrollToLatest=false){
    const fragment=document.createDocumentFragment();let latest=null;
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
        if(m.material){
          const details=document.createElement('details'), label=document.createElement('summary');
          details.className='mt-sent-context';
          label.textContent=(m.draft?'校园页草稿材料':'本条提问的材料')+(m.material.missing?' · 教材页未附上':'');
          details.append(label);
          if(m.material.quote){const pre=document.createElement('pre');pre.textContent=m.material.quote;details.append(pre);}
          if(m.material.image){const img=new Image();img.alt='发给助教的图片';img.src=m.material.image;details.append(img);}
          if(m.draft && m.material.image){
            const actions=document.createElement('div');actions.className='mt-photo-actions';
            const copy=document.createElement('button');copy.type='button';copy.textContent='复制图片';
            copy.onclick=async()=>{copy.textContent=await copyPhoto(m.material.image)?'已复制图片':'复制失败，可下载图片';};
            const download=document.createElement('a');download.href=m.material.image;download.download='力学提问截图.jpg';download.textContent='下载图片';
            actions.append(copy,download);details.append(actions);
          }
          row.append(details);
        }
        if(m.failed){
          const notice=document.createElement('div');notice.className='mt-failed';
          const retry=document.createElement('button');retry.type='button';retry.textContent='重试这条';
          retry.onclick=()=>{if(!busy && !campusOpening && !sendButton.hidden)runTurn(m.turn,m);};
          notice.append('未发送成功 ',retry);row.append(notice);
        }
        if(m.sources?.length && books){
          const cited=document.createElement('small');cited.className='mt-cited';cited.append('教材依据：');
          for(const s of m.sources)cited.append(sourceAnchor(books,s.pdf),s.scan?'（图文） ':'（文字） ');
          row.append(cited);
        }
      }
      fragment.append(row);latest=row;
    }
    thread.replaceChildren(fragment);
    if(scrollToLatest && latest)requestAnimationFrame(()=>{scroll.scrollTop+=latest.getBoundingClientRect().top-scroll.getBoundingClientRect().top-8;});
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
    return {text:clean(whole?'$'+whole+'$':container.textContent||sel.toString()),rect,page:answer?.scope||place(),
      focus:answer?null:bookFocusForRect(rect),answer,section:parent.closest('.study-section')};
  }
  function positionPick(){
    if(!layer.hidden){pick.hidden=true;return;}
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
    if(!selection)return;
    setQuote(selection.text,'',selection.page,selection.focus,selection.answer,selection.section);getSelection()?.removeAllRanges();pick.hidden=true;
    if(panel.hidden)show();else field.focus({preventScroll:true});
  };
  function openFromLauncher(){const s=withSelection();if(s)setQuote(s.text,'',s.page,s.focus,s.answer,s.section);show();}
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
  el('.mt-reset').onclick=()=>{chats[provider]=[];clearDraft();drawChat();refresh();field.focus();};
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
    if(result.text||result.image){
      if(result.image){photoVersion++;loadingPhoto=false;setPhoto(null);}
      setQuote(result.text,result.image,place(),result.focus);
    }else status.textContent='选区里没有可引用的内容，再框一次正文或题图。';};
  layer.onpointercancel=()=>{if(start)finishBox();};
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && !e.isComposing && !composing && e.keyCode!==229){if(!layer.hidden)finishBox();else if(!wide.matches && mobileChat)showReader();}});
  function manualCopy(message,notice){
    clearCopyPreview();
    const box=document.createElement('textarea');box.className='mt-manual-copy';box.readOnly=true;
    box.setAttribute('aria-label','可手动复制的问题与引用');box.value=message;
    el('form').append(box);box.focus({preventScroll:true});box.select();
    status.textContent=notice;
  }
  function clearDraft(){
    field.value='';attachmentMenu.open=false;
    photoVersion++;loadingPhoto=false;setPhoto(null);setQuote('');
    el('.mt-photo-status').textContent='';
  }
  async function copyPhoto(src){
    try{
      if(!navigator.clipboard?.write || typeof ClipboardItem!=='function')return false;
      const png=(async()=>{
        const bitmap=new Image();bitmap.src=src;await bitmap.decode();
        const canvas=document.createElement('canvas');canvas.width=bitmap.naturalWidth;canvas.height=bitmap.naturalHeight;
        canvas.getContext('2d').drawImage(bitmap,0,0);
        return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('图片无法复制')),'image/png'));
      })();
      await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
      return true;
    }catch{return false;}
  }
  function copyQuestion(){
    if(busy || campusOpening || loadingPhoto)return;
    const question=field.value.trim();
    if(!question){field.focus();return;}
    const signature=campusSignature(),input=payloadInput(question,false);
    const draft=attachmentForSend(input).then(attached=>plainMessage(input,attached),()=>plainMessage(input,baseAttachment(input)));
    let write;
    try{
      if(navigator.clipboard?.write && typeof ClipboardItem==='function'){
        write=navigator.clipboard.write([new ClipboardItem({'text/plain':draft.then(text=>new Blob([text],{type:'text/plain'}))})]);
      }else write=draft.then(text=>navigator.clipboard.writeText(text));
    }catch{write=Promise.reject();}
    Promise.all([draft,write.then(()=>true,()=>false)]).then(([message,copied])=>{
      if(signature!==campusSignature())return;
      if(copied){clearCopyPreview();status.textContent='已复制问题与材料。';}
      else manualCopy(message,'浏览器未允许自动复制，请手动复制下方文字。');
    });
  }
  async function openCampusDraft(){
    if(busy || campusOpening || loadingPhoto)return;
    const question=field.value.trim();
    if(!question && !quote && !image && !photo){window.open(campusUrl,'_blank','noopener,noreferrer');return;}
    const signature=campusSignature(),input=payloadInput(question||(image||photo?'请讲解这张图里的力学问题。':'请讲解我引用的这一步。'),false);
    const clipboard=input.selectionImage?copyPhoto(input.selectionImage):Promise.resolve(false);
    const target=window.open('about:blank','_blank');
    if(target){target.opener=null;target.document.title='准备校园页草稿';target.document.body.textContent='正在整理问题和讲义…';}
    campusOpening=true;refresh();status.textContent='正在准备校园页草稿…';
    try{
      const attached=await attachmentForSend(input);
      if(signature!==campusSignature())throw new Error('问题或阅读位置有变化，请核对后再打开校园页。');
      const message=plainMessage(input,attached);
      if(!target || target.closed){manualCopy(message,'新标签页未打开。可复制下方草稿，或允许弹窗后再试。');return;}
      // ChatECNU handles fill as editable input. Its submit command would send immediately.
      target.location.replace(campusUrl+'?fill='+encodeURIComponent(message));
      chats[provider].push({role:'user',text:input.question,draft:true,material:{quote:message,image:input.selectionImage,missing:attached.missing}});
      clearDraft();drawChat(true);
      if(input.selectionImage){
        el('.mt-photo-status').textContent=await clipboard?'图片已复制。在校园页粘贴图片后再发送。':'可在「校园页草稿材料」中复制或下载图片，再到校园页添加。';
      }
      status.textContent='已在新标签页打开校园草稿，请确认后发送。';
    }catch(error){
      target?.close();status.textContent=error.message;
    }finally{
      campusOpening=false;el('.mt-campus-open').disabled=false;el('.mt-reset').hidden=!chats[provider].length;syncSendButton();
    }
  }
  el('.mt-copy').onclick=copyQuestion;
  el('.mt-campus-open').onclick=openCampusDraft;
  field.onkeydown=e=>{
    if(e.key!=='Enter' || e.defaultPrevented || composing || e.isComposing || e.keyCode===229 || e.altKey)return;
    if(justCommitted){e.preventDefault();return;}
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
    if(e.repeat || busy || campusOpening || loadingPhoto || !hasPrompt())return;
    if(!sendButton.disabled)el('form').requestSubmit(sendButton);
    else {
      const campus=el('.mt-campus-open');
      if(!campus.hidden && campus.classList.contains('mt-primary'))campus.click();
    }
  };
  el('form').onsubmit=e=>{
    e.preventDefault();
    if(!hasPrompt()){field.focus();return;}
    if(sendButton.disabled)return;
    const draft=field.value, question=draft.trim() || '请讲解这张图里的力学问题。';
    const conversation=chats[provider], sendBookImages=api===sharedApi || el('.mt-image-option input').checked;
    const turn={
      draft,question,scope:place(),conversation,
      input:payloadInput(question,sendBookImages),
      quoteArgs:[quote,image,contextPage,bookFocus,quotedAnswer,quotedSection],photo,
      history:conversation.filter(m=>!m.draft && !m.failed && !m.pending).slice(-4)
        .map(m=>({role:m.role,text:m.role==='assistant'?m.text.slice(-2400):m.text.slice(0,2400)}))
    };
    clearDraft();
    turn.draftVersion=draftVersion;
    turn.selectionRevision=selectionRevision;
    if(matchMedia('(pointer:fine)').matches)field.focus({preventScroll:true});
    runTurn(turn);
  };
  async function runTurn(turn,retry=null){
    const {conversation,question,input,history,scope}=turn;
    const settingsRevision=api!==sharedApi?quota?.settingsRevision:undefined;
    const thinkingLevel=el('.mt-thinking').hidden?undefined:el('.mt-thinking').value;
    const effortLabel=thinkingLevel?el('.mt-thinking').selectedOptions[0]?.text:'';
    const googleEligible=api===sharedApi && providers[provider].guide==='gemini'?true:undefined;
    const outgoing=retry||{role:'user',text:question};
    if(retry)conversation.splice(conversation.indexOf(retry),1);
    outgoing.pending=true;outgoing.failed=false;renderedMessages.delete(outgoing);
    conversation.push(outgoing);
    busy=true;refresh();drawChat(true);
    try{
      const attached=outgoing.material || await attachmentForSend(input);
      if(attached.quote || attached.image){outgoing.material=attached;renderedMessages.delete(outgoing);drawChat();}
      let data,response;
      try{
        response=await fetch(api+'/ask',{method:'POST',headers:{'Content-Type':'application/json',...(pair?{'X-Reader-Session':pair}:{})},signal:AbortSignal.timeout(200000),
          body:JSON.stringify({provider,question,quote:attached.quote,image:attached.image||'',page:input.page,history,settingsRevision,thinkingLevel,googleEligible})});
        data=await response.json();
      }catch{
        connectionFailed();
        throw new Error(api===sharedApi?'共享线路没有返回答复。可重新连接或用校园账号提问。':'未收到本机阅读器的答复，请检查阅读器后重新连接。');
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
      outgoing.pending=false;delete outgoing.turn;
      conversation.push({role:'assistant',text:data.answer,effortLabel,
        truncated:data.truncated===true,sources:attached.sources,scope,selectionRevision:turn.selectionRevision,contextId:attached.contextId||'',
        model:data.model||quota?.models?.[provider]||providers[provider].model});
      busy=false;refresh();drawChat(true);previewBook();checkStatus();
    }catch(error){
      if(!retry && draftVersion===turn.draftVersion && selectionRevision===turn.selectionRevision && place()===scope && !loadingPhoto){
        conversation.splice(conversation.indexOf(outgoing),1);
        field.value=turn.draft;setPhoto(turn.photo);setQuote(...turn.quoteArgs);
      }else{
        outgoing.pending=false;outgoing.failed=true;outgoing.turn=turn;renderedMessages.delete(outgoing);
      }
      busy=false;refresh();drawChat();
      if(el('.mt-campus-open').hidden)el('.mt-copy').hidden=false;
      status.textContent=error.message;
    }
  }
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
