'use strict';
const hub$=s=>document.querySelector(s);
const workshopDefault=JSON.parse(hub$('#workshop-project').textContent);
const editorHTML=JSON.parse(hub$('#workshop-editor').textContent);
let activeProject=null,activeDraftId=null,frameReady=false,editorStarted=false,workingVisible=false,toastTimer,dbPromise;
const draftMemory=new Map();
const uid=()=>globalThis.crypto?.randomUUID?.()||('draft-'+Date.now()+'-'+Math.random().toString(36).slice(2));
function notify(message){clearTimeout(toastTimer);hub$('#toast').textContent=message;hub$('#toast').classList.remove('hidden');toastTimer=setTimeout(()=>hub$('#toast').classList.add('hidden'),4200);}
function openDb(){
 if(dbPromise)return dbPromise;
 dbPromise=new Promise((resolve,reject)=>{
  if(!window.indexedDB){reject(new Error('当前浏览器不支持本地草稿存储'));return;}
  const r=indexedDB.open('jewel-bloom-findobject-workshop-v1',1);
  r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('drafts'))r.result.createObjectStore('drafts',{keyPath:'id'});};
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||new Error('无法打开本地草稿库'));
 });return dbPromise;
}
async function storeDraft(entry){
 draftMemory.set(entry.id,entry);
 const db=await openDb();await new Promise((resolve,reject)=>{const tx=db.transaction('drafts','readwrite');tx.objectStore('drafts').put(entry);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('写入中断'));});
}
async function getDrafts(){
 try{const db=await openDb();return await new Promise((resolve,reject)=>{const tx=db.transaction('drafts','readonly'),r=tx.objectStore('drafts').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
 catch{ return [...draftMemory.values()]; }
}
async function removeDraft(id){
 draftMemory.delete(id);const db=await openDb();await new Promise((resolve,reject)=>{const tx=db.transaction('drafts','readwrite');tx.objectStore('drafts').delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
}
async function renderDrafts(){
 const drafts=(await getDrafts()).sort((a,b)=>b.updatedAt-a.updatedAt),list=hub$('#draft-list');list.replaceChildren();
 hub$('#draft-count').textContent=drafts.length?`${drafts.length} 份草稿 · 当前浏览器`:'保存在当前浏览器';
 if(!drafts.length){const empty=document.createElement('div');empty.className='empty';const symbol=document.createElement('span');symbol.className='empty-symbol';symbol.textContent='▧';const msg=document.createElement('div'),title=document.createElement('strong');title.textContent='还没有保存的草稿';msg.append(title,'选择上方模板开始，编辑内容会自动保存在这里。');empty.append(symbol,msg);list.append(empty);return;}
 for(const draft of drafts){
  const card=document.createElement('article');card.className='draft';const title=document.createElement('h3');title.textContent=draft.project.name;title.title=draft.project.name;
  const time=document.createElement('p');time.textContent='找物 + 拼豆还原 · '+new Date(draft.updatedAt).toLocaleString('zh-CN',{hour12:false});
  const row=document.createElement('div');row.style='display:flex;gap:7px;flex-wrap:wrap';
  const resume=document.createElement('button');resume.className='button';resume.textContent='继续编辑 →';resume.onclick=()=>openProject(draft.project,draft.id);
  const duplicate=document.createElement('button');duplicate.className='button';duplicate.textContent='复制';duplicate.onclick=async()=>{const copy=structuredClone(draft);copy.id=uid();copy.updatedAt=Date.now();copy.project.name+=' · 副本';try{await storeDraft(copy);await renderDrafts();notify('已复制草稿');}catch{notify('复制草稿失败，请检查浏览器存储空间。');}};
  const remove=document.createElement('button');remove.className='button';remove.textContent='删除';remove.onclick=async()=>{if(!confirm(`删除草稿「${draft.project.name}」？此操作只影响当前浏览器。`))return;try{await removeDraft(draft.id);if(activeDraftId===draft.id){activeDraftId=null;activeProject=null;hub$('#continue-btn').classList.add('hidden');}await renderDrafts();notify('已删除草稿');}catch{notify('删除失败，请重试。');}};
  row.append(resume,duplicate,remove);card.append(title,time,row);list.append(card);
 }
}
function postToEditor(message){hub$('#workbench').contentWindow?.postMessage(message,'*');}
function showWorkbench(){
 workingVisible=true;hub$('#home').classList.add('hidden');hub$('#workbench').classList.remove('hidden');hub$('#back-home').classList.remove('hidden');hub$('#template-tab').classList.add('active');hub$('#continue-btn').classList.add('hidden');hub$('#hub-status').textContent='资源编辑工作台';
}
async function snapshotCurrent(){
 if(!frameReady||!activeDraftId)return;
 try{
  const snapshot=hub$('#workbench').contentWindow.JBWorkshopSnapshot?.();
  if(snapshot?.draftId!==activeDraftId)return;
  activeProject=snapshot.project;
  await storeDraft({id:activeDraftId,project:activeProject,updatedAt:Date.now()});
 }catch{notify('当前草稿保存失败，请下载工程 JSON 备份。');}
}
async function openProject(project,id){
 hub$('#loading').classList.remove('hidden');
 await snapshotCurrent();
 const errors=TemplateTools.validate(project,true);if(errors.length){hub$('#loading').classList.add('hidden');notify('工程无法打开：'+errors.join('；'));return;}
 activeProject=structuredClone(project);activeDraftId=id||uid();showWorkbench();hub$('#loading').classList.remove('hidden');
 if(!editorStarted){editorStarted=true;hub$('#loading').classList.remove('hidden');hub$('#workbench').srcdoc=editorHTML;}
 else if(frameReady){postToEditor({type:'JB_WORKSHOP_LOAD',project:activeProject,draftId:activeDraftId});postToEditor({type:'JB_WORKSHOP_RESUME'});}
 try{await storeDraft({id:activeDraftId,project:activeProject,updatedAt:Date.now()});renderDrafts();}catch{notify('本地草稿不可用，请在工作台中下载工程 JSON 备份。');}
}
function showHome(){
 snapshotCurrent().then(renderDrafts);
 workingVisible=false;hub$('#home').classList.remove('hidden');hub$('#workbench').classList.add('hidden');hub$('#back-home').classList.add('hidden');hub$('#template-tab').classList.remove('active');hub$('#continue-btn').classList.toggle('hidden',!activeProject);hub$('#hub-status').innerHTML='<span class="live-dot"></span>本地资源工作台';postToEditor({type:'JB_WORKSHOP_PAUSE'});renderDrafts();window.scrollTo(0,0);
}
function newProject(){
 const p=structuredClone(workshopDefault);p.name='找物拼豆 · '+new Date().toLocaleDateString('zh-CN').replaceAll('/','-');openProject(p);
}
hub$('#home-btn').onclick=showHome;hub$('#back-home').onclick=showHome;hub$('#create-project').onclick=newProject;
hub$('#template-tab').onclick=()=>{if(activeProject){showWorkbench();postToEditor({type:'JB_WORKSHOP_RESUME'});}else newProject();};
hub$('#continue-btn').onclick=()=>{showWorkbench();postToEditor({type:'JB_WORKSHOP_RESUME'});};
hub$('#import-from-home').onclick=()=>hub$('#import-project').click();
hub$('#import-project').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const p=JSON.parse(await f.text());const errors=TemplateTools.validate(p,true);if(errors.length)throw new Error(errors.join('；'));await openProject(p);notify('工程已导入为新草稿');}catch(err){notify('导入失败：'+err.message);}e.target.value='';};
window.addEventListener('message',async e=>{
 if(e.source!==hub$('#workbench').contentWindow)return;
 const d=e.data;if(!d||typeof d!=='object')return;
 if(d.type==='JB_WORKSHOP_READY'){frameReady=true;if(activeProject)postToEditor({type:'JB_WORKSHOP_LOAD',project:activeProject,draftId:activeDraftId});if(!workingVisible)postToEditor({type:'JB_WORKSHOP_PAUSE'});}
 if(d.type==='JB_WORKSHOP_LOADED'&&d.draftId===activeDraftId)hub$('#loading').classList.add('hidden');
 if(d.type==='JB_WORKSHOP_HOME'){showHome();}
 if(d.type==='JB_WORKSHOP_STATE'){
  if(d.draftId!==activeDraftId)return;
  const project=d.project;if(TemplateTools.validate(project,true).length){postToEditor({type:'JB_WORKSHOP_SAVE_ERROR',message:'工程内容暂不完整。'});return;}
  activeProject=project;const id=activeDraftId||uid();activeDraftId=id;const time=Date.now();
  try{await storeDraft({id,project,updatedAt:time});postToEditor({type:'JB_WORKSHOP_SAVED',time,draftId:id});hub$('#hub-status').textContent='草稿已自动保存';if(!workingVisible)renderDrafts();}
  catch(err){postToEditor({type:'JB_WORKSHOP_SAVE_ERROR',message:'浏览器存储空间不足或不可用。'});hub$('#hub-status').textContent='草稿保存失败';}
 }
});
for(const img of document.querySelectorAll('[data-hero]'))img.src=workshopDefault.assets[img.dataset.hero];
hub$('#template-visual').style.setProperty('--scene',`url("${workshopDefault.assets.asset_00}")`);
renderDrafts();

// The parent hub hides frames without changing document.visibilityState.
window.addEventListener('message',e=>{
 if(window.parent===window||e.source!==window.parent||e.origin!==location.origin)return;
 if(e.data?.type!=='JB_HUB_VISIBILITY')return;
 if(e.data.visible&&workingVisible)postToEditor({type:'JB_WORKSHOP_RESUME'});
 else{snapshotCurrent();postToEditor({type:'JB_WORKSHOP_PAUSE'});}
});

if(new URLSearchParams(location.search).get('view')==='studio'){
 if(window.parent!==window)document.body.classList.add('integrated');
 getDrafts().then(drafts=>{const latest=drafts.sort((a,b)=>b.updatedAt-a.updatedAt)[0];if(latest)openProject(latest.project,latest.id);else newProject();});
}
