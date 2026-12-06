import {examples, exercises} from './book-spans.mjs';
// Public reader and personal reader share the same physical/printed pagination.
const readerBase = new URL('../textbook/', import.meta.url);
const local = readerBase.hostname === '127.0.0.1' && readerBase.pathname.startsWith('/book/');
const onlineBase = new URL('https://zxztom.github.io/mechanics-solutions/textbook/');
const pageCache = new Map();
const checkPdf = n => Number.isInteger(n) && n >= 1 && n <= 513;

export function pageAssetUrl(pdf, ext) {
  if (!checkPdf(pdf) || !['json','webp'].includes(ext)) throw new Error('教材页码无效。');
  return new URL('pages/'+String(pdf).padStart(4,'0')+'.'+ext,local && ext==='webp' ? onlineBase : readerBase).href;
}
export function pageLabel(pdf) {
  return pdf>9?'教材第 '+(pdf-9)+' 页':'书前第 '+pdf+' 张';
}
export function pageLink(pdf) {
  return new URL('index.html?'+(pdf>9?'p='+(pdf-9):'pdf='+pdf),readerBase).href;
}

export async function loadPage(pdf) {
  if (pageCache.has(pdf)) return pageCache.get(pdf);
  const task=(async()=>{
    const res=await fetch(pageAssetUrl(pdf,'json'),{signal:AbortSignal.timeout(16000)});
    if(!res.ok) throw new Error('HTTP '+res.status);
    const data=await res.json();
    if(data.pdf!==pdf || !Array.isArray(data.lines) || !data.w || !data.h) throw new Error('页码不匹配');
    return data;
  })();
  pageCache.set(pdf,task);
  if(pageCache.size>12)pageCache.delete(pageCache.keys().next().value);
  try {return await task;}catch{
    pageCache.delete(pdf);
    throw new Error(pageLabel(pdf)+'读取失败，请打开原页检查网络后重试。');
  }
}

// Returns PDF page numbers. Bare numbers and exercise IDs such as 5-24 do not match.
export function parsePageNumbers(input) {
  const text=input.normalize('NFKC')
    .replace(/(\d+)\s*[页頁]\s*([-‐‑–—~～至到])\s*(?:第\s*)?(\d+)\s*[页頁]/g,'$1$2$3页')
    .replace(/(\bp{1,2}\.?\s*\d+)\s*([-‐‑–—~～])\s*p\.?\s*(\d+)/gi,'$1$2$3');
  const list='(-?\\d+(?:\\s*(?:[-‐‑–—~～至到、,，和与及])\\s*\\d+)*)';
  const regex=new RegExp('(?:^|(?<=[^a-zA-Z0-9.]))(?:pp?\\.?|pages?|页码)\\s*'+list+'(?!\\d|\\.\\d)|(?<![.\\d])(?:(PDF)\\s*(?:文件)?\\s*)?(?:第\\s*)?'+list+'\\s*[页頁]','gi');
  const refs=[];
  for(const m of text.matchAll(regex)){
    const physical=Boolean(m[2]);
    const max=physical?513:504;
    const expr=(m[1]??m[3]).replace(/\s+/g,'');
    const entries=expr.split(/[、,，和与及]/);
    for(const entry of entries){
      const range=/^(-?\d+)(?:[-‐‑–—~～至到](\d+))?$/.exec(entry);
      if(!range)throw new Error('页码格式不清楚，请写成“第243页”或“第243–244页”。');
      const start=Number(range[1]),end=Number(range[2]??start);
      if(start<1||start>max||end<1||end>max)throw new Error(physical?'这份 PDF 共有 513 张，请检查所写页码。':'这份教材的印刷页码为 1–504，请检查所写页码。');
      if(start>end)throw new Error('起始页应在结束页之前。');
      if(end-start>=5)throw new Error('每次可指定最多五页原书，请缩小页码范围。');
      for(let n=start;n<=end;n++){
        const pdf=physical?n:n+9;
        if(!refs.includes(pdf))refs.push(pdf);
      }
      if(refs.length>5)throw new Error('每次可指定最多五页原书，请缩小页码范围。');
    }
  }
  return refs;
}

function excerpt(text,budget,question) {
  if(text.length<=budget)return text;
  const marker='〔部分 OCR 节选〕\n';
  const count=Math.max(0,budget-marker.length);
  const hint=/附注|小结|证明|第二问|第三问/.exec(question)?.[0];
  let start=hint ? text.indexOf(hint) : -1;
  if(start<0)start=/末|最后|下半|底部/.test(question)?text.length-count:0;
  else start-=Math.floor(count/4);
  start=Math.min(Math.max(0,start),text.length-count);
  return marker+text.slice(start,start+count);
}

const topics = [];
for (const [kind, chapters] of [['ex', examples], ['hw', exercises]]) {
  for (const [chapter, spans] of Object.entries(chapters)) {
    spans.forEach(([start, end], index) => {
      const number = index + 1;
      topics.push({
        id: kind+'-'+chapter+'-'+number, kind, chapter, number, start, end,
        label: kind==='ex' ? '例 '+number : '习题 '+chapter+'-'+number
      });
    });
  }
}
const topicById = new Map(topics.map(topic => [topic.id, topic]));
const printedStarts = [3,67,112,155,198,266,295,372,388];
const pageStart = pdf => (pdf-9)*1000;
const onPage = (topic, pdf) => topic.start < pageStart(pdf)+1000 && topic.end > pageStart(pdf);
const position = (pdf,y) => pageStart(pdf)+1000*y;
const contains = (topic, pos) => topic.start<=pos && pos<topic.end;
const normalized = value => value.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase();

function orderedLines(page) {
  const lines=page.lines.filter(row => typeof row.t==='string' && row.t.trim()).map(row=>(
    {t:row.t.trim(),y:row.b[1]/page.h,x:row.b[0]/page.w,width:row.b[2]/page.w}
  )).sort((a,b)=>a.y-b.y);
  // The OCR engine often returns all the margin numbers before all the question text.
  const bands=[];
  for(const line of lines) {
    const band=bands.at(-1);
    if(band && line.y-band[0].y<0.006)band.push(line);
    else bands.push([line]);
  }
  return bands.flatMap(band=>band.sort((a,b)=>a.x-b.x));
}

function numberInName(value) {
  if(/^\d+$/.test(value))return Number(value);
  const digits='零一二三四五六七八九';
  if(value.includes('十')) {
    const [tens,ones]=value.split('十');
    return (tens?digits.indexOf(tens):1)*10+(ones?digits.indexOf(ones):0);
  }
  return digits.indexOf(value);
}

function namedTopic(question, candidates, pages, exerciseId) {
  const text=question.normalize('NFKC');
  const withoutRanges=text.replace(/(?:第\s*)?\d+\s*[-‐‑–—]\s*\d+\s*[页頁]/g,'');
  for(const m of withoutRanges.matchAll(/(?<!\d)([1-9])\s*[-‐‑–—]\s*(\d{1,2})(?![\d页頁])/g)) {
    if(/(?:图|式|表|pp?\.?)\s*[（(]?\s*$/i.test(withoutRanges.slice(0,m.index)))continue;
    return topicById.get('hw-'+m[1]+'-'+Number(m[2]));
  }
  const example=/例(?:题)?\s*(?:第\s*)?([\d零一二三四五六七八九十]+)/.exec(text);
  const bare=/(?:第\s*)?([\d一二三四五六七八九十]+)\s*(?:道题|题)(?!号)/.exec(text);
  const match=example||bare;
  if(match) {
    const n=numberInName(match[1]);
    const local=candidates.filter(t=>t.number===n && (!example||t.kind==='ex'));
    if(local.length===1)return local[0];
    if(example && pages.length===1) {
      const ch=printedStarts.filter(p=>p<=pages[0].pdf-9).length;
      if(ch && pages[0].pdf-9<461)return topicById.get('ex-'+ch+'-'+n);
    }
  }
  const fallback=exerciseId && topicById.get('hw-'+exerciseId);
  if(!match && fallback && (!pages.length || pages.some(p=>onPage(fallback,p.pdf))))return fallback;
}

function topicFromText(text, pages, candidates) {
  const needle=normalized(text);
  if(needle.length<2)return;
  const figure=/题([1-9])[-一‐–—](\d{1,2})(?!\d)/.exec(text.normalize('NFKC').replace(/\s/g,''));
  if(figure) {
    const topic=topicById.get('hw-'+figure[1]+'-'+figure[2]);
    if(topic && pages.some(p=>onPage(topic,p.pdf)))return topic;
  }
  const matches=new Set();
  for(const p of pages) {
    for(const row of p.rows) {
      const line=normalized(row.t);
      if(line.length<2 || !(line.includes(needle) || (line.length>=5 && needle.includes(line))))continue;
      const topic=candidates.find(t=>contains(t,position(p.pdf,row.y)));
      if(topic)matches.add(topic);
    }
  }
  if(matches.size===1)return matches.values().next().value;
}

function pictureTopics(page, focus) {
  const middle=(focus.top+focus.bottom)/2;
  const captions=page.rows.filter(row=>row.y>=middle-.015 && row.y<=middle+.28).map(row=>{
    const match=/题([1-9])[-一‐–—](\d{1,2})(?!\d)/.exec(row.t.normalize('NFKC').replace(/\s/g,''));
    return match && {row,topic:topicById.get('hw-'+match[1]+'-'+match[2])};
  }).filter(item=>item?.topic);
  if(!captions.length)return [];
  const nearest=Math.min(...captions.map(c=>c.row.y));
  // Prose between a crop and a caption means the crop is not in that diagram bank.
  if(page.rows.some(r=>r.y>=middle-.008 && r.y<nearest-.012 && (r.t.match(/[\p{Script=Han}]/gu)||[]).length>=9))return [];
  const bank=captions.filter(c=>Math.abs(c.row.y-nearest)<.02);
  if(bank.length>1 && Number.isFinite(focus.left) && Number.isFinite(focus.right)) {
    const x=(focus.left+focus.right)/2;
    const ranked=bank.map(c=>({topic:c.topic,distance:Math.abs(c.row.x+c.row.width/2-x)})).sort((a,b)=>a.distance-b.distance);
    if(ranked[1].distance-ranked[0].distance>.035)return [ranked[0].topic];
  }
  return bank.map(c=>c.topic);
}

function locate({question, focus, selectionText, exerciseId, originExerciseId, contextId}, pages, candidates) {
  // A fresh selection or question takes precedence over the last answer's topic.
  const named=namedTopic(question,candidates,pages,'');
  if(named)return named;
  if(focus && Number.isFinite(focus.top) && Number.isFinite(focus.bottom) &&
      pages.some(p=>p.pdf===focus.pdf) && focus.top>=0 && focus.bottom<=1 && focus.top<=focus.bottom) {
    const page=pages.find(p=>p.pdf===focus.pdf);
    const selected=topicFromText(selectionText,[page],candidates);
    if(selected)return selected;
    const diagrams=pictureTopics(page,focus);
    if(diagrams.length)return diagrams.length===1?diagrams[0]:undefined;
    const textHits=new Set();
    for(const row of page.rows) {
      if(row.y<focus.top || row.y>focus.bottom || (row.t.match(/[\p{Script=Han}]/gu)||[]).length<4)continue;
      if(Number.isFinite(focus.left) && Number.isFinite(focus.right) && (row.x>focus.right || row.x+row.width<focus.left))continue;
      const hit=candidates.find(t=>contains(t,position(page.pdf,row.y)));
      if(hit)textHits.add(hit);
    }
    if(textHits.size===1)return textHits.values().next().value;
    if(textHits.size>1)return;
    const start=position(focus.pdf,focus.top),end=position(focus.pdf,focus.bottom);
    if(end-start>10 && candidates.filter(t=>Math.min(t.end,end)-Math.max(t.start,start)>(end-start)*.25).length>1)return;
    const center=position(focus.pdf,(focus.top+focus.bottom)/2);
    return candidates.find(t=>contains(t,center));
  }
  if(selectionText) {
    const selected=topicFromText(selectionText,pages,candidates);
    if(selected)return selected;
  }
  if(pages.length===1) {
    const p=pages[0];
    const body=p.rows.filter(r=>r.y>=0.065);
    const top=/页[的最]*上[面方半部]|页[的最]*开头|页[的最]*顶部|页首|最上面|页初/.test(question);
    const bottom=/页[的最]*下[面方半部]|页[的最]*末尾|页[的最]*底部|页尾|页末|最下面|倒数/.test(question);
    if(body.length && (top||bottom)) {
      const row=top?body[0]:body.at(-1);
      return candidates.find(t=>contains(t,position(p.pdf,row.y)));
    }
    // A short named cue such as “附注” can distinguish two examples on one page.
    const hint=/附注|注释|小结|推论/.exec(question)?.[0];
    if(hint) {
      const result=topicFromText(hint,pages,candidates);
      if(result)return result;
    }
    const keywords=Array.from(new Set(question.match(/[\p{Script=Han}]{2,}/gu)||[]))
      .flatMap(word=>Array.from({length:Math.max(0,word.length-2)},(_,i)=>word.slice(i,i+3)))
      .filter(fragment=>!/[的这那题页问啥]/.test(fragment));
    const scored=candidates.map(t=>{
      const material=p.rows.filter(row=>contains(t,position(p.pdf,row.y))).map(row=>normalized(row.t)).join('');
      return {t,score:new Set(keywords.filter(k=>material.includes(k))).size};
    }).sort((a,b)=>b.score-a.score);
    if(scored[0]?.score>=2 && scored[0].score>(scored[1]?.score||0))return scored[0].t;
  }
  const previous=topicById.get(contextId);
  if(previous && pages.some(p=>onPage(previous,p.pdf)))return previous;
  const exercise=namedTopic('',candidates,pages,exerciseId||originExerciseId);
  if(exercise)return exercise;
  if(candidates.length===1 && /这[道个题]|此题|本题|这[一]?问|怎么做|怎么解|怎么推|题干|例题|习题/.test(question))return candidates[0];
}

function addRegion(regions,pdf,top,bottom) {
  if(!checkPdf(pdf)||bottom<=top)return;
  const old=regions.get(pdf);
  regions.set(pdf,{pdf,top:Math.min(top,old?.top??1),bottom:Math.max(bottom,old?.bottom??0)});
}
function addTopic(regions,topic,predicate=()=>true) {
  const first=Math.floor(topic.start/1000)+9,last=Math.floor((topic.end-1)/1000)+9;
  for(let pdf=first;pdf<=last;pdf++)if(predicate(pdf)) {
    addRegion(regions,pdf,Math.max(0,(topic.start-pageStart(pdf))/1000),Math.min(1,(topic.end-pageStart(pdf))/1000));
  }
}

function questionPlan(input,pages) {
  const anchors=pages.map(p=>p.pdf);
  const candidates=topics.filter(t=>anchors.some(pdf=>onPage(t,pdf)));
  let topic=locate(input,pages,candidates);
  const explicit=parsePageNumbers(input.question);
  const regions=new Map();
  // Keep all explicitly requested pages even when a named topic only occupies one of them.
  if(topic && explicit.length && !explicit.some(pdf=>onPage(topic,pdf)))topic=null;
  if(topic) {
    addTopic(regions,topic);
    for(const pdf of explicit)if(!regions.has(pdf))addRegion(regions,pdf,0,1);
    return {regions,topic,ambiguity:'',choices:[]};
  }
  for(const pdf of anchors)addRegion(regions,pdf,0,1);
  if(anchors.length===1) {
    const pdf=anchors[0];
    for(const item of candidates)addTopic(regions,item,neighbor=>Math.abs(neighbor-pdf)===1);
    // Unnumbered passages (e.g. the competition problems in §9.5) have no
    // indexed boundary. Supply a bounded continuation when the reader points to it.
    if(!candidates.length && pdf>11 && pdf<=499) {
      const print=pdf-9;
      const top=input.focus?.pdf===pdf && input.focus.top<.19 || /页首|页[的最]*(?:开头|上面)|上一页/.test(input.question);
      const bottom=input.focus?.pdf===pdf && input.focus.bottom>.80 || /页末|页[的最]*(?:末尾|下面)|下[一]?页/.test(input.question);
      if(top && !printedStarts.includes(print))addRegion(regions,pdf-1,.48,1);
      if(bottom && !printedStarts.includes(print+1) && print!==460 && print!==490)addRegion(regions,pdf+1,.065,.53);
    }
  }
  const generic=/(这[道个一]?题|这道|此题|本题|题目怎么|这[一]?问|怎么做|怎么解|讲[一讲下]*这[页题]|哪一题)/.test(input.question);
  const ambiguous=candidates.length>1 && (generic||Boolean(input.focus));
  const choices=ambiguous?[...new Set(candidates.map(t=>t.label))]:[];
  const ambiguity=ambiguous?'所选页有多道题，请选择题号或框选题干。':'';
  return {regions,topic,ambiguity,choices};
}

function pageText(page,region,topic) {
  const text=page.rows.filter(row=>row.y>=region.top && row.y<region.bottom && (region.top===0 && region.bottom===1 || row.y>=.065)).map(row=>row.t).join('\n');
  const verified=page.verifiedNotes;
  const noteExample=/^例\s*(\d+)/.exec(verified||'');
  const useNotes=verified && (!noteExample || !topic || (topic.kind==='ex' && Number(noteExample[1])===topic.number));
  return [useNotes?'已核对的说明\n'+verified:'',text].filter(Boolean).join('\n');
}
function picture(src) {
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.crossOrigin='anonymous';
    const timeout=setTimeout(()=>{img.onload=img.onerror=null;img.removeAttribute('src');reject(new Error('timeout'));},14000);
    img.onload=()=>{clearTimeout(timeout);resolve(img);};
    img.onerror=()=>{clearTimeout(timeout);reject(new Error('image unavailable'));};
    img.src=src;
  });
}

function imageRegion(page, region, topic) {
  if(topic?.kind!=='hw')return region;
  // Several exercise diagrams are printed together *above* their numbered questions.
  const ref=new RegExp('题'+topic.chapter+'[-一‐–—]'+topic.number+'(?![0-9])');
  let {top,bottom}=region;
  for(const row of page.rows) {
    if(!ref.test(row.t.normalize('NFKC').replace(/\s+/g,'')))continue;
    const previous=page.rows.filter(r=>r.y<row.y && (r.t.match(/[\p{Script=Han}]/gu)||[]).length>=10).at(-1);
    top=Math.min(top,previous?previous.y+.018:0.065);
    bottom=Math.max(bottom,row.y+.025);
  }
  return {...region,top:Math.max(0,top),bottom:Math.min(1,bottom)};
}

async function scanAttachment(pages,selectionImage) {
  const decoded=await Promise.all(pages.map(async ({pdf,top,bottom})=>{
    try{
      const img=await picture(pageAssetUrl(pdf,'webp'));
      const y=Math.max(0, Math.floor((top-.005)*img.naturalHeight));
      const h=Math.min(img.naturalHeight-y,Math.ceil((bottom+.005)*img.naturalHeight)-y);
      return {pdf,img,y,h,label:pageLabel(pdf)+(top===0 && bottom===1?'':' · 相关题段')};
    } catch {return {pdf};}
  }));
  const pictures=decoded.filter(row=>row.img);
  if(!pictures.length)return {image:selectionImage||'',shown:[]};
  if(selectionImage) {
    const img=await picture(selectionImage);
    pictures.unshift({img,y:0,h:img.naturalHeight,label:'读者框选的区域'});
  }
  const width=Math.min(1340,Math.max(...pictures.map(p=>p.img.naturalWidth)));
  const strips=pictures.map(p=>{
    const scale=Math.min(1,width/p.img.naturalWidth);
    return {...p,w:Math.round(p.img.naturalWidth*scale),displayHeight:Math.max(1,Math.round(p.h*scale))};
  });
  // Keep long examples legible by putting the cropped page strips into two columns.
  const columns=strips.length>=4?2:1,heights=Array(columns).fill(0);
  for(const strip of strips) {
    const column=heights.indexOf(Math.min(...heights));
    strip.x=column*(width+12);strip.top=heights[column];
    heights[column]+=strip.displayHeight+39;
  }
  const w=width*columns+12*(columns-1),h=Math.max(...heights);
  const canvas=document.createElement('canvas');
  for(const scale of [1,.82,.66,.5,.39]){
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    const ctx=canvas.getContext('2d');ctx.scale(scale,scale);ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
    for(const strip of strips){
      ctx.fillStyle='#142931';ctx.font='24px sans-serif';ctx.fillText(strip.label,strip.x+10,strip.top+28);
      ctx.drawImage(strip.img,0,strip.y,strip.img.naturalWidth,strip.h,strip.x,strip.top+39,strip.w,strip.displayHeight);
    }
    for(const quality of [.85,.68,.50]){
      const image=canvas.toDataURL('image/jpeg',quality);
      if(image.startsWith('data:image/jpeg;')&&image.length<=500000)return {image,shown:decoded.filter(p=>p.img).map(p=>p.pdf)};
    }
  }
  return {image:selectionImage||'',shown:[]};
}

export async function bookContext({pdfs=[],question='',selectionText='',selectionImage='',withImage=false,focus,exerciseId='',originExerciseId='',contextId=''}) {
  const anchors=[...new Set(pdfs)];
  const load=async pdf=>{
    const page=await loadPage(pdf);
    return {...page,rows:orderedLines(page)};
  };
  const initial=await Promise.all(anchors.map(load));
  const {regions,topic,ambiguity,choices}=questionPlan({question,selectionText,focus,exerciseId,originExerciseId,contextId},initial);
  if(!regions.size)return {quote:selectionText,image:selectionImage,sources:[],contextId:'',ambiguity:'',choices:[]};
  const missing=[];
  const parts=(await Promise.all([...regions.values()].sort((a,b)=>a.pdf-b.pdf).map(async region=>{
    try {
      const page=initial.find(p=>p.pdf===region.pdf)||await load(region.pdf);
      return {region,page,text:pageText(page,region,topic)};
    } catch {
      missing.push(region.pdf);
      return null;
    }
  }))).filter(Boolean);
  if(!parts.length)throw new Error('相关原书页读取失败，请打开原页检查网络后重试。');
  const attachment=withImage?await scanAttachment(parts.map(({page,region})=>imageRegion(page,region,topic)),selectionImage):{image:'',shown:[]};
  const anchorSet=anchors.some(pdf=>regions.has(pdf))?new Set(anchors):new Set([parts[0].page.pdf]);
  const sources=parts.map(({page})=>({pdf:page.pdf,scan:attachment.shown.includes(page.pdf),anchor:anchorSet.has(page.pdf)}));
  const pieces=[];
  if(topic)pieces.push('定位到第 '+topic.chapter+' 章'+topic.label+'。以下按原书顺序附上题干及教材中的相关内容。');
  if(ambiguity)pieces.push('所附页有多道题（'+choices.join('、')+'）。请先确认读者指的是哪一题，再讲解。');
  if(missing.length)pieces.push(missing.sort((a,b)=>a-b).map(pageLabel).join('、')+'读取失败，相关材料可能不全。');
  if(selectionText)pieces.push('读者选中的内容\n'+excerpt(selectionText,1150,question));
  parts.forEach((part,i)=>{
    const {pdf,scan}=sources[i];
    if(!part.text && !scan && parts.length===1)throw new Error(pageLabel(pdf)+'没有可发送的 OCR 文字，请使用可附原图的提问模式或选其他页。');
    part.label=pageLabel(pdf)+(scan?'（附扫描图，公式以图为准）':'（仅 OCR 文字，遇模糊公式请说明）');
    if(!part.text)part.text=scan?'本页没有识别出文字，请阅读原图。':'该页 OCR 没有识别出文字。';
  });
  const budget=12000-pieces.join('\n\n').length-parts.reduce((length,p)=>length+p.label.length+3,0)-2;
  const total=parts.reduce((length,p)=>length+p.text.length,0);
  for(const part of parts) {
    const limit=total<=budget?part.text.length:Math.floor(budget*part.text.length/total);
    pieces.push(part.label+'\n'+excerpt(part.text,limit,question));
  }
  return {quote:pieces.join('\n\n'),image:attachment.image,sources,contextId:topic?.id||'',ambiguity,choices};
}
