const endpoint = 'https://mechanics-study-tutor.pdk5f9j4rr.chatgpt.site/feedback';
const storageKey = 'mechanics-feedback-draft-v1';
const $ = id => document.getElementById(id);
const form = $('suggestion-form'), field = $('suggestion-body'), send = $('submit-suggestion');
const list = $('suggestions'), listStatus = $('list-status'), reload = $('reload'), more = $('more');
const entries = new Map();
const dateFormat = new Intl.DateTimeFormat('zh-CN', {year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
let nextBefore = null, sending = false, loading = false, pending = null;

try {
  const draft = JSON.parse(sessionStorage.getItem(storageKey));
  if (typeof draft?.text === 'string') field.value=draft.text;
  if (draft?.attempt && typeof draft.attempt.body==='string' && typeof draft.attempt.requestId==='string') pending=draft.attempt;
} catch {}

function saveDraft() {
  try {
    if(field.value || pending) sessionStorage.setItem(storageKey,JSON.stringify({text:field.value,attempt:pending}));
    else sessionStorage.removeItem(storageKey);
  } catch {}
}
const size = text => [...text].length;
function updateCount() { $('char-count').textContent=size(field.value.trim())+' / 1000'; }
updateCount();
function clearError() {
  $('send-error').hidden=true;
  field.removeAttribute('aria-invalid');
  field.setAttribute('aria-describedby','privacy-note write-hint');
}
function formError(message,invalid=false) {
  const el=$('send-error');
  el.hidden=false;el.textContent=message;
  if(invalid) {
    field.setAttribute('aria-invalid','true');
    field.setAttribute('aria-describedby','send-error privacy-note write-hint');
    field.focus();
  }
}
field.addEventListener('input',()=>{
  if(pending && pending.body!==field.value.trim())pending=null;
  clearError();$('sent').replaceChildren();send.textContent='匿名发布';
  updateCount();saveDraft();
});

function validItem(item) {
  return Number.isSafeInteger(item?.id) && item.id>0 && typeof item.body==='string' && Number.isFinite(Date.parse(item.createdAt));
}
function paint() {
  const sorted=[...entries.values()].sort((a,b)=>b.id-a.id);
  const rows=sorted.map(item=>{
    const li=document.createElement('li'), at=document.createElement('time'), body=document.createElement('p');
    li.id='suggestion-'+item.id;li.tabIndex=-1;
    const meta=document.createElement('div');
    meta.className='suggestion-meta';
    at.dateTime=item.createdAt;at.textContent=dateFormat.format(new Date(item.createdAt));
    body.textContent=item.body;
    meta.append('#'+item.id+' · ',at);li.append(meta,body);return li;
  });
  list.replaceChildren(...rows);
  more.hidden=nextBefore===null;
}

async function fetchJson(url, options={}) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try {
    const response=await fetch(url,{credentials:'omit',cache:'no-store',...options,signal:controller.signal});
    if(!response.ok) {
      const err=new Error('HTTP '+response.status);err.httpStatus=response.status;throw err;
    }
    return await response.json();
  } finally { clearTimeout(timer); }
}
async function loadList(older=false) {
  if(loading || older && nextBefore===null)return;
  loading=true;more.disabled=true;reload.disabled=true;
  list.setAttribute('aria-busy','true');
  listStatus.textContent=older?'正在加载更早的建议…':'正在刷新公开建议…';
  const before=nextBefore;
  const oldNewest=entries.size?Math.max(...entries.keys()):0;
  try {
    const url=new URL(endpoint);
    if(older)url.searchParams.set('before',String(before));
    const data=await fetchJson(url);
    if(!Array.isArray(data.items) || !data.items.every(validItem) ||
      !(data.nextBefore===null || Number.isSafeInteger(data.nextBefore) && data.nextBefore>0 && (!older||data.nextBefore<before)))throw new Error('Invalid page');
    // Refresh the first page (including removals), but keep any just-posted item
    // whose POST completed after this GET started.
    if(!older)for(const id of entries.keys())if(id<=oldNewest)entries.delete(id);
    for(const item of data.items)entries.set(item.id,item);
    nextBefore=data.nextBefore;paint();
    listStatus.textContent=entries.size?(older?'已加载更早的建议。':''):'还没有公开建议，欢迎写下第一条。';
    if(older && data.items.length)document.getElementById('suggestion-'+data.items[0].id)?.focus({preventScroll:true});
  } catch {
    listStatus.textContent=older?'更早的建议暂时没能加载，请重试。':'暂时读不到公开建议。请检查网络，再点「重新加载」。';
    if(older)more.textContent='重试加载更早的建议';
    else reload.textContent='重新加载';
  } finally {
    loading=false;list.removeAttribute('aria-busy');more.disabled=false;reload.disabled=false;
    if(!listStatus.textContent.includes('重试'))more.textContent='加载更早的建议';
    if(!listStatus.textContent.includes('重新加载'))reload.textContent='刷新';
  }
}
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(sending)return;
  const body=field.value.trim(),length=size(body);
  clearError();$('sent').replaceChildren();
  if(length<2 || length>1000) {
    formError(length<2?'请至少写 2 个字。':'建议超过 1000 字，请缩短后发布。',true);
    return;
  }
  // Reuse this identifier if the server saved a message but the response was lost.
  if(!pending || pending.body!==body)pending={body,requestId:crypto.randomUUID()};
  saveDraft();sending=true;send.disabled=true;field.readOnly=true;
  send.textContent='正在发布…';form.setAttribute('aria-busy','true');
  try {
    const result=await fetchJson(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(pending)});
    if(!validItem(result.item))throw new Error('Invalid entry');
    entries.set(result.item.id,result.item);paint();
    const link=document.createElement('a');
    link.href='#suggestion-'+result.item.id;link.textContent='查看这条建议';
    $('sent').append('已匿名发布。',link);
    if(!loading)listStatus.textContent='';
    field.value='';pending=null;saveDraft();updateCount();send.textContent='匿名发布';
  } catch(error) {
    const message=error.httpStatus===429?'发布过于频繁，请稍后重试。':error.httpStatus===400?'这条建议未被接收，请检查字数后重试。':
      '暂时无法确认是否发布成功。内容已经保留，可以重试。';
    formError(message);send.textContent='重新发布';
  } finally {
    sending=false;field.readOnly=false;send.disabled=false;form.removeAttribute('aria-busy');
  }
});
reload.addEventListener('click',()=>loadList());
more.addEventListener('click',()=>loadList(true));
if(location.origin==='https://zxztom.github.io') {
  send.disabled=false;
  loadList();
} else {
  $('discussion').hidden=true;
  document.querySelector('.suggestion-intro nav').hidden=true;
  $('open-online').hidden=false;
}
