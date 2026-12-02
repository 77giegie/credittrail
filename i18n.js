(() => {
  'use strict';
  const key='campusdesk.language.v1', dictionary=new Map(), patterns=[], bindings=new WeakMap();
  const normalize=value=>/^en(?:-|$)/i.test(value||'')?'en':/^zh(?:-|$)/i.test(value||'')?'zh-CN':null;
  let saved;
  try { saved=localStorage.getItem(key); } catch {}
  let lang=normalize(document.documentElement.dataset.initialLocale)||normalize(saved)||
    (/^zh/i.test(navigator.languages?.[0]||navigator.language||'zh')?'zh-CN':'en');
  document.documentElement.lang=lang;
  const t=(zh,en)=>lang==='en'?en:zh;
  function register(entries={},rules=[]){
    for(const [source,value] of Object.entries(entries))dictionary.set(source,value);
    patterns.push(...rules);
  }
  function translate(input){
    const value=String(input??'');
    if(lang!=='en')return value;
    if(dictionary.has(value))return dictionary.get(value);
    for(const [re,replacement] of patterns){re.lastIndex=0;if(re.test(value)){re.lastIndex=0;return value.replace(re,replacement);}}
    return value;
  }
  function render(node,source,attribute){
    const value=typeof source==='function'?source():translate(source);
    if(attribute){if(node.getAttribute(attribute)!==value)node.setAttribute(attribute,value);}
    else if(node.textContent!==value)node.textContent=value;
  }
  // Only explicitly bound interface strings are updated. Saved content and form values keep their original language.
  function bind(node,source,attribute=''){
    if(!node)return;
    const fields=bindings.get(node)||new Map();
    fields.set(attribute,source);
    bindings.set(node,fields);render(node,source,attribute);
  }
  function setLanguage(value,persist=true){
    const next=normalize(value);
    if(!next)return;
    if(persist)try{localStorage.setItem(key,next);}catch{}
    if(next===lang)return;
    lang=next;document.documentElement.lang=lang;
    const walker=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
    for(let el=walker.currentNode;el;el=walker.nextNode()){
      const fields=bindings.get(el);
      if(fields)for(const [attribute,source] of fields)render(el,source,attribute);
    }
    window.dispatchEvent(new CustomEvent('campus:language-change',{detail:{lang}}));
  }
  // Used only for freshly constructed, app-authored template fragments, before student data is inserted.
  function bindTemplate(root){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
    for(let n=walker.currentNode;n;n=walker.nextNode()){
      if(n.nodeType===Node.TEXT_NODE){
        const source=n.nodeValue.trim();
        if(source && dictionary.has(source)){
          const leading=n.nodeValue.match(/^\s*/)[0],trailing=n.nodeValue.match(/\s*$/)[0];
          bind(n,()=>leading+translate(source)+trailing);
        }
      }else for(const attr of ['aria-label','title','placeholder','alt']){
        const source=n.getAttribute(attr);
        if(source && dictionary.has(source))bind(n,source,attr);
      }
    }
  }
  window.CampusI18n={get lang(){return lang;},t,translate,register,bind,bindTemplate,setLanguage};
  window.addEventListener('storage',e=>{if(e.key===key && e.newValue)setLanguage(e.newValue,false);});
})();
