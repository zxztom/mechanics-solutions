// Public reader and personal reader share the same physical/printed pagination.
const readerBase = new URL('./', import.meta.url);
const local = readerBase.hostname === '127.0.0.1' && readerBase.pathname.startsWith('/book/');
const onlineBase = new URL('https://zxztom.github.io/mechanics-solutions/textbook/');
const pageCache = new Map();
export const checkPdf = n => Number.isInteger(n) && n >= 1 && n <= 513;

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
