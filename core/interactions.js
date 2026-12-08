/* Omada Design System 3.2.1 — shared focus/overlay stack and scoped shortcuts. */
(function (global) {
 'use strict';
 var doc=global.document, O=global.Omada=global.Omada||{};
 if(O.__uiVersion==='3.2.1'){if(O.ui)O.ui.bind(doc);return;}
 O.__uiVersion='3.2.1';
 var seq=0, stack=[], inertRecords=new Map(), registry=[], conflicts=[], sheet=null, activeScope=null;
 var focusSelector='a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),iframe,[tabindex]:not([tabindex="-1"])';
 function uid(prefix){return prefix+'-'+(++seq);}
 function text(v){if(v==null)return '';if(typeof v==='string')return v;var lang=typeof O.locale==='function'?O.locale():O.locale;return v[lang==='en'?'en':'zh']||v.zh||v.en||'';}
 function emit(el,name,detail){el.dispatchEvent(new CustomEvent(name,{bubbles:true,detail:detail}));}
 function typing(el){return !!el&&( /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)||el.isContentEditable);}
 function visible(el){return !!el&&el.isConnected&&!el.closest('[hidden],[inert]')&&el.getClientRects().length>0;}
 function focusables(el){return Array.from(el.querySelectorAll(focusSelector)).filter(visible);}
 function top(){return stack.length?stack[stack.length-1].el:null;}
 function restoreInert(){inertRecords.forEach(function(v,k){if(k.isConnected)k.inert=v;});inertRecords.clear();}
 function outside(node,keep){Array.from(node.children).forEach(function(child){if(child===keep)return;if(child.contains(keep)){outside(child,keep);return;}if(/^(SCRIPT|STYLE|LINK)$/.test(child.tagName))return;inertRecords.set(child,child.inert);child.inert=true;});}
 function syncStack(){restoreInert();var t=top();if(t){outside(doc.body,t);t.inert=false;}doc.body.classList.toggle('omd-locked',!!t);stack.forEach(function(s,i){s.el.style.setProperty('--overlay-order',String(i));});}
 function prepareModal(el){
  if(el.__omadaModal)return;el.__omadaModal=true;
  var panel=el.querySelector('.omd-modal,.omd-keys-card')||el;
  panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.tabIndex=-1;
  var h=panel.querySelector('.omd-head h3,.omd-keys-h strong');if(h){if(!h.id)h.id=uid('omd-title');panel.setAttribute('aria-labelledby',h.id);}
  el.setAttribute('aria-hidden','true');el.hidden=true;el.inert=true;
 }
 function openModal(target,opener){
  var el=typeof target==='string'?doc.querySelector(target):target;if(!el)return null;
  if(stack.some(function(s){return s.el===el;}))return el;
  prepareModal(el);var from=opener||doc.activeElement;
  el.hidden=false;el.inert=false;el.setAttribute('aria-hidden','false');el.classList.add('is-open');
  stack.push({el:el,opener:from});syncStack();
  var panel=el.querySelector('.omd-modal,.omd-keys-card')||el;
  var first=panel.querySelector('[autofocus]')||focusables(panel)[0]||panel;
  first.focus({preventScroll:true});emit(el,'omd:open');return el;
 }
 function closeModal(target){
  var el=target?(typeof target==='string'?doc.querySelector(target):target):top();
  var n=stack.findIndex(function(s){return s.el===el;});if(n<0)return false;
  var removed=stack.splice(n), opener=removed[0].opener;
  removed.slice().reverse().forEach(function(s){s.el.classList.remove('is-open','is-on');s.el.hidden=true;s.el.inert=true;s.el.setAttribute('aria-hidden','true');emit(s.el,'omd:close');if(s.el===sheet)emit(doc,'omd:keys-close');});
  syncStack();removed.forEach(function(s){s.el.inert=true;});
  if(visible(opener)&&opener.focus)opener.focus({preventScroll:true});
  else if(top()){var p=top().querySelector('.omd-modal,.omd-keys-card')||top();(focusables(p)[0]||p).focus({preventScroll:true});}
  return true;
 }
 function flip(card,on){card.classList.toggle('is-flipped',!!on);card.setAttribute('aria-pressed',on?'true':'false');var back=card.querySelector('.flip-face.is-back'),front=card.querySelector('.flip-face:not(.is-back)');if(back){back.setAttribute('aria-hidden',on?'false':'true');back.inert=!on;}if(front){front.setAttribute('aria-hidden',on?'true':'false');front.inert=!!on;}}
 function bindFlip(root){root.querySelectorAll('.flipcard').forEach(function(card){if(card.__omadaFlip)return;card.__omadaFlip=true;if(card.tagName==='BUTTON')card.type='button';else{card.tabIndex=0;card.setAttribute('role','button');}flip(card,card.classList.contains('is-flipped'));if(card.dataset.flip==='hover'){card.addEventListener('mouseenter',function(){flip(card,true);});card.addEventListener('mouseleave',function(){flip(card,false);});card.addEventListener('focus',function(){flip(card,true);});card.addEventListener('blur',function(){flip(card,false);});}card.addEventListener('click',function(e){if(e.target.closest('a,[data-modal-open],[data-no-flip]'))return;flip(card,!card.classList.contains('is-flipped'));});card.addEventListener('keydown',function(e){if(card.tagName!=='BUTTON'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();flip(card,!card.classList.contains('is-flipped'));}});});}
 function scopeOf(el){if(!el||!el.closest)return null;var node=el.closest('[data-key-scope]');return node&&node.__omadaScopeTarget||node;}
 function activate(scope){if(scope)activeScope=scope;return activeScope;}
 function markScope(el){if(!el)return;el.setAttribute('data-key-scope',el.id||el.getAttribute('data-key-scope')||uid('scope'));}
 function sameScope(a,b){return (a||null)===(b||null);}
 function keyEq(a,b){return a.length===1&&b.length===1?a.toLowerCase()===b.toLowerCase():a===b;}
 function allowed(item,ctx){
  var sc=item.scope, t=top();if(sc&&sc.nodeType){if(!visible(sc))return false;if(t&&!t.contains(sc))return false;var current=ctx&&ctx.scope||activeScope;if(current!==sc&&!sc.contains(current))return false;}
  else if(t)return false;
  try{return !item.when||item.when();}catch(e){console.warn('Omada shortcut predicate failed',e);return false;}
 }
 function runRegistry(key,ctx){var items=registry.slice().sort(function(a,b){return (b.priority||0)-(a.priority||0);});for(var i=0;i<items.length;i++){var it=items[i];if(![].concat(it.keys||[]).some(function(k){return keyEq(k,key);})||!allowed(it,ctx))continue;if(it.run(key,ctx)!==false)return true;}return false;}
 function make(tag,cls,txt){var el=doc.createElement(tag);if(cls)el.className=cls;if(txt!=null)el.textContent=txt;return el;}
 function fillKeysGrid(grid){var groups=new Map(),context=stack.filter(function(x){return x.el!==sheet;}).slice(-1)[0];context=context&&context.el;var selected=registry.filter(function(item){var sc=item.scope;if(!sc||!sc.nodeType)return !context;return sc.isConnected&&sc.getClientRects().length>0&&!sc.closest('[hidden]')&&(context?context.contains(sc):!sc.closest('.omd-overlay:not(.is-open)'));});grid.replaceChildren();
  selected.forEach(function(item){var name=text(item.section)||'GENERAL';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(item);});
  groups.forEach(function(items,name){grid.append(make('p','omd-keys-sec',name));items.forEach(function(item){var row=make('div','omd-keys-row'),keys=make('div');[].concat(item.hint||item.keys||[]).forEach(function(k){keys.append(make('kbd','kbd',k));});row.append(make('span',null,text(item.label)),keys);grid.append(row);});});
  if(!selected.length)grid.append(make('p',null,'当前区域尚无快捷键；画布就绪后会自动更新。'));
}
 function refreshKeysGrid(){if(sheetOpen()){var grid=sheet.querySelector(".omd-keys-grid");if(grid)fillKeysGrid(grid);}}
 function renderSheet(){
  if(!sheet){sheet=make('div','omd-keys');sheet.hidden=true;doc.body.appendChild(sheet);}
  if(sheet.classList.contains('is-open'))return sheet;
  sheet.replaceChildren();var panel=make('div','omd-keys-card'),head=make('div','omd-keys-h'),titles=make('div'),heading=make('strong',null,text(O.keys.title));heading.id='omada-shortcuts-title';titles.append(heading,make('p',null,text(O.keys.subtitle)));var close=make('button','omd-keys-close','×');close.type='button';close.setAttribute('aria-label','关闭快捷键');close.setAttribute('data-modal-close','');head.append(titles,close);panel.append(head);var grid=make('div','omd-keys-grid');fillKeysGrid(grid);
  panel.append(grid);sheet.append(panel);sheet.__omadaModal=false;prepareModal(sheet);return sheet;
 }
 function sheetOpen(){return !!sheet&&stack.some(function(s){return s.el===sheet;});}
 function showSheet(on){if(on){if(sheetOpen())return;var el=renderSheet();el.classList.add('is-on');openModal(el);emit(doc,'omd:keys-open');}else closeModal(sheet);}
 function handle(key,shift,mod,ctx){
  if(mod)return false;
  if(key==='?'||(key==='/'&&shift)){showSheet(!sheetOpen());return true;}
  if(sheetOpen()){if(key==='Escape'){showSheet(false);return true;}return false;}
  if(key==='Escape'){
   if(runRegistry(key,ctx))return true;
   if(top()){if(top().dataset.modalPersist!=='true')closeModal();return true;}
   var nav=doc.querySelector('.topbar[data-nav-open="true"]');if(nav){closeNav(nav,true);return true;}
   return false;
  }
  return runRegistry(key,ctx);
 }
 O.keys={
  title:{zh:'快捷键',en:'Keyboard shortcuts'},subtitle:{zh:'先聚焦需要操作的画布或步骤器；? 开关面板',en:'Focus a canvas or stepper first. Press ? to toggle.'},
  add:function(items){[].concat(items).forEach(function(it){if(!it||typeof it.run!=='function')return;if(it.scope&&it.scope.nodeType)markScope(it.scope);registry.forEach(function(old){var hit=[].concat(it.keys||[]).filter(function(k){return [].concat(old.keys||[]).some(function(o){return keyEq(k,o);});});if(hit.length&&sameScope(it.scope,old.scope)&&(!it.when||!old.when||it.when===old.when)){var conflict={keys:hit,first:text(old.label),second:text(it.label)};conflicts.push(conflict);console.warn('Omada shortcut conflict',conflict);}});registry.push(it);});refreshKeysGrid();return O.keys;},
  clear:function(section){registry=section?registry.filter(function(i){return text(i.section)!==text(section);}):[];conflicts=[];return O.keys;},
  remove:function(items){var set=new Set([].concat(items));registry=registry.filter(function(x){return !set.has(x);});refreshKeysGrid();return O.keys;},list:function(){return registry.slice();},conflicts:function(){var out=[];registry.forEach(function(a,i){registry.slice(i+1).forEach(function(b){var hit=[].concat(a.keys||[]).filter(function(k){return [].concat(b.keys||[]).some(function(j){return keyEq(k,j);});});if(hit.length&&sameScope(a.scope,b.scope)&&(!a.when||!b.when||a.when===b.when))out.push({keys:hit,first:text(a.label),second:text(b.label)});});});return out;},show:showSheet,isOpen:sheetOpen,handle:handle,activate:activate,markScope:markScope
 };
 function bindStepper(root){root.querySelectorAll('[data-stepper]').forEach(function(host){if(host.__step)return;markScope(host);var steps=Array.from(host.querySelectorAll('[data-step]')),slides=Array.from(host.querySelectorAll('[data-slide]')),dots=Array.from(host.querySelectorAll('[data-dot]')),prev=host.querySelector('[data-step-prev]'),next=host.querySelector('[data-step-next]'),page=host.querySelector('[data-step-page]'),total=slides.length||steps.length,cur=0;
  var bar=host.querySelector('.omd-steps');if(bar)bar.setAttribute('role','tablist');
  function go(n){if(!total)return;cur=Math.max(0,Math.min(total-1,n));steps.forEach(function(x,k){x.setAttribute('role','tab');x.classList.toggle('is-active',k===cur);x.setAttribute('aria-selected',String(k===cur));x.tabIndex=k===cur?0:-1;if(!x.id)x.id=uid('step');if(slides[k]){if(!slides[k].id)slides[k].id=uid('slide');x.setAttribute('aria-controls',slides[k].id);slides[k].setAttribute('aria-labelledby',x.id);}});slides.forEach(function(x,k){x.hidden=k!==cur;x.setAttribute('role','tabpanel');});dots.forEach(function(x,k){x.classList.toggle('is-on',k===cur);x.setAttribute('aria-label','第 '+(k+1)+' 步');x.setAttribute('aria-current',k===cur?'step':'false');});if(page)page.textContent=String(cur+1);if(prev)prev.disabled=cur===0;if(next)next.disabled=cur===total-1;emit(host,'omd:step',{index:cur,total:total});}
  steps.forEach(function(x,k){x.addEventListener('click',function(){activate(host);go(k);});x.addEventListener('keydown',function(e){if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();e.stopPropagation();go(cur+(e.key==='ArrowRight'?1:-1));steps[cur].focus();}});});dots.forEach(function(x,k){x.addEventListener('click',function(){activate(host);go(k);});});if(prev)prev.addEventListener('click',function(){activate(host);go(cur-1);});if(next)next.addEventListener('click',function(){activate(host);go(cur+1);});host.__step={go:go,index:function(){return cur;},total:total};go(Number(host.dataset.startStep)||0);
 });}
 function bindTree(root){root.querySelectorAll('[data-fold]').forEach(function(btn){if(btn.__omadaFold)return;btn.__omadaFold=true;var scope=btn.closest('.omd-tree')||doc;function sync(){var open=btn.classList.contains('is-open');btn.setAttribute('aria-expanded',String(open));scope.querySelectorAll('[data-child]').forEach(function(row){if(row.dataset.child===btn.dataset.fold)row.hidden=!open;});}btn.addEventListener('click',function(){btn.classList.toggle('is-open');sync();});sync();});}
 function bindClamp(root){root.querySelectorAll('[data-clamp-toggle]').forEach(function(host){if(host.__omadaClamp)return;host.__omadaClamp=true;var body=host.querySelector('.omd-clamp');if(!body)return;var more=make('button','omd-more');more.type='button';host.classList.add('omd-clampbox');function sync(){var open=body.classList.contains('is-open');more.textContent=open?(host.dataset.less||'收起'):(host.dataset.more||'展开');more.setAttribute('aria-expanded',String(open));}more.addEventListener('click',function(){body.classList.toggle('is-open');sync();});host.append(more);sync();});}
 function closeNav(header,focus){header.dataset.navOpen='false';var btn=header.querySelector('[data-nav-toggle]');if(btn){btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-label','展开导航');if(focus)btn.focus();}}
 function bindNav(root){root.querySelectorAll('[data-nav-toggle]').forEach(function(btn){if(btn.__omadaNav)return;btn.__omadaNav=true;var h=btn.closest('.topbar'),nav=h&&h.querySelector('nav');if(!nav)return;if(!nav.id)nav.id=uid('nav');btn.setAttribute('aria-controls',nav.id);btn.addEventListener('click',function(){var on=h.dataset.navOpen!=='true';h.dataset.navOpen=String(on);btn.setAttribute('aria-expanded',String(on));btn.setAttribute('aria-label',on?'收起导航':'展开导航');});nav.addEventListener('click',function(e){if(e.target.closest('a'))closeNav(h,false);});});}
 function bind(root){root=root||doc;bindFlip(root);var opens=[];root.querySelectorAll('.omd-overlay').forEach(function(el){if(el.__omadaModal)return;var opened=el.classList.contains('is-open');prepareModal(el);if(opened)opens.push(el);});root.querySelectorAll('[data-keys]').forEach(function(el){if(!el.getAttribute('aria-label')&&!el.textContent.trim())el.setAttribute('aria-label','快捷键');});bindStepper(root);bindTree(root);bindClamp(root);bindNav(root);opens.forEach(function(el){openModal(el);});return O.ui;}
 O.ui={bind:bind,flip:flip,openModal:openModal,closeModal:closeModal,stepper:bindStepper,tree:bindTree,clamp:bindClamp,topModal:top};
 doc.addEventListener('click',function(e){var el=e.target.closest&&e.target.closest('[data-modal-open],[data-modal-close],[data-keys]');if(el){if(el.hasAttribute('data-modal-open')){e.preventDefault();openModal(el.dataset.modalOpen,el);}else if(el.hasAttribute('data-modal-close')){e.preventDefault();closeModal(el.closest('.omd-overlay,.omd-keys'));}else{e.preventDefault();showSheet(true);}return;}if(e.target===top()&&top().dataset.modalPersist!=='true')closeModal();});
 ['pointerdown','focusin'].forEach(function(type){doc.addEventListener(type,function(e){var sc=scopeOf(e.target);if(sc)activate(sc);},true);});
 doc.addEventListener('keydown',function(e){
  if(e.isComposing)return;
  if(e.key==='Tab'&&top()){var t=top(),panel=t.querySelector('.omd-modal,.omd-keys-card')||t,f=focusables(panel);if(!f.length){e.preventDefault();panel.focus();return;}var first=f[0],last=f[f.length-1];if(e.shiftKey&&(doc.activeElement===first||doc.activeElement===panel)){e.preventDefault();last.focus();}else if(!e.shiftKey&&doc.activeElement===last){e.preventDefault();first.focus();}return;}
  if(e.key!=='Escape'&&typing(e.target))return;
  if((e.key===' '||e.key==='Enter')&&e.target.closest('button,a,[role="button"]'))return;
  if(e.target.closest('[role="tab"]')&&(e.key==='ArrowRight'||e.key==='ArrowLeft'))return;
  if(handle(e.key,e.shiftKey,e.metaKey||e.ctrlKey||e.altKey,{scope:scopeOf(e.target)||activeScope})){e.preventDefault();e.stopImmediatePropagation();}
 },true);
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',function(){bind(doc);});else bind(doc);
})(window);
