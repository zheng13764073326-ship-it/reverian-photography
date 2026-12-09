/* Local dictionaries for controls that update after the static HTML loads. */
(() => {
  const dict=window.reverianMessages||Object.create(null);
  const hasHan=/[\u3400-\u9fff]/u;
  const prefix=location.pathname.match(/^\/(zh-hant|en)(?=\/|$)/)?.[0]||'';
  const skip='[translate=no],script,style,code,cite,textarea,[contenteditable=true],.essay-quote,.feature-author,.drift-author,.lyric,.lyrics,.song-lyrics,.feature-byline,.feature-signature,[data-user-text]';
  const attributes=['aria-label','aria-valuetext','aria-description','placeholder','title','alt','content','href'];
  const templates=[];
  const escape=s=>s.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&');
  for(const [key,localized] of Object.entries(dict)){
    if(!/\{\d+\}/.test(key)||!hasHan.test(key))continue;
    const parts=key.split(/\{\d+\}/);
    if(!parts.some(s=>s.length>=2)||parts.length>8)continue;
    templates.push({re:new RegExp('^'+parts.map(escape).join('(.{1,400}?)')+'$','u'),localized});
  }
  function t(raw){
    if(typeof raw!=='string'||!hasHan.test(raw))return raw;
    const s=raw.trim();
    if(!s)return raw;
    let v=dict[s];
    if(!v&&s.includes(' · ')){const parts=s.split(' · ');if(parts.some(k=>dict[k]))v=parts.map(k=>dict[k]||k).join(' · ')}
    if(!v&&s.startsWith('查看 ')&&s.endsWith(' 档 ↓'))v=(prefix==='/en'?'Explore ':'查看 ')+s.slice(3,-4)+(prefix==='/en'?' ↓':' 檔 ↓');
    if(!v){
      for(const {re,localized} of templates){
        const m=s.match(re);if(!m)continue;
        v=localized.replace(/\{(\d+)\}/g,(_,i)=>dict[m[Number(i)+1]]||m[Number(i)+1]||'');break;
      }
    }
    if(!v&&s.includes('\n'))return raw.split('\n').map(t).join('\n');
    if(!v&&s.includes(' — '))return raw.split(' — ').map(t).join(' — ');
    if(!v)return raw;
    return raw.replace(s,()=>v);
  }
  window.reverianText=t;
  function adjust(el){
    for(const name of attributes){
      if(!el.hasAttribute(name))continue;
      const v=el.getAttribute(name);
      if(name==='href'){
        if(el.tagName!=='A'||!/^\/(?:$|#|(?:albums|works|lab|wild|above|film|essays|about|memory-tree)\/)/.test(v))continue;
        el.setAttribute(name,prefix+v);continue;
      }
      if(name==='content'&&!el.matches('meta[name=description],meta[property="og:title"],meta[property="og:description"]'))continue;
      const out=t(v);if(v!==out)el.setAttribute(name,out);
    }
  }
  function visit(node){
    if(node.nodeType===Node.TEXT_NODE){
      if(!node.parentElement||node.parentElement.closest(skip))return;
      const out=t(node.data);if(node.data!==out)node.data=out;return;
    }
    if(node.nodeType!==Node.ELEMENT_NODE||node.matches(skip)||node.parentElement?.closest(skip))return;
    adjust(node);
    for(const child of node.childNodes)visit(child);
  }
  visit(document.body);
  const observer=new MutationObserver(records=>{
    for(const item of records){
      if(item.type==='characterData')visit(item.target);
      else if(item.type==='attributes'){if(!item.target.closest(skip))adjust(item.target)}
      else for(const child of item.addedNodes)visit(child);
    }
  });
  observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
})();
