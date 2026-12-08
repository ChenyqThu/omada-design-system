/* Omada Flow 3.2.1: seed-preserving load, per-host channels and actual ready handshake. */
(function(global){
 'use strict';var O=global.Omada=global.Omada||{},doc=global.document,hosts=new Map(),templates=new Map();
 var marker='/*__OMADA_FLOW_BOOTSTRAP__*/';
 function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return(h>>>0).toString(16);}
 function safeJSON(v){return JSON.stringify(v).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');}
 function token(){if(global.crypto&&crypto.getRandomValues){var a=new Uint32Array(4);crypto.getRandomValues(a);return Array.from(a).map(function(x){return x.toString(16);}).join('-');}return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
 function idOf(host){if(host.__flowId)return host.__flowId;var id=host.dataset.flowId||host.id||'flow-'+Array.from(doc.querySelectorAll('.flow-host')).indexOf(host);host.__flowId=id;if(O.keys)O.keys.markScope(host);return id;}
 function seedOf(host,opts){if(opts&&opts.seed!==undefined)return opts.seed;var selector=host.dataset.flowSeed;if(selector){var el=doc.querySelector(selector);if(!el)throw Error('未找到业务数据 '+selector);return el.textContent;}return global.__OMADA_FLOW_SEED__||null;}
 function normalize(seed){
  if(seed==null)return null;if(typeof seed==='string'){if(!seed.trim())throw Error('业务数据为空');seed=JSON.parse(seed);}seed=JSON.parse(JSON.stringify(seed));
  if(seed.schemaVersion!==1||!seed.project||!Array.isArray(seed.project.scenes)||!seed.project.scenes.length)throw Error('需要 schemaVersion=1 与非空 project.scenes');
  var scenes=new Set();seed.project.scenes.forEach(function(scene){if(typeof scene.id!=='string'||!/^[-a-zA-Z0-9_]+$/.test(scene.id)||scenes.has(scene.id))throw Error('场景 ID 缺失或重复');scenes.add(scene.id);if(!scene.graph||!Array.isArray(scene.graph.cells))throw Error('场景缺少 graph.cells');var ids=new Set();scene.graph.cells.forEach(function(c){if(!c.id||ids.has(c.id))throw Error('节点/连线 ID 缺失或重复');ids.add(c.id);if(c.shape==='flow-node'){c.shape='omada-card';if(c.data&&c.data.desc&&!c.data.subtitle)c.data.subtitle=c.data.desc;}});scene.graph.cells.forEach(function(c){if(c.shape==='edge'||c.source||c.target){['source','target'].forEach(function(k){var v=c[k],id=typeof v==='string'?v:v&&v.cell;if(id&&!ids.has(id))throw Error('连线引用了不存在的节点 '+id);});}});});
  if(seed.project.activeFlowId&&!scenes.has(seed.project.activeFlowId))throw Error('activeFlowId 不存在');return seed;
 }
 function theme(){var s=getComputedStyle(doc.documentElement),tokens={};['--brand','--brand-hover','--brand-press','--brand-logo','--paper','--paper-alt','--paper-app','--text-1','--text-2','--text-3','--line','--line-strong','--action-bg','--action-hover','--action-press','--action-fg','--link','--ok-ink','--warn-ink','--danger-ink','--info-ink','--chart-1','--chart-2','--chart-3','--chart-4','--chart-5','--chart-6','--chart-7','--chart-8'].forEach(function(k){tokens[k]=s.getPropertyValue(k).trim();});return{theme:doc.documentElement.dataset.theme||'light',accent:doc.documentElement.dataset.accent||'green',tokens:tokens};}
 function state(host,status,message){host.dataset.flowStatus=status;host.classList.toggle('is-ready',status==='ready');host.classList.toggle('is-error',status==='error');host.setAttribute('aria-busy',String(status==='loading'));var el=host.querySelector('.flow-state');if(!el){el=doc.createElement('div');el.className='flow-state';el.setAttribute('role','status');var p=doc.createElement('p');el.append(p);host.append(el);}el.querySelector('p').textContent=message||'正在加载流程图';if(status==='error'){el.setAttribute('role','alert');var retry=el.querySelector('button');if(!retry){retry=doc.createElement('button');retry.type='button';retry.className='btn btn-secondary';retry.textContent='重试';retry.onclick=function(){mount(host,host.__flowOptions||{});};el.append(retry);}}else{el.setAttribute('role','status');var b=el.querySelector('button');if(b)b.remove();}}
 function visible(host){return host.isConnected&&!host.closest('[hidden],[inert]')&&host.getClientRects().length>0;}
 function loadTemplate(src){if(!templates.has(src)){var controller=new AbortController(),timer=setTimeout(function(){controller.abort();},10000);var p=fetch(src,{signal:controller.signal}).then(function(r){if(!r.ok)throw Error('渲染器响应 '+r.status);return r.text();}).finally(function(){clearTimeout(timer);});templates.set(src,p);p.catch(function(){templates.delete(src);});}return templates.get(src);}
 function mount(host,opts){
  if(!host)return null;opts=opts||{};host.__flowOptions=opts;var id=idOf(host),old=hosts.get(id);if(old&&old.host!==host)throw Error('重复 flow ID: '+id);if(old&&old.timer)clearTimeout(old.timer);
  state(host,'loading');host.__flowMounted=true;var seed;
  try{seed=normalize(seedOf(host,opts));}catch(e){state(host,'error','业务数据无效：'+e.message);host.__flowMounted=false;return{host:host,error:e.message,reload:function(s){return mount(host,{seed:s});}};}
  var iframe=host.querySelector('iframe.flow-frame');if(iframe)iframe.remove();iframe=doc.createElement('iframe');iframe.className='flow-frame';iframe.title=opts.title||host.dataset.flowTitle||'Omada flow diagram';host.append(iframe);
  var ctx=Object.assign({id:id,channel:token(),version:'3.2.1',sourceHash:hash(JSON.stringify(seed)),storageKey:'omada-flow:3.2.1:'+hash(location.pathname)+':'+id+':'+hash(JSON.stringify(seed))},theme());
  var item={host:host,iframe:iframe,context:ctx,ready:false};hosts.set(id,item);if(O.flow.keys&&!host.__flowKeysManual)O.flow.keys(host,{scenes:seed?seed.project.scenes:[],__auto:true});
  function fail(e){if(hosts.get(id)!==item)return;clearTimeout(item.timer);host.__flowMounted=false;state(host,'error','流程图未加载：'+e.message+'。本地文件请使用 dist 单文件版本，资源包请通过本地 HTTP 打开。');}
  item.timer=setTimeout(function(){fail(Error('等待渲染器就绪超时'));},12000);
  var sel=host.dataset.flowTemplate||'#flowStudioTemplate',inline=doc.querySelector(sel),src=opts.src||host.dataset.flowSrc||'../adapters/flow/x6-flow-studio.html';
  Promise.resolve(inline?inline.textContent:loadTemplate(src)).then(function(tpl){if(hosts.get(id)!==item)return;tpl=tpl.split('@@ENDSCRIPT@@').join('</script');if(tpl.indexOf(marker)<0)throw Error('需要 3.2.1 渲染器模板');var boot='window.__FLOW_SEED__='+safeJSON(seed)+';window.__FLOW_CONTEXT__='+safeJSON(ctx)+';';iframe.srcdoc=tpl.replace(marker,boot);}).catch(fail);
  return{host:host,iframe:iframe,reload:function(nextSeed){return mount(host,Object.assign({},opts,{seed:nextSeed!==undefined?nextSeed:seed}));},ready:function(){return item.ready;}};
 }
 function mountAll(root){root=root||doc;var made=[];root.querySelectorAll('.flow-host[data-flow-src],.flow-host[data-flow-seed],.flow-host[data-flow-auto]').forEach(function(host){var ov=host.closest('.omd-overlay');if(ov&&!ov.classList.contains('is-open'))return;if(host.closest('[hidden]')||host.__flowMounted)return;made.push(mount(host));});return made;}
 function send(host,msg){var s=hosts.get(idOf(host));if(!s||!s.ready)return false;s.iframe.contentWindow.postMessage(Object.assign({},msg,{source:'omada-host',hostId:s.context.id,channel:s.context.channel}),'*');return true;}
 global.addEventListener('message',function(e){var d=e.data;if(!d||d.source!=='omada-flow'||typeof d.hostId!=='string')return;var s=hosts.get(d.hostId);if(!s||e.source!==s.iframe.contentWindow||d.channel!==s.context.channel)return;
  if(d.type==='ready'){clearTimeout(s.timer);s.ready=true;state(s.host,'ready');if(O.flow.keys&&!s.host.__flowKeysManual)O.flow.keys(s.host,{scenes:d.scenes||[],__auto:true});s.host.dispatchEvent(new CustomEvent('omada:flow-ready',{bubbles:true,detail:{id:d.hostId,storage:d.storage||'unknown'}}));}
  else if(d.type==='error'){clearTimeout(s.timer);s.ready=false;s.host.__flowMounted=false;state(s.host,'error','渲染失败：'+String(d.message||'未知错误'));}
  else if(d.type==='state'){try{var v=typeof d.value==='string'?JSON.parse(d.value):d.value;if(!v||typeof v!=='object')return;s.host.__flowState=d.value;var ev=new CustomEvent('omada:flow-state',{detail:d.value});ev.flowHost=s.host;doc.dispatchEvent(ev);}catch(_){}}
  else if(d.type==='hostkey'&&visible(s.host)&&O.keys&&typeof d.key==='string'){O.keys.activate(s.host);O.keys.handle(d.key,!!d.shift,!!(d.mod||d.alt),{scope:s.host});}
  else if(d.type==='toast'&&visible(s.host)){doc.dispatchEvent(new CustomEvent('omada:flow-toast',{detail:{zh:String(d.zh||''),en:String(d.en||''),hostId:d.hostId}}));}
 });
 function spec(scenes,meta){meta=meta||{};var list=(scenes||[]).map(function(s,i){return{id:s.id||'scene-'+(i+1),title:s.title||'Scene '+(i+1),locale:s.locale||meta.locale||'zh',graph:{cells:s.cells||(s.graph&&s.graph.cells)||[]}};});return JSON.stringify(normalize({schemaVersion:1,project:{title:meta.title||'Omada Flow',contentVersion:meta.contentVersion||1,activeFlowId:meta.activeFlowId||(list[0]&&list[0].id),locale:meta.locale||'zh',scenes:list}}));}
 O.flow={mount:mount,mountAll:mountAll,spec:spec,send:send,validate:normalize,_hosts:hosts};
 doc.addEventListener('omd:open',function(e){mountAll(e.target);});
 var observer=new MutationObserver(function(){hosts.forEach(function(s){if(s.ready)send(s.host,Object.assign({type:'theme'},theme()));});});observer.observe(doc.documentElement,{attributes:true,attributeFilter:['data-theme','data-accent','data-fontscale']});
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',function(){mountAll(doc);});else mountAll(doc);
})(window);

/* ============================================================================
   v3.1 · 画布快捷键与控制条
   ① Omada.flow.send(host, msg)      向渲染器发消息（source: 'omada-host'）
   ② Omada.flow.keys(host, opts)     把一整套画布快捷键注到 Omada.keys 上
   ③ Omada.flow.controls(host, opts) 生成控制条（场景 tab + 缩放 + 快捷键入口）
   渲染器在 iframe 里，用户点过画布后宿主收不到 keydown；渲染器会把按键
   以 {source:'omada-flow',type:'hostkey'} 转发回来，core 的 Omada.keys 统一处理。
   ============================================================================ */
(function (global) {
  'use strict';
  var Omada = global.Omada = global.Omada || {};
  if (!Omada.flow) return;
  var doc = global.document;

  function frameOf(host) {
    if (!host) return null;
    return host.tagName === 'IFRAME' ? host : host.querySelector('iframe.flow-frame');
  }

  var send = Omada.flow.send;

  var DEFAULT_SCENES = [];

  function keys(host, opts) {
    opts = opts || {};
    if (!Omada.keys) return null;
    if(host.__flowKeys&&host.__flowKeys.dispose)host.__flowKeys.dispose();host.__flowKeysManual=!opts.__auto;
    var scenes = opts.scenes || DEFAULT_SCENES;
    var animOn = true, followOn = true, editing = false;
    var alive = function () { try{editing=frameOf(host).contentWindow.__omadaApi.state.mode==='edit';}catch(e){} return host.dataset.flowStatus === 'ready' && !host.closest('[hidden],[inert]') && (!opts.when || opts.when()); };
    var S = { play: { zh: '播放', en: 'Playback' }, view: { zh: '视图', en: 'View' },
              edit: { zh: '编辑', en: 'Editing' }, io: { zh: '导出', en: 'Export' } };
    var list = [
      { section: S.play, label: { zh: '下一步 / 上一步', en: 'Next / previous step' }, keys: ['ArrowRight', 'ArrowLeft'], hint: ['→', '←'], when: alive,
        run: function (k) { send(host, { type: 'key', k: k === 'ArrowRight' ? 'next' : 'prev' }); } },
      { section: S.play, label: { zh: '播放 / 暂停', en: 'Play / pause' }, keys: [' ', 'Spacebar'], hint: ['Space'], when: alive,
        run: function () { send(host, { type: 'key', k: 'play' }); } },
      { section: S.play, label: { zh: '首步 / 末步', en: 'First / last step' }, keys: ['Home', 'End'], hint: ['Home', 'End'], when: alive,
        run: function (k) { send(host, { type: 'edge', k: k === 'Home' ? 'first' : 'last' }); } },
      { section: S.play, label: { zh: '流动动画开关', en: 'Toggle flow animation' }, keys: ['n'], hint: ['N'], when: function () { return alive() && !editing; },
        run: function () { animOn = !animOn; send(host, { type: 'anim', on: animOn }); } },
      { section: S.play, label: { zh: '镜头跟随开关', en: 'Toggle camera follow' }, keys: ['a'], hint: ['A'], when: function () { return alive() && !editing; },
        run: function () { followOn = !followOn; send(host, { type: 'autofocus', on: followOn }); } },
      { section: S.view, label: { zh: '适应画布', en: 'Fit to canvas' }, keys: ['f', '0'], hint: ['F', '0'], when: alive,
        run: function () { send(host, { type: 'fit' }); } },
      { section: S.view, label: { zh: '放大 / 缩小', en: 'Zoom in / out' }, keys: ['=', '+', '-', '_'], hint: ['+', '−'], when: alive,
        run: function (k) { send(host, { type: 'zoom', d: (k === '-' || k === '_') ? -0.14 : 0.14 }); } },
      { section: S.view, label: { zh: '切换编辑 / 演示模式', en: 'Toggle edit / present' }, keys: ['e'], hint: ['E'], when: alive,
        run: function () { editing = !editing; send(host, { type: 'mode', mode: editing ? 'edit' : 'present' }); } },
      { section: S.view, label: { zh: '中文 / English', en: 'Switch language' }, keys: ['l'], hint: ['L'], when: alive,
        run: function () { opts.locale = opts.locale === 'en' ? 'zh' : 'en'; send(host, { type: 'lang', lang: opts.locale }); } },
      { section: S.edit, label: { zh: '改文字（选中对象）', en: 'Edit text of selection' }, keys: ['t', 'Enter'], hint: ['T'], when: function () { return alive() && editing; },
        run: function () { send(host, { type: 'edit', act: 'text' }); } },
      { section: S.edit, label: { zh: '连线拐点 / 重新布线', en: 'Edge handles / reroute' }, keys: ['b', 'r'], hint: ['B', 'R'], when: function () { return alive() && editing; },
        run: function (k) { send(host, { type: 'edit', act: k.toLowerCase() === 'b' ? 'bend' : 'reroute' }); } },
      { section: S.edit, label: { zh: '自动布局', en: 'Auto layout' }, keys: ['a'], hint: ['A'], when: function () { return alive() && editing; },
        run: function () { send(host, { type: 'edit', act: 'layout' }); } },
      { section: S.edit, label: { zh: '节点库', en: 'Node library' }, keys: ['n'], hint: ['N'], when: function () { return alive() && editing; },
        run: function () { send(host, { type: 'edit', act: 'library' }); } },
      { section: S.edit, label: { zh: '删除选中', en: 'Delete selection' }, keys: ['Delete', 'Backspace'], hint: ['Del'], when: function () { return alive() && editing; },
        run: function () { send(host, { type: 'edit', act: 'del' }); } },
      { section: S.io, label: { zh: '导出当前流程 JSON', en: 'Export current flow JSON' }, keys: ['j'], hint: ['J'], when: alive,
        run: function () { send(host, { type: 'json', which: 'one' }); } }
    ];
    scenes.forEach(function (s, i) {
      if (i > 8) return;
      list.push({ section: S.view, label: s.label || s.title || ('Flow ' + (i + 1)), keys: [String(i + 1)], hint: [String(i + 1)], when: alive,
        run: function () { setScene(host, s.id != null ? s.id : i); } });
    });
    list.forEach(function(item){item.scope=host;});
    list.push({section:S.view,scope:host,label:{zh:'退出编辑模式',en:'Exit edit mode'},keys:['Escape'],hint:['Esc'],when:function(){return alive()&&editing;},run:function(){editing=false;send(host,{type:'mode',mode:'present'});}});
    Omada.keys.add(list);
    if(!Omada.keys.activate()) Omada.keys.activate(host);
    host.__flowKeys={send:function(m){return send(host,m);},isEditing:function(){alive();return editing;},dispose:function(){Omada.keys.remove(list);}};return host.__flowKeys;
  }

  function setScene(host, id) {
    send(host, { type: 'scene', id: id });
    var bar = host.__flowBar;
    if (bar) bar.sync(id);
    doc.dispatchEvent(new CustomEvent('omada:flow-scene', { detail: { id: id } }));
  }

  function idOfHost(host){return host.id||host.dataset.flowId||'flow-controls';}
  function controls(host, opts) {
    opts = opts || {};
    var scenes = opts.scenes || [];
    var bar = doc.createElement('div');
    bar.className = 'omd-subbar';
    bar.setAttribute('data-key-scope',idOfHost(host));bar.__omadaScopeTarget=host;
    function elem(tag,cls,text){var e=doc.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
    var tabs=elem('div','omd-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','流程场景');
    scenes.forEach(function(s,i){var button=elem('button','omd-tab');button.type='button';button.setAttribute('role','tab');button.dataset.scene=String(s.id!=null?s.id:i);button.append(elem('kbd','kbd',String(i+1)),elem('span',null,s.title||('Flow '+(i+1))));tabs.append(button);});
    var zoom=elem('div','omd-seg');zoom.setAttribute('role','group');zoom.setAttribute('aria-label','Zoom');
    [['out','−','Zoom out'],['fit','FIT','Fit canvas'],['in','+','Zoom in']].forEach(function(x){var b=elem('button',null,x[1]);b.type='button';b.dataset.zoom=x[0];b.setAttribute('aria-label',x[2]);zoom.append(b);});
    var key=elem('button','omd-tab',opts.keysLabel||'快捷键');key.type='button';key.setAttribute('data-keys','');key.append(elem('kbd','kbd','?'));bar.append(tabs,zoom,key);
    bar.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-scene],[data-zoom]') : null;
      if (!t) return;
      if (t.hasAttribute('data-scene')) { setScene(host, t.getAttribute('data-scene')); return; }
      var z = t.getAttribute('data-zoom');
      if (z === 'fit') send(host, { type: 'fit' });
      else send(host, { type: 'zoom', d: z === 'in' ? 0.14 : -0.14 });
    });
    host.__flowBar = {
      el: bar,
      sync: function (id) {
        var bs = bar.querySelectorAll('.omd-tab[data-scene]');
        for (var i = 0; i < bs.length; i++) {
          var on = String(bs[i].getAttribute('data-scene')) === String(id);
          bs[i].classList.toggle('is-on', on);
          bs[i].setAttribute('aria-selected', on ? 'true' : 'false');
        }
      }
    };
    if (scenes.length) host.__flowBar.sync(scenes[0].id != null ? scenes[0].id : 0);
    if (host.parentNode) host.parentNode.insertBefore(bar, host);
    if (Omada.ui && Omada.ui.bind) Omada.ui.bind(bar);
    return host.__flowBar;
  }

  Omada.flow.send = send;
  Omada.flow.keys = keys;
  Omada.flow.controls = controls;
  Omada.flow.setScene = setScene;
})(typeof window !== 'undefined' ? window : this);
