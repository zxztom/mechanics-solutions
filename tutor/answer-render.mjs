function putSource(node, text, summary) {
  const details=document.createElement('details');
  details.className='mt-source';
  const title=document.createElement('summary'), source=document.createElement('pre');
  title.textContent=summary;source.textContent=text;details.append(title,source);node.append(details);
}

// Isolate math and literal code before parsing headings or emphasis inside prose.
function segments(text,truncated) {
  let mark='\uE000';
  while(text.includes(mark))mark+='\uE000';
  const items=[];
  const stash=(kind,body,original,block=false)=>{
    const token=mark+items.length+mark;
    items.push({kind,body,original,block});
    return block?'\n'+token+'\n':token;
  };
  const start=/^\x60{3,}([^\n]*)\n|\x60([^\x60\n]+)\x60|\\\[|\\\(|\$\$|\$(?!\s)/gm;
  let out='',at=0,match;
  while((match=start.exec(text))){
    const pos=match.index,op=match[0];
    if(pos>0 && /\\+$/.exec(text.slice(0,pos))?.[0].length%2)continue;
    out+=text.slice(at,pos);
    if(match[1]!==undefined){
      const backticks=/^\x60+/.exec(op)[0];
      const close=new RegExp('^'+backticks+'[\\t ]*\\r?$','gm');close.lastIndex=start.lastIndex;
      const end=close.exec(text),stop=end?close.lastIndex:text.length;
      const body=text.slice(start.lastIndex,end?end.index:stop).replace(/\r?\n$/,'');
      const math=/^(?:math|latex|tex)$/i.test(match[1].trim());
      out+=stash(math?(end?'math':'incomplete'):'code',body,text.slice(pos,stop),true);
      at=start.lastIndex=stop;continue;
    }
    if(match[2]!==undefined){out+=stash('literal',match[2],op);at=start.lastIndex;continue;}
    const close=op==='\\['?'\\]':op==='\\('?'\\)':op;
    const block=op==='\\['||op==='$$';
    let end=text.indexOf(close,start.lastIndex);
    while(end>=0 && /\\+$/.exec(text.slice(start.lastIndex,end))?.[0].length%2)end=text.indexOf(close,end+close.length);
    if(op==='$' && (end<0 || text.slice(start.lastIndex,end).includes('\n')) && !/[\\^_={}]/.test(text.slice(start.lastIndex).split('\n')[0]) && !(truncated && /^\p{L}/u.test(text.slice(start.lastIndex)))){
      out+=op;at=start.lastIndex;continue;
    }
    if(end<0){
      // A blank paragraph can still contain readable prose after an unfinished expression.
      const paragraphEnd=text.indexOf('\n\n',start.lastIndex);
      const stop=paragraphEnd<0?text.length:paragraphEnd;
      out+=stash('incomplete',text.slice(start.lastIndex,stop),text.slice(pos,stop),true);
      at=start.lastIndex=stop;continue;
    }
    const stop=end+close.length;
    out+=stash('math',text.slice(start.lastIndex,end),text.slice(pos,stop),block);
    at=start.lastIndex=stop;
  }
  let rest=text.slice(at);
  if(truncated){
    // Some cut-off replies end halfway through an unwrapped TeX command.
    const raw=/(?:\\[A-Za-z]+)[^\n]*$/.exec(rest);
    if(raw && ((raw[0].match(/\{/g)||[]).length>(raw[0].match(/\}/g)||[]).length || /^\\[A-Za-z]+$/.test(raw[0]))){
      rest=rest.slice(0,raw.index)+stash('incomplete',raw[0],raw[0],true);
    }
  }
  return {text:out+rest,items,mark};
}

export async function renderAnswer(node,answer,loadMath,truncated=false) {
  const parsed=segments(answer,truncated);
  const katex=parsed.items.some(i=>i.kind==='math')?await loadMath():null;
  const token=new RegExp('('+parsed.mark+'\\d+'+parsed.mark+')','g');
  const whole=new RegExp('^'+parsed.mark+'(\\d+)'+parsed.mark+'$');
  let incomplete=false;
  function appendItem(parent,i){
    if(i.kind==='incomplete'){
      incomplete=true;putSource(parent,i.original,'公式未写完 · 查看原始片段');return;
    }
    if(i.kind==='math'){
      const math=document.createElement('span');
      try {
        if(!katex)throw new Error('renderer unavailable');
        let expression=i.body.trim();
        if(i.block && expression.startsWith('\\[') && expression.endsWith('\\]'))expression=expression.slice(2,-2);
        else if(i.block && expression.startsWith('$$') && expression.endsWith('$$'))expression=expression.slice(2,-2);
        katex.render(expression,math,{displayMode:i.block,trust:false,throwOnError:true,maxSize:20,maxExpand:500});
        parent.append(math);
      }catch{putSource(parent,i.original,'公式暂未排版 · 查看原文');}
      return;
    }
    const code=document.createElement('code');code.textContent=i.body;
    if(i.kind==='code'){const pre=document.createElement('pre');pre.append(code);parent.append(pre);}
    else parent.append(code);
  }
  function tokens(parent,value){
    for(const part of value.split(token)){
      const found=whole.exec(part);
      if(found)appendItem(parent,parsed.items[Number(found[1])]);else parent.append(part);
    }
  }
  function inline(parent,value){
    const strong=/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g;
    let at=0,m;
    while((m=strong.exec(value))){
      tokens(parent,value.slice(at,m.index));
      const b=document.createElement('strong');tokens(b,m[2]);parent.append(b);at=strong.lastIndex;
    }
    tokens(parent,value.slice(at));
  }
  const fragment=document.createDocumentFragment();
  let paragraph=null,lists=[];
  for(const line of parsed.text.replace(/\r\n/g,'\n').split('\n')){
    const trimmed=line.trim();
    if(!trimmed){paragraph=null;lists=[];continue;}
    const match=whole.exec(trimmed);
    if(match && parsed.items[Number(match[1])].block){
      paragraph=null;appendItem(lists.at(-1)?.last||fragment,parsed.items[Number(match[1])]);continue;
    }
    const heading=/^ {0,3}(#{1,6})\s+(.+)$/.exec(line);
    if(heading){paragraph=null;lists=[];const h=document.createElement('h'+Math.min(6,heading[1].length+2));inline(h,heading[2]);fragment.append(h);continue;}
    const item=/^(\s*)([-+*]|\d+[.)])\s+(.+)$/.exec(line);
    if(item){
      paragraph=null;
      const depth=item[1].replace(/\t/g,'    ').length,ordered=/^\d/.test(item[2]),type=ordered?'ol':'ul';
      while(lists.length && lists.at(-1).depth>depth)lists.pop();
      if(lists.at(-1)?.depth===depth && lists.at(-1).list.localName!==type)lists.pop();
      if(!lists.length||lists.at(-1).depth<depth){
        const list=document.createElement(type);
        if(ordered)list.start=parseInt(item[2],10);
        (lists.at(-1)?.last||fragment).append(list);lists.push({list,last:null,depth});
      }
      const li=document.createElement('li');inline(li,item[3]);lists.at(-1).list.append(li);lists.at(-1).last=li;continue;
    }
    if(lists.length && /^\s/.test(line)){lists.at(-1).last.append(' ');inline(lists.at(-1).last,trimmed);continue;}
    lists=[];
    if(!paragraph){paragraph=document.createElement('p');fragment.append(paragraph);}else paragraph.append('\n');
    inline(paragraph,line);
  }
  node.replaceChildren(fragment);
  return {incomplete};
}
