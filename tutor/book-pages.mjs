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
      if(end-start>1)throw new Error('每次可附两页原书，请先选最想弄懂的一至两页。');
      for(let n=start;n<=end;n++){
        const pdf=physical?n:n+9;
        if(!refs.includes(pdf))refs.push(pdf);
      }
      if(refs.length>2)throw new Error('每次可附两页原书，请先选最想弄懂的一至两页。');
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

async function scanAttachment(pages,selectedImage) {
  const decoded=await Promise.all(pages.map(async pdf=>{
    try{return {pdf,img:await picture(pageAssetUrl(pdf,'webp'))};}catch{return {pdf};}
  }));
  const pictures=decoded.filter(row=>row.img).map(row=>({img:row.img,label:pageLabel(row.pdf)}));
  if(!pictures.length)return {image:selectedImage,shown:[]};
  if(selectedImage)pictures.unshift({img:await picture(selectedImage),label:'读者的框选区域'});
  const width=Math.min(1340,Math.max(...pictures.map(p=>p.img.naturalWidth)));
  const canvas=document.createElement('canvas');
  const strips=pictures.map(p=>{
    const scale=Math.min(1,width/p.img.naturalWidth);
    return {w:Math.round(p.img.naturalWidth*scale),h:Math.round(p.img.naturalHeight*scale),...p};
  });
  const w=width,h=strips.reduce((n,p)=>n+p.h+40,0);
  for(const scale of [1,0.8,0.65,0.5]){
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    const ctx=canvas.getContext('2d');ctx.scale(scale,scale);ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
    let y=0;
    for(const strip of strips){
      ctx.fillStyle='#142931';ctx.font='24px sans-serif';ctx.fillText(strip.label,12,y+27);
      y+=40;ctx.drawImage(strip.img,0,y,strip.w,strip.h);y+=strip.h;
    }
    for(const quality of [0.85,0.68,0.50]){
      const image=canvas.toDataURL('image/jpeg',quality);
      if(image.startsWith('data:image/jpeg;')&&image.length<=500000)return {image,shown:decoded.filter(p=>p.img).map(p=>p.pdf)};
    }
  }
  return {image:selectedImage,shown:[]};
}

export async function bookContext({pdfs,question,selectionText,selectionImage,withImage}) {
  if(!pdfs.length)return {quote:selectionText,image:selectionImage,sources:[]};
  const [pages,attachment]=await Promise.all([
    Promise.all(pdfs.map(loadPage)),
    withImage?scanAttachment(pdfs,selectionImage):{image:'',shown:[]}
  ]);
  const sources=pages.map(data=>({pdf:data.pdf,scan:attachment.shown.includes(data.pdf)}));
  const pieces=[];
  if(selectionText)pieces.push('读者选中的内容\n'+excerpt(selectionText,1150,question));
  const space=3500-pieces.join('\n\n').length-20;
  const budget=Math.floor(space/pages.length)-70;
  pages.forEach((data,i)=>{
    const text=[data.verifiedNotes?'已核对的说明\n'+data.verifiedNotes:'',data.lines.map(line=>line.t).filter(Boolean).join('\n')].filter(Boolean).join('\n').trim();
    if(!text && !sources[i].scan)throw new Error(pageLabel(data.pdf)+'没有可发送的 OCR 文字，请用可附原图的提问模式或选其他页。');
    const label=pageLabel(data.pdf)+(sources[i].scan?'（附原页图，公式请以图为准）':'（仅 OCR 文字，未附原页图；遇模糊公式请说明）');
    pieces.push(label+'\n'+(excerpt(text,budget,question)||'本页未识别出文字，请阅读原图。'));
  });
  return {quote:pieces.join('\n\n'),image:attachment.image,sources};
}
