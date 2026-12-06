import {loadPage, pageAssetUrl} from './page-data.mjs';

const front = 9, total = 513;
const $ = id => document.getElementById(id);
const sheet = $('sheet'), transcript = $('transcript'), verified = $('verified');
const previous = [$('previous'), $('previous-end')], next = [$('next'), $('next-end')];
const font = 'Arial, "Microsoft YaHei", sans-serif';
const returnLink = $('return-to-lesson');
const originCard = new URLSearchParams(location.search).get('from');
if (originCard === 'learn' || originCard === 'review') {
  returnLink.href = '../chapter-05/'+originCard+'.html';
  returnLink.textContent = originCard==='learn'?'返回第五章学习讲义':'返回第五章复习版';
} else if (/^(?:[1-9]-(?:intro|\d{1,3})|review-[1-9]-\d{1,2})$/.test(originCard||'')) {
  returnLink.href = '../index.html#'+originCard;
  const match = /^([1-9])-intro$/.exec(originCard);
  returnLink.textContent = match ? '返回第 '+match[1]+' 章知识点' :
    originCard.startsWith('review-')?'返回小节讲义':'返回习题 '+originCard;
}
let current = 0, version = 0, rows = null, scan = null, readingAnchor = null, scanBookmark = null;
const network = navigator.connection;
let mode = matchMedia('(max-width:580px)').matches || network?.saveData || ['slow-2g','2g'].includes(network?.effectiveType) ? 'text' : 'scan';
try {
  const saved = localStorage.getItem('mechanics-book-view');
  if (saved === 'scan' || saved === 'text') mode = saved;
} catch {}

function readPage() {
  const query = new URLSearchParams(location.search);
  const printed = query.has('p');
  const raw = printed ? query.get('p') : query.get('pdf');
  if (raw === null) return {n:front+1, kind:'print'};
  const number = /^\d{1,3}$/.test(raw) ? Number(raw) : NaN;
  return {
    n: number >= 1 && number <= (printed ? total-front : total) ? number + (printed ? front : 0) : 0,
    kind: printed ? 'print' : 'scan'
  };
}

function href(n, type = n > front ? 'print' : 'scan') {
  const url = new URL(location.href);
  url.searchParams.delete('p');
  url.searchParams.delete('pdf');
  url.searchParams.set(type === 'print' ? 'p' : 'pdf', String(type === 'print' ? n-front : n));
  url.hash = '';
  return url.href;
}

function navigation() {
  const link = (nodes, n) => {
    for (const a of nodes) {
      const enabled = !!current && n > 0 && n <= total;
      a.setAttribute('aria-disabled', String(!enabled));
      if (enabled) {a.href = href(n);a.dataset.jump = n;}
      else {a.removeAttribute('href');delete a.dataset.jump;}
    }
  };
  link(previous, current-1); link(next, current+1);
  $('number').value = current ? String($('number-kind').value === 'scan' ? current : Math.max(1,current-front)) : '';
  $('number').placeholder = $('number-kind').value === 'scan' ? '1–513' : '1–504';
}

function grounding(loaded) {
  // Keep the page marker in sync with the material a reader can actually see.
  const old = document.body.dataset.textbookPdfPage;
  delete document.body.dataset.textbookPrintPage;
  if (loaded) {
    document.body.dataset.textbookPdfPage = String(current);
    if (current > front) document.body.dataset.textbookPrintPage = String(current-front);
  } else {
    delete document.body.dataset.textbookPdfPage;
  }
  if (old !== document.body.dataset.textbookPdfPage) {
    document.dispatchEvent(new Event('textbookpagechange'));
  }
}

function updateView() {
  const showScan = mode === 'scan';
  $('view-scan').setAttribute('aria-pressed', String(showScan));
  $('view-text').setAttribute('aria-pressed', String(!showScan));
  if (!current) return;
  if (showScan && scan === null) requestImage();
  const imageReady = scan?.state === 'ready';
  const textReady = rows?.state === 'ready';
  if (showScan && imageReady && textReady && !sheet.querySelector('.ocr-layer')) addScanTextLayer(rows);
  sheet.hidden = !showScan || !imageReady;
  transcript.hidden = showScan || !textReady;
  verified.hidden = !textReady || !verified.querySelector('p').textContent;
  const notices = [];
  if (showScan) {
    if (scan?.state === 'loading') notices.push('正在加载扫描原页…');
    if (scan?.state === 'error') notices.push('原图加载失败。可以切到文字版继续阅读，或联网后重试。');
    if (imageReady && rows?.state === 'error') notices.push('文字层加载失败。仍可框选原图。');
    if (imageReady && rows?.state === 'loading') notices.push('正在加载可选文字层…');
  } else {
    if (rows?.state === 'loading') notices.push('正在加载本页文字…');
    if (rows?.state === 'error') notices.push('文字加载失败。可以切到原页，或重试。');
    if (textReady) notices.push(rows.lines.length ? '文字由扫描识别；核对公式、上下标和插图可切换到「扫描原页」。' : '本页未识别出文字，可切换到「扫描原页」查看。');
  }
  $('notice').textContent = notices.join(' ');
  const ready = showScan ? imageReady : textReady;
  $('reader').setAttribute('aria-busy', String(showScan ? scan?.state === 'loading' : rows?.state === 'loading'));
  $('retry').hidden = !(showScan ? scan?.state === 'error' || rows?.state === 'error' : rows?.state === 'error');
  grounding(ready);
  if (ready && readingAnchor) {
    const {fraction,screenY} = readingAnchor;
    readingAnchor = null;
    let y;
    if (showScan) {
      const box = sheet.getBoundingClientRect();
      y = box.top + box.height * fraction;
    } else {
      const anchors = [...transcript.querySelectorAll('[data-book-top]')].filter(node=>node.getClientRects().length);
      const line = anchors.find(node=>Number(node.dataset.bookBottom)>=fraction) || anchors.at(-1);
      y = line?.getBoundingClientRect().top;
    }
    if (y !== undefined) window.scrollBy(0,y-screenY);
    // A scan may fit entirely on a phone. A direct return to the text still
    // lands on the previous passage even when the image could not be scrolled.
    if (showScan) scanBookmark={fraction,screenY,scrollY:window.scrollY};
  }
}

function requestImage() {
  const seq = version, n = current;
  const img = new Image();
  img.alt = n > front ? '教材印刷第 '+(n-front)+' 页原图' : '教材前置页，扫描第 '+n+' 页原图';
  img.crossOrigin = 'anonymous';
  img.draggable = false;
  scan = {node:img, state:'loading'};
  const finish = state => {
    if (version !== seq) return;
    scan.state = state;
    updateView();
  };
  img.onload = () => finish('ready');
  img.onerror = () => finish('error');
  sheet.prepend(img);
  img.src = pageAssetUrl(n, 'webp');
}

function layoutBand(band,{w,h,pdf}) {
  const parts = band.lines.sort((a,b)=>a.b[0]-b.b[0]);
  const text = parts.map(l=>l.t).join('　');
  const first = parts[0], [left, , , height] = first.b;
  const right = Math.max(...parts.map(l=>l.b[0]+l.b[2]));
  const label = left < .22*w && text.match(/^\s*(?:[1-9]\s*[-一—–－]\s*\d{1,3}(?=\s|[．.、）)]|$)|例\s*\d{1,3}(?=\s|[．.、）)]|[\u3400-\u9fff]|$))/u);
  let kind = 'prose';
  if (pdf>front && band.y<h*.075 && parts.some(l=>/^\s*\d{1,3}\s*$/.test(l.t) && (l.b[0]<w*.13 || l.b[0]>w*.84))) kind='running';
  else if (label) kind='question';
  else if (/^(?:\s*\d+\s*[．.]\s*\d+(?:\s*[．.]\s*\d+)?\s+[\u3400-\u9fff]|\s*(?:习\s*题|思考题|附\s*注)\s*$)/u.test(text)) kind='heading';
  else if (height>.028*h && parts.length===1 && text.length<40) kind='heading';
  else if (/^\s*图\s*\d/u.test(text) && left>w*.12) kind='caption';
  else if (left>.18*w || !/[\u3400-\u9fff]{2}/u.test(text)) kind='separate';
  const mainLeft = label && parts.length>1 && first.t.trim()===label[0].trim() ? parts[1].b[0] : left;
  return {text,kind,label:label?.[0],left:mainLeft,right,y:band.y,height:band.height,
    top:Math.min(...parts.map(l=>l.b[1]))/h, bottom:Math.max(...parts.map(l=>l.b[1]+l.b[3]))/h};
}

function renderText(data) {
  const prose = document.createDocumentFragment();
  const lines = [...(data.verifiedLines || []), ...data.lines].filter(line => typeof line.t === 'string' && line.t.trim() && Array.isArray(line.b) && line.b.length === 4);
  // OCR occasionally returns a page number or a formula fragment late. Group by
  // baseline before sorting horizontally, so dragging across lines follows the page.
  const bands = [];
  for (const line of [...lines].sort((a,b)=>a.b[1]-b.b[1])) {
    const last = bands[bands.length-1];
    if (last && Math.abs(line.b[1]-last.y) <= Math.min(last.height,line.b[3])*.4) last.lines.push(line);
    else bands.push({y:line.b[1],height:line.b[3],lines:[line]});
  }
  let paragraph, last;
  for (const band of bands) {
    const row = layoutBand(band,data);
    // Reflow long prose only. Keep numbered parts, headings, captions and OCR
    // fragments separate, and keep each source band's coordinates on its text.
    const continuation = last && row.kind==='prose' && ['prose','question'].includes(last.kind)
      && last.right>data.w*.65 && row.y-last.y<Math.max(row.height,last.height)*2.4
      && row.left-last.left<data.w*.032 && !/^\s*(?:解\s|[（(]\s*\d+\s*[)）]|[·•])/u.test(row.text);
    if (!continuation) {
      paragraph=document.createElement('p');
      paragraph.className='ocr-'+row.kind;
      if (row.kind==='running' && row.text.trim()===String(data.pdf-front)) paragraph.classList.add('ocr-folio');
      prose.append(paragraph);
    } else if (/[A-Za-z0-9]$/.test(last.text) && /^[A-Za-z0-9]/.test(row.text)) {
      paragraph.append(' ');
    }
    const line=document.createElement('span');
    line.dataset.bookTop=String(row.top);
    line.dataset.bookBottom=String(row.bottom);
    if (row.label) {
      const marker=document.createElement('strong');
      marker.textContent=row.label;
      line.append(marker, row.text.slice(row.label.length));
    } else line.textContent=row.text;
    paragraph.append(line);
    last=row;
  }
  transcript.replaceChildren(prose);
  verified.querySelector('p').textContent = typeof data.verifiedNotes === 'string' ? data.verifiedNotes : '';
  return bands.flatMap(band => band.lines);
}

function addScanTextLayer({lines,width,height}) {
  const layer = document.createElement('div');
  layer.className = 'ocr-layer';
  const measure = document.createElement('canvas').getContext('2d');
  for (const {t,b:[x,y,w,h]} of lines) {
    if (!(h > 0 && w > 0)) continue;
    const span = document.createElement('span');
    span.className = 'ocr-line';
    span.textContent = t;
    measure.font = h+'px '+font;
    span.style.left = 100*x/width+'%';
    span.style.top = 100*y/height+'%';
    span.style.fontSize = 100*h/width+'cqw';
    span.style.transform = 'scaleX('+w/Math.max(1,measure.measureText(t).width)+')';
    layer.append(span,document.createTextNode('\n'));
  }
  sheet.append(layer);
}

async function openPage({n,kind}, move = false) {
  const seq = ++version;
  current = n; rows = {state:'loading'};scan = null;readingAnchor=null;scanBookmark=null;
  document.getSelection()?.removeAllRanges();
  grounding(false);
  sheet.replaceChildren();transcript.replaceChildren();verified.querySelector('p').textContent = '';
  sheet.hidden = transcript.hidden = verified.hidden = true;
  $('jump-error').hidden = true;
  $('number-kind').value = kind;
  navigation();
  document.querySelector('.page-end').hidden = !n;
  if (!n) {
    $('location').textContent = '页码无效';
    $('notice').textContent = '请输入印刷页 1–504，或扫描页 1–513。';
    $('reader').setAttribute('aria-busy','false');
    $('retry').hidden = true;
    return;
  }
  const title = n > front ? '印刷第 '+(n-front)+' 页' : '前置页';
  const secondary=document.createElement('small');
  secondary.textContent='扫描 '+n+' / '+total;
  $('location').replaceChildren(document.createTextNode(title+' '),secondary);
  document.title = (n > front ? title : '前置第 '+n+' 页')+' · 舒幼生《力学（物理类）（第二版）》';
  if (move) $('jump').scrollIntoView({block:'start'});
  updateView();
  try {
    const data = await loadPage(n);
    if (version !== seq) return;
    if (data.pdf !== n || !data.w || !data.h || !Array.isArray(data.lines)) throw new Error('invalid page');
    rows = {state:'ready', lines:renderText(data), width:data.w, height:data.h};
  } catch {
    if (version !== seq) return;
    rows = {state:'error'};
  }
  updateView();
}

function go(n, kind = n > front ? 'print' : 'scan') {
  if (n < 1 || n > total) return;
  const target = href(n,kind);
  if (target !== location.href) history.pushState(null,'',target);
  openPage({n,kind},true);
}
document.querySelector('.book').addEventListener('click',e=>{
  const a=e.target.closest('a[data-jump]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();go(Number(a.dataset.jump));
});
$('number-kind').addEventListener('change',()=>{navigation();$('jump-error').hidden=true;$('number').focus();$('number').select();});
$('jump').addEventListener('submit',e=>{
  e.preventDefault();
  const kind=$('number-kind').value, max=kind==='print'?total-front:total;
  const value=$('number').value.trim().normalize('NFKC');
  if(!/^\d{1,3}$/.test(value) || +value<1 || +value>max) {
    $('jump-error').textContent='请输入 1 到 '+max+' 的整数页码。';
    $('jump-error').hidden=false;$('number').focus();return;
  }
  go(+value+(kind==='print'?front:0),kind);
});
for (const view of ['scan','text']) $('view-'+view).onclick=()=>{
  if (mode === view) return;
  const bar=document.querySelector('.page-bar').getBoundingClientRect();
  const screenY=bar.bottom+10;
  if (mode==='scan' && scanBookmark && (Math.abs(window.scrollY-scanBookmark.scrollY)<16 ||
      sheet.clientHeight<window.innerHeight-bar.bottom)) {
    readingAnchor=scanBookmark;
  } else if (mode==='scan' && !sheet.hidden) {
    const box=sheet.getBoundingClientRect();
    if (box.top<screenY && box.bottom>screenY) readingAnchor={fraction:(screenY-box.top)/box.height,screenY};
  } else if (mode==='text' && !transcript.hidden && transcript.getBoundingClientRect().top<bar.top) {
    const line=[...transcript.querySelectorAll('[data-book-top]')].find(node=>node.getBoundingClientRect().bottom>=screenY);
    if(line) readingAnchor={fraction:Number(line.dataset.bookTop),screenY};
  }
  scanBookmark=null;
  mode=view;
  try {localStorage.setItem('mechanics-book-view',view);} catch {}
  updateView();
};
$('retry').onclick=()=>openPage(readPage());
window.addEventListener('popstate',()=>openPage(readPage()));
document.addEventListener('keydown',e=>{
  if (!current || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
  if (e.target.closest('input,select,textarea,button,[contenteditable=true],#mechanics-tutor') ||
      document.body.classList.contains('mt-mobile-chat') || document.querySelector('.mt-layer:not([hidden])') || !document.getSelection()?.isCollapsed) return;
  e.preventDefault();go(current+(e.key==='ArrowLeft'?-1:1));
});
openPage(readPage());
