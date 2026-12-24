'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const clone=v=>JSON.parse(JSON.stringify(v));
const initial=JSON.parse($('#initial-project').textContent), engine=JSON.parse($('#engine-template').textContent);
let project=clone(initial), currentTab='scene', selectedId='gingerbread', landscape=false, view='layout', paintColor=19, erasing=false, drawing=false, dirty=false, previewTimer, previewVersion=0;
const undoStacks={gingerbread:[],stocking:[],gift:[]};
const names={asset_00:'竖屏背景',asset_01:'横屏背景',asset_02:'引导手指（场景 / 拼豆 / 结束页共用）',asset_03:'顶部标题横幅',asset_04:'物品 1 · 收集栏剪影',asset_05:'物品 1 · 收集成品图标',asset_06:'物品 2 · 收集栏剪影',asset_07:'物品 2 · 收集成品图标',asset_08:'物品 3 · 收集栏剪影',asset_09:'物品 3 · 收集成品图标',asset_10:'应用图标',asset_11:'CTA 按钮底图',asset_12:'双指缩放引导图',asset_13:'结束页 Logo',asset_14:'结束页 · 已完成场景',asset_15:'结束页 · 场景 2',asset_16:'结束页 · 场景 3',asset_17:'结束页 · 场景 4',asset_18:'结束页 · 场景 5',asset_19:'结束页 · 场景 6',asset_20:'背景音乐（循环）',asset_21:'点击 / 选豆',asset_22:'珠子落位',asset_23:'找到物品',asset_24:'点击错误',asset_25:'单色完成',asset_26:'物品关卡完成',asset_27:'物品落入收集栏',asset_28:'物品 1 · 场景灰色图',asset_29:'物品 1 · 场景彩色图',asset_30:'物品 2 · 场景灰色图',asset_31:'物品 2 · 场景彩色图',asset_32:'物品 2 · 拼豆成品图',asset_33:'物品 3 · 场景灰色图',asset_34:'物品 3 · 场景彩色图'};
const objectAssets={gingerbread:['asset_28','asset_29','asset_05','asset_04'],stocking:['asset_30','asset_31','asset_32','asset_07','asset_06'],gift:['asset_33','asset_34','asset_09','asset_08']};
const textLabels={'.bottom-title':'找物提示','.cta-brand-name':'应用名称','.puzzle-header-text':'拼豆提示','#beautiful-badge':'关卡完成鼓励语','.pinch-label':'双指缩放提示','#celebration-banner h2':'庆祝标题（原版不显示）','#celebration-banner p':'庆祝副标题（原版不显示）','#bottom-cta-btn span':'底部 CTA 文案','#cta-btn span':'结束页 CTA 文案','#replay-btn':'重玩按钮'};
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function say(text,error=false){$('#status-message').textContent=text;$('#status').classList.toggle('error',error);}
function touch(text='已修改 · 关闭前请保存工程'){
 dirty=true;say(text); updateSize();queueDraft();
 if(view==='play'){clearTimeout(previewTimer);previewTimer=setTimeout(runPreview,600);}
}
function updateSize(){
 try{const html=TemplateTools.compile(engine,project);$('#size-label').textContent='当前 HTML ≈ '+(new Blob([html]).size/1024/1024).toFixed(2)+' MB';}
 catch{$('#size-label').textContent='尚有配置需要修正';}
}
function download(text,name,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
function fileName(){return (project.name||'找物拼豆').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_');}
function readFile(file,asText=false){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error('文件读取失败'));asText?r.readAsText(file):r.readAsDataURL(file);});}
function loadImage(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('无法解码图片，请换用 PNG / JPG / WebP'));img.src=src;});}
function saveUndo(){const s=undoStacks[selectedId];s.push(clone(project.levels[selectedId]));if(s.length>20)s.shift();}
function stopAudio(){ $$('audio').forEach(el=>el.pause());const w=$('#play-frame').contentWindow;try{w.ChristmasAudio?.setSystemMuted(true);}catch{} }
function objectSelect(){return `<div class="field"><span>当前物品 / 关联关卡</span><select id="object-select">${TemplateTools.ids.map((id,i)=>`<option value="${id}" ${id===selectedId?'selected':''}>${i+1} · ${esc(project.objects[id].label)}</option>`).join('')}</select></div>`;}
function bindObjectSelect(){const el=$('#object-select');if(el)el.onchange=()=>{selectedId=el.value;renderControls();renderLayout();drawLevel();if(currentTab==='levels')switchView('grid');};}
function assetCard(key){const value=project.assets[key];return `<div class="asset-card"><img class="asset-thumb" data-thumb="${key}" src="${value}" alt="${esc(names[key])}"><div><div class="asset-name">${esc(names[key])}</div><div class="asset-meta">${key} · <span data-dims="${key}">读取尺寸…</span></div><label class="file-btn">替换图片<input type="file" data-asset="${key}" accept="image/png,image/jpeg,image/webp,image/gif"></label> <button data-restore="${key}">恢复原图</button></div></div>`;}
function bindAssets(){
 $$('[data-asset]').forEach(el=>el.onchange=async()=>{
  const file=el.files[0];if(!file)return;const targetKey=el.dataset.asset;
  try{const src=await readFile(file);await loadImage(src);const key=targetKey;
   if(!/^data:image\/(png|jpeg|webp|gif);base64,/.test(src))throw new Error('图片格式不支持，请使用 PNG / JPG / WebP / GIF。');
   project.assets[key]=src;
   if(['asset_00','asset_01'].includes(key))project.settings.ambient=false;
   touch('已替换 '+names[key]+(['asset_00','asset_01'].includes(key)?'，并关闭原圣诞环境动画':''));renderControls();renderLayout();
  }catch(e){say(e.message,true);}
 });
 $$('[data-restore]').forEach(el=>el.onclick=()=>{project.assets[el.dataset.restore]=initial.assets[el.dataset.restore];touch('已恢复 '+names[el.dataset.restore]);renderControls();renderLayout();});
 $$('[data-thumb]').forEach(el=>{const report=()=>{const target=$(`[data-dims="${el.dataset.thumb}"]`);if(target)target.textContent=`${el.naturalWidth} × ${el.naturalHeight} px`;};el.onload=report;if(el.complete)report();});
}
function positionFields(){const box=landscape?project.objects[selectedId].land:project.objects[selectedId];return `<div class="fields">${[['x','横向位置 X'],['y','纵向位置 Y'],['w','宽度'],['h','高度']].map(([k,label])=>`<label class="field"><span>${label}</span><input data-box="${k}" type="number" min="0" step="1" value="${Math.round(box[k])}"></label>`).join('')}</div>`;}
function renderControls(){
 const el=$('#controls'); $$('audio').forEach(a=>a.pause());
 if(currentTab==='scene'){
  el.innerHTML=`<h2>背景与布局</h2><p class="muted">背景分别适配横竖屏。点击物品或选下拉框，再拖动黄色边框。</p>${assetCard('asset_00')}${assetCard('asset_01')}<div class="card soft">${objectSelect()}<h3>${landscape?'横屏':'竖屏'}坐标</h3>${positionFields()}<button id="keep-ratio" style="margin-top:12px">按彩色图比例调整高度</button></div><label class="toggle"><input id="ambient-toggle" type="checkbox" ${project.settings.ambient?'checked':''}><span>显示原圣诞场景环境动画<br><span class="muted">雪花、炉火、树灯固定在原场景的位置。替换背景时自动关闭。</span></span></label>`;
  $('#ambient-toggle').onchange=e=>{project.settings.ambient=e.target.checked;touch();};
  $$('[data-box]').forEach(input=>input.onchange=()=>{const box=landscape?project.objects[selectedId].land:project.objects[selectedId];const next={...box,[input.dataset.box]:Number(input.value)};const W=landscape?1600:1080,H=landscape?900:1918;if(!Number.isFinite(next[input.dataset.box])||next.w<1||next.h<1||next.x<0||next.y<0||next.x+next.w>W||next.y+next.h>H){say('物品位置或尺寸超出场景，请缩小或移回画面内。',true);renderControls();return;}Object.assign(box,next);touch();renderLayout();});
  $('#keep-ratio').onclick=async()=>{try{const o=project.objects[selectedId],img=await loadImage(project.assets[o.colorAsset]),box=landscape?o.land:o,H=landscape?900:1918;box.h=Math.max(1,Math.min(H-box.y,Math.round(box.w*img.height/img.width)));touch();renderControls();renderLayout();}catch(e){say(e.message,true);}};
 }else if(currentTab==='objects'){
  el.innerHTML=`<h2>物品素材</h2><p class="muted">三个槽位各自关联一个拼豆关卡。推荐同组图片采用一致裁切的透明 PNG。</p>${objectSelect()}<label class="field"><span>物品名称（用于编辑与辅助说明）</span><input id="object-label" value="${esc(project.objects[selectedId].label)}"></label>${objectAssets[selectedId].map(assetCard).join('')}<div class="note">物品 1、3 的拼豆成品图与收集图标共用同一张素材；物品 2 分开设置。顶部手指等共用素材位于「UI 与文案」。</div>`;
  $('#object-label').onchange=e=>{project.objects[selectedId].label=e.target.value;touch();renderLayout();};
 }else if(currentTab==='levels'){
  const l=project.levels[selectedId];
  el.innerHTML=`<h2>拼豆关卡</h2><p class="muted">在左侧网格涂色或擦除。编辑豆格后，将自动按调色板绘制珠子。</p>${objectSelect()}<label class="field"><span>关卡名称</span><input id="level-name" value="${esc(l.name)}"></label><div class="fields"><label class="field"><span>列数（1–64）</span><input id="grid-w" type="number" min="1" max="64" value="${l.w}"></label><label class="field"><span>行数（1–64）</span><input id="grid-h" type="number" min="1" max="64" value="${l.h}"></label></div><div class="row" style="margin-top:10px"><button id="resize-grid">调整网格</button><button id="clear-grid">清空豆格</button></div><div class="divider"></div><h3>从图片 / 数据替换</h3><label class="file-btn">透明 PNG → 豆格<input id="import-level-image" type="file" accept="image/png,image/webp"></label><p class="muted">按上方行列采样，透明格忽略，颜色匹配到当前调色板；建议先设置接近原图的宽高比例。</p><div class="row"><label class="file-btn">导入关卡 JSON<input id="import-level-json" type="file" accept=".json"></label><button id="export-level">导出关卡 JSON</button><button id="restore-level">恢复原关卡</button></div><div class="divider"></div><h3>调色板（全关卡共用）</h3>${Object.entries(project.palette).map(([key,pal])=>`<div class="row" style="margin:7px 0"><input type="color" data-palette="${key}" value="${pal.hex}"><span style="width:30px" class="small">${key}</span><input data-colorname="${key}" value="${esc(pal.name)}" aria-label="颜色名称" style="width:150px"></div>`).join('')}<button id="add-color">添加颜色</button><div class="note">只换成品图不会改变豆格。导入图片后请检查轮廓与颜色。关卡 JSON 格式：{ name, w, h, cells: [[x, y, colorId], …] }。</div>`;
  $('#level-name').onchange=e=>{l.name=e.target.value;touch();};
  $('#resize-grid').onclick=()=>{const w=Number($('#grid-w').value),h=Number($('#grid-h').value);if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>64||h>64){say('行列需为 1–64 的整数。',true);return;}const removed=l.cells.filter(c=>c[0]>=w||c[1]>=h).length;if(removed&&!confirm(`缩小网格会裁掉 ${removed} 个豆格，是否继续？`))return;saveUndo();l.w=w;l.h=h;l.cells=l.cells.filter(c=>c[0]<w&&c[1]<h);l.renderMode='beads';touch();drawLevel();};
  $('#clear-grid').onclick=()=>{if(!confirm('清空当前关卡的所有豆格？可以撤销。'))return;saveUndo();l.cells=[];l.renderMode='beads';touch();drawLevel();};
  $('#restore-level').onclick=()=>{if(!confirm('恢复当前关卡为原始豆格？可以撤销。'))return;saveUndo();project.levels[selectedId]=clone(initial.levels[selectedId]);touch();renderControls();drawLevel();};
  $('#export-level').onclick=()=>download(JSON.stringify(l,null,2),selectedId+'.json','application/json');
  $('#import-level-json').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;const next=JSON.parse(await readFile(f,true));next.renderMode='beads';const p=clone(project);p.levels[selectedId]=next;const errors=TemplateTools.validate(p);if(errors.length)throw new Error(errors.join('\n'));saveUndo();project.levels[selectedId]=next;touch('已导入关卡 JSON');renderControls();drawLevel();}catch(err){say('导入失败：'+err.message,true);}};
  $('#import-level-image').onchange=async e=>{try{
   const f=e.target.files[0];if(!f)return;const img=await loadImage(await readFile(f));const canvas=document.createElement('canvas');canvas.width=l.w;canvas.height=l.h;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;ctx.drawImage(img,0,0,l.w,l.h);const d=ctx.getImageData(0,0,l.w,l.h).data,palette=Object.entries(project.palette).map(([k,p])=>[Number(k),[1,3,5].map(n=>parseInt(p.hex.slice(n,n+2),16))]);const cells=[];
   for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++){const i=(y*l.w+x)*4;if(d[i+3]<128)continue;let best=Infinity,color=palette[0][0];for(const [id,rgb] of palette){const dist=rgb.reduce((sum,n,j)=>sum+(n-d[i+j])**2,0);if(dist<best){best=dist;color=id;}}cells.push([x,y,color]);}
   if(!cells.length)throw new Error('图片没有可用的不透明像素。');saveUndo();l.cells=cells;l.renderMode='beads';touch(`已转换 ${cells.length} 个豆格，请检查轮廓`);drawLevel();
  }catch(err){say('图片转换失败：'+err.message,true);}};
  $$('[data-palette]').forEach(input=>input.onchange=()=>{const pal=project.palette[input.dataset.palette],hex=input.value,rgb=[1,3,5].map(n=>parseInt(hex.slice(n,n+2),16)),shade=a=>'#'+rgb.map(n=>Math.round(a>0?n+(255-n)*a:n*(1+a)).toString(16).padStart(2,'0')).join('');pal.hex=hex;pal.hi=shade(.42);pal.lo=shade(-.42);pal.gray=Math.round(rgb[0]*.299+rgb[1]*.587+rgb[2]*.114);for(const level of Object.values(project.levels))level.renderMode='beads';touch();drawLevel();});
  $$('[data-colorname]').forEach(input=>input.onchange=()=>{project.palette[input.dataset.colorname].name=input.value;touch();});
  $('#add-color').onclick=()=>{if(Object.keys(project.palette).length>=12){say('调色板最多支持 12 种颜色。',true);return;}const id=Math.max(...Object.keys(project.palette).map(Number))+1;project.palette[id]={hex:'#4477cc',hi:'#88aaff',lo:'#224477',gray:119,name:'新颜色'};paintColor=id;touch();renderControls();drawLevel();};
 }else if(currentTab==='ui'){
  el.innerHTML=`<h2>UI 与文案</h2><p class="muted">文字替换不会改写图片里的字。顶部横幅、Logo 如需改字，请直接上传新图。</p><details open><summary>文案</summary>${Object.entries(project.texts).map(([key,val],i)=>`<label class="field"><span>${textLabels[key]||esc(key)}</span><input data-text="${i}" value="${esc(val)}"></label>`).join('')}<label class="field"><span>每种颜色完成后的鼓励语（用 | 分隔）</span><input id="praise-words" value="${esc(project.settings.praiseWords.join(' | '))}"></label></details><details><summary>主题颜色</summary>${Object.entries({bar:'底栏背景',barEdge:'底栏边框',text:'底栏文字',panel:'收集槽底色',tray:'拼豆托盘底色',puzzle:'拼豆层底色'}).map(([key,label])=>`<label class="row" style="margin:9px 0"><input data-theme="${key}" type="color" value="${project.theme[key]}"><span>${label}</span></label>`).join('')}</details><details open><summary>UI 图片</summary>${['asset_03','asset_02','asset_10','asset_11','asset_12','asset_13','asset_14','asset_15','asset_16','asset_17','asset_18','asset_19'].map(assetCard).join('')}</details><details><summary>高级：自定义 CSS</summary><p class="muted">需要更改间距、字体、边框时使用。优先使用上方控件。</p><textarea id="custom-css" spellcheck="false">${esc(project.customCss)}</textarea><button id="apply-css">应用 CSS</button></details><button id="apply-ui" class="primary">应用到试玩预览</button>`;
  $$('[data-text]').forEach(input=>input.onchange=()=>{project.texts[Object.keys(project.texts)[Number(input.dataset.text)]]=input.value;touch();});
  $('#praise-words').onchange=e=>{const words=e.target.value.split('|').map(s=>s.trim()).filter(Boolean);if(!words.length){say('鼓励语至少需要一句。',true);return;}project.settings.praiseWords=words;touch();};
  $$('[data-theme]').forEach(input=>input.onchange=()=>{project.theme[input.dataset.theme]=input.value;project.settings.themeOverrides=true;touch();});
  $('#apply-css').onclick=()=>{project.customCss=$('#custom-css').value;touch();switchView('play');};$('#apply-ui').onclick=()=>switchView('play');
 }else if(currentTab==='audio'){
  el.innerHTML=`<h2>音乐与音效</h2><p class="muted">保留原音频，支持本地 MP3 / WAV / OGG / M4A 替换；最终能否解码以目标 WebView 为准。</p><label class="field"><span>背景音乐音量 <b id="bgm-value">${Math.round(project.settings.bgmVolume*100)}%</b></span><input id="bgm-volume" type="range" min="0" max="1" step="0.01" value="${project.settings.bgmVolume}"></label><label class="field"><span>音效音量 <b id="sfx-value">${Math.round(project.settings.sfxVolume*100)}%</b></span><input id="sfx-volume" type="range" min="0" max="1" step="0.01" value="${project.settings.sfxVolume}"></label>${Object.keys(names).filter(k=>Number(k.slice(6))>=20&&Number(k.slice(6))<=27).map(key=>`<div class="audio-item"><h3>${names[key]} ${project.assets[key]?'':'· 已静音'}</h3>${project.assets[key]?`<audio controls preload="none" src="${project.assets[key]}"></audio>`:''}<div class="row"><label class="file-btn">替换音频<input data-audio="${key}" type="file" accept=".mp3,.wav,.ogg,.m4a,.aac,.webm,audio/*"></label><button data-silence="${key}">静音此项</button><button data-audio-reset="${key}">恢复原音频</button></div></div>`).join('')}<div class="note">首次触摸试玩后音频才会启动。静音项不会自动补音或合成新音效。</div>`;
  for(const kind of ['bgm','sfx'])$('#'+kind+'-volume').oninput=e=>{project.settings[kind+'Volume']=Number(e.target.value);$('#'+kind+'-value').textContent=Math.round(e.target.value*100)+'%';touch();};
  $$('[data-audio]').forEach(input=>input.onchange=async()=>{try{const f=input.files[0];if(!f)return;let data=await readFile(f);const ext=f.name.split('.').pop().toLowerCase(),mime={mp3:'mpeg',wav:'wav',ogg:'ogg',m4a:'mp4',aac:'aac',webm:'webm'}[ext];if(!mime)throw new Error('请使用 MP3 / WAV / OGG / M4A / AAC / WebM。');data=data.replace(/^data:[^;]*;base64,/,'data:audio/'+mime+';base64,');const audio=new Audio(data);await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('音频解码超时')),10000);audio.onloadedmetadata=()=>{clearTimeout(timer);resolve();};audio.onerror=()=>{clearTimeout(timer);reject(new Error('浏览器无法读取该音频，请转成 MP3 后重试。'));};audio.load();});project.assets[input.dataset.audio]=data;touch('已替换 '+names[input.dataset.audio]);renderControls();}catch(e){say(e.message,true);}});
  $$('[data-silence]').forEach(b=>b.onclick=()=>{project.assets[b.dataset.silence]='';touch('已静音 '+names[b.dataset.silence]);renderControls();});
  $$('[data-audio-reset]').forEach(b=>b.onclick=()=>{project.assets[b.dataset.audioReset]=initial.assets[b.dataset.audioReset];touch();renderControls();});
  $$('audio').forEach(a=>a.onplay=()=>{$$('audio').filter(b=>b!==a).forEach(b=>b.pause());try{$('#play-frame').contentWindow.ChristmasAudio?.setSystemMuted(true);}catch{}});
 }else{
  const s=project.settings;
  el.innerHTML=`<h2>玩法与导出</h2><label class="field"><span>工程 / 导出文件名称</span><input id="project-name" value="${esc(project.name)}"></label><label class="field"><span>iOS 商店链接</span><input id="ios-url" value="${esc(s.iosUrl)}"></label><label class="field"><span>Android 商店链接</span><input id="android-url" value="${esc(s.androidUrl)}"></label><label class="toggle"><input id="redirect-two" type="checkbox" ${s.redirectAfterTwoObjects?'checked':''}><span>完成两个物品后，下一次场景点击跳转商店<br><span class="muted">关闭时可继续完成全部三个物品。</span></span></label><label class="toggle"><input id="endcard-full" type="checkbox" ${s.endcardFullscreen?'checked':''}><span>结束页全屏可点击跳转<br><span class="muted">关闭后仅 CTA 和场景卡片可跳转。</span></span></label><label class="toggle"><input id="start-muted" type="checkbox" ${s.startMuted?'checked':''}><span>试玩初始静音</span></label><label class="field"><span>首次场景引导等待（毫秒）</span><input id="hint-delay" type="number" min="0" max="60000" value="${s.hintDelay}"></label><div class="card soft"><h3>导出内容</h3><p class="muted">导出 HTML 内嵌图片、关卡、音频与玩法代码。保存工程 JSON 可在本编辑器中继续修改。</p><button id="validate-project">检查工程</button><div id="validation-details" class="muted" style="white-space:pre-wrap;margin-top:10px"></div></div><div class="note">模板固定 3 个物品槽位。保留原 SDK 商店适配与 playableEvent 事件接口；本模板没有增加或承诺平台专用漏斗埋点。投放前需要真机及广告宿主验收。</div>`;
  const binds={'project-name':[project,'name'],'ios-url':[s,'iosUrl'],'android-url':[s,'androidUrl'],'redirect-two':[s,'redirectAfterTwoObjects'],'endcard-full':[s,'endcardFullscreen'],'start-muted':[s,'startMuted'],'hint-delay':[s,'hintDelay']};
  for(const [id,[obj,key]] of Object.entries(binds))$('#'+id).onchange=e=>{obj[key]=e.target.type==='checkbox'?e.target.checked:e.target.type==='number'?Number(e.target.value):e.target.value;touch();};
  $('#validate-project').onclick=()=>{const errors=TemplateTools.validate(project);$('#validation-details').textContent=errors.length?errors.join('\n'):'检查通过：3 个物品、3 套关卡、素材与商店设置完整。';say(errors.length?'工程检查发现问题，请查看右侧详情':'工程检查通过',!!errors.length);};
 }
 bindObjectSelect();bindAssets();
}
function renderLayout(){
 const W=landscape?1600:1080,H=landscape?900:1918;
 $('#device').classList.toggle('wide',landscape);
 $('#layout').innerHTML=`<img class="layout-bg" src="${project.assets[landscape?'asset_01':'asset_00']}" alt="场景背景">${TemplateTools.ids.map((id,i)=>{const o=project.objects[id],b=landscape?o.land:o;return `<div class="obj-box ${id===selectedId?'selected':''}" data-object="${id}" style="left:${b.x/W*100}%;top:${b.y/H*100}%;width:${b.w/W*100}%;height:${b.h/H*100}%"><img src="${project.assets[o.colorAsset]}" alt="${esc(o.label)}">${id===selectedId?`<span class="tag">${i+1} · ${esc(o.label)}</span><span class="resize-handle"></span>`:''}</div>`;}).join('')}`;
 $$('[data-object]').forEach(el=>el.onpointerdown=e=>{
  e.preventDefault();const id=el.dataset.object;selectedId=id;const o=project.objects[id],box=landscape?o.land:o,rect=$('#layout').getBoundingClientRect(),sx=e.clientX,sy=e.clientY,origin={x:box.x,y:box.y,w:box.w,h:box.h},resize=e.target.classList.contains('resize-handle');
  renderControls();$$('[data-object]').forEach(n=>n.classList.toggle('selected',n.dataset.object===id));el.setPointerCapture(e.pointerId);
  el.onpointermove=ev=>{if(!el.hasPointerCapture(ev.pointerId))return;const dx=(ev.clientX-sx)/rect.width*W,dy=(ev.clientY-sy)/rect.height*H;
   if(resize){box.w=Math.round(Math.max(10,Math.min(W-box.x,origin.w+dx)));box.h=Math.round(Math.max(10,Math.min(H-box.y,origin.h+dy)));}else{box.x=Math.round(Math.max(0,Math.min(W-box.w,origin.x+dx)));box.y=Math.round(Math.max(0,Math.min(H-box.h,origin.y+dy)));}
   el.style.left=box.x/W*100+'%';el.style.top=box.y/H*100+'%';el.style.width=box.w/W*100+'%';el.style.height=box.h/H*100+'%';$$('[data-box]').forEach(n=>n.value=box[n.dataset.box]);
  };
  el.onpointerup=ev=>{el.releasePointerCapture(ev.pointerId);el.onpointermove=null;touch();renderLayout();};
 });
}
function drawLevel(){
 const l=project.levels[selectedId],canvas=$('#level-canvas'),S=16;canvas.width=l.w*S;canvas.height=l.h*S;canvas.style.aspectRatio=l.w+'/'+l.h;const ctx=canvas.getContext('2d');
 for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++){ctx.fillStyle=(x+y)%2?'#f3f5ef':'#e6ebdf';ctx.fillRect(x*S,y*S,S,S);}
 for(const [x,y,t] of l.cells){ctx.fillStyle=project.palette[t]?.hex||'#888';ctx.fillRect(x*S+1,y*S+1,S-2,S-2);}
 $('#level-stats').textContent=`${l.w} × ${l.h} 网格 · ${l.cells.length} 个豆格 · ${new Set(l.cells.map(c=>c[2])).size} 种颜色 · ${l.renderMode==='beads'?'按豆格绘制':'原始成品图'}`;
 $('#paint-swatches').innerHTML=Object.entries(project.palette).map(([id,p])=>`<button class="swatch ${Number(id)===paintColor&&!erasing?'selected':''}" data-paint="${id}" title="${esc(p.name)} (${id})" style="background:${p.hex}"></button>`).join('');
 $$('[data-paint]').forEach(b=>b.onclick=()=>{paintColor=Number(b.dataset.paint);erasing=false;drawLevel();});$('#eraser').classList.toggle('primary',erasing);$('#undo-level').disabled=!undoStacks[selectedId].length;
}
function paintAt(e){const l=project.levels[selectedId],rect=$('#level-canvas').getBoundingClientRect();const x=Math.floor((e.clientX-rect.left)/rect.width*l.w),y=Math.floor((e.clientY-rect.top)/rect.height*l.h);if(x<0||y<0||x>=l.w||y>=l.h)return;const cell=l.cells.find(c=>c[0]===x&&c[1]===y);if(erasing){if(cell)l.cells.splice(l.cells.indexOf(cell),1);}else if(cell)cell[2]=paintColor;else l.cells.push([x,y,paintColor]);l.renderMode='beads';drawLevel();}
$('#level-canvas').onpointerdown=e=>{e.preventDefault();saveUndo();drawing=true;$('#level-canvas').setPointerCapture(e.pointerId);paintAt(e);};
$('#level-canvas').onpointermove=e=>{if(drawing)paintAt(e);};$('#level-canvas').onpointerup=e=>{drawing=false;$('#level-canvas').releasePointerCapture(e.pointerId);touch();};$('#level-canvas').onpointercancel=()=>{drawing=false;touch();};
$('#eraser').onclick=()=>{erasing=!erasing;drawLevel();};$('#undo-level').onclick=()=>{const last=undoStacks[selectedId].pop();if(last){project.levels[selectedId]=last;touch('已撤销关卡修改');renderControls();drawLevel();}};
function switchView(next){
 stopAudio();view=next;$('#layout').classList.toggle('hidden',next!=='layout');$('#play-frame').classList.toggle('hidden',next!=='play');$('#device').classList.toggle('hidden',next==='grid');$('#grid-section').classList.toggle('hidden',next!=='grid');$('#preview-level').classList.toggle('hidden',currentTab!=='levels');$('#layout-view').classList.toggle('primary',next==='layout');$('#play-view').classList.toggle('primary',next==='play');$('#preview-badge').textContent=next==='grid'?'拼豆画布':next==='play'?'试玩预览':'场景布局';$('#preview-caption').textContent=next==='grid'?'选择颜色后在网格中绘制':next==='play'?'商店跳转已拦截':'拖动物品调整位置';$('#preview-note').textContent=next==='grid'?'绘制时可拖动画笔。豆格修改和成品图片替换相互独立；试玩会根据新网格自动绘制珠子。':next==='play'?'当前为真实玩法预览。修改右侧配置后会重新开始；预览里的商店点击只显示提示，不会打开商店。':'竖屏坐标 1080 × 1918，横屏坐标 1600 × 900。拖动黄色角点缩放物品；横竖屏布局分别保存。';
 if(next==='play')runPreview();if(next==='layout')renderLayout();if(next==='grid')drawLevel();
}
function runPreview(){
 if(view!=='play')return;clearTimeout(previewTimer);
 try{const html=TemplateTools.compile(engine,project,true);stopAudio();previewVersion++;$('#play-frame').srcdoc=html;$('#progress-text').textContent='正在加载试玩…';$('#play-frame').onload=()=>{$('#progress-text').textContent='试玩已加载';};}
 catch(e){say('无法预览：'+e.message,true);$('#progress-text').textContent='请先修正配置';}
}
function selectTab(tab){currentTab=tab;$$('nav [data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));renderControls();switchView(tab==='levels'?'grid':tab==='scene'||tab==='objects'?'layout':'play');}
$$('nav [data-tab]').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));
$('#portrait-btn').onclick=()=>{landscape=false;$('#portrait-btn').classList.add('selected');$('#landscape-btn').classList.remove('selected');renderLayout();renderControls();};
$('#landscape-btn').onclick=()=>{landscape=true;$('#landscape-btn').classList.add('selected');$('#portrait-btn').classList.remove('selected');renderLayout();renderControls();};
$('#layout-view').onclick=()=>switchView('layout');$('#play-view').onclick=()=>switchView('play');$('#restart-preview').onclick=()=>switchView('play');
$('#preview-level').onclick=()=>{
 switchView('play');const version=previewVersion,id=selectedId;
 let attempts=0;const poll=()=>{if(version!==previewVersion||view!=='play')return;const game=$('#play-frame').contentWindow.__playable;if(game?.objElements[id]){game.onObjectTap(id);$('#progress-text').textContent='正在试玩：'+project.objects[id].label;return;}if(attempts++<50)setTimeout(poll,100);else say('关卡载入超时，请重新开始。',true);};setTimeout(poll,100);
};
window.addEventListener('message',e=>{if(e.source!==$('#play-frame').contentWindow)return;if(e.data?.type==='template:store'){say('预览已拦截商店跳转 · 来源：'+e.data.source);$('#progress-text').textContent='已拦截商店跳转';}if(e.data?.type==='template:event'){const labels={object_found:'已找到物品',puzzle_complete:'拼豆已完成',scene_restored:'全部物品已收集',endcard_shown:'已进入结束页'};$('#progress-text').textContent=labels[e.data.name]||'试玩中';}});
$('#save-project').onclick=()=>{queueDraft(true);download(JSON.stringify(project),fileName()+'.工程.json','application/json');dirty=false;say('已生成工程 JSON 下载，请保留该文件以便继续编辑。');};
$('#export-html').onclick=()=>{try{const html=TemplateTools.compile(engine,project);download(html,fileName()+'.html','text/html');say('已生成独立试玩 HTML 下载；需要继续编辑时，请同时保存工程。');}catch(e){say('导出失败：'+e.message,true);alert('请先修正以下问题：\n'+e.message);}};
$('#open-project').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const p=JSON.parse(await readFile(f,true));const errors=TemplateTools.validate(p);if(errors.length)throw new Error(errors.join('\n'));if(dirty&&!confirm('打开工程会替换当前未保存的修改，是否继续？'))return;stopAudio();project=p;dirty=false;paintColor=Number(Object.keys(p.palette)[0]);Object.keys(undoStacks).forEach(k=>undoStacks[k]=[]);selectTab(currentTab);updateSize();queueDraft();say('已打开工程：'+p.name);}catch(err){say('工程打开失败：'+err.message,true);alert('工程打开失败：\n'+err.message);}e.target.value='';};
$('#reset-project').onclick=()=>{if(!confirm('恢复默认工程会替换所有当前修改，是否继续？'))return;stopAudio();project=clone(initial);paintColor=19;Object.keys(undoStacks).forEach(k=>undoStacks[k]=[]);dirty=false;selectTab('scene');updateSize();queueDraft();say('已恢复默认工程。');};
$('#help-btn').onclick=()=>$('#help-dialog').showModal();$('#close-help').onclick=()=>$('#help-dialog').close();
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
renderControls();renderLayout();drawLevel();updateSize();

// Integrates into the workshop without exposing project data to other frames.
let draftTimer,workshopDraftId=null;
window.JBWorkshopSnapshot=()=>({project:clone(project),draftId:workshopDraftId});
function queueDraft(immediate=false){
 clearTimeout(draftTimer);
 if(window.parent===window)return;
 const send=()=>window.parent.postMessage({type:'JB_WORKSHOP_STATE',project,draftId:workshopDraftId},'*');
 if(immediate)send();else draftTimer=setTimeout(send,650);
}
$('#workshop-home').classList.toggle('hidden',window.parent===window);
$('#workshop-home').onclick=()=>{queueDraft(true);window.parent.postMessage({type:'JB_WORKSHOP_HOME'},'*');};
$('#save-draft').onclick=()=>{
 if(window.parent===window){$('#save-project').click();return;}
 queueDraft(true);say('正在保存草稿…');
};
window.addEventListener('message',e=>{
 if(e.source!==window.parent)return;
 if(e.data?.type==='JB_WORKSHOP_LOAD'){
  const p=e.data.project,errors=TemplateTools.validate(p,true);if(errors.length){say('草稿打开失败：'+errors.join('；'),true);return;}
  clearTimeout(previewTimer);clearTimeout(draftTimer);stopAudio();workshopDraftId=e.data.draftId;project=clone(p);dirty=false;
  paintColor=Number(Object.keys(p.palette)[0]);for(const k of Object.keys(undoStacks))undoStacks[k]=[];
  selectTab('scene');updateSize();say('已载入：'+p.name);window.parent.postMessage({type:'JB_WORKSHOP_LOADED',draftId:workshopDraftId},'*');
 }
 if(e.data?.type==='JB_WORKSHOP_SAVED'&&e.data.draftId===workshopDraftId){dirty=false;say('本地草稿已保存 · '+new Date(e.data.time).toLocaleTimeString('zh-CN',{hour12:false}));}
 if(e.data?.type==='JB_WORKSHOP_SAVE_ERROR')say('草稿保存失败，请下载工程 JSON 备份。'+(e.data.message||''),true);
 if(e.data?.type==='JB_WORKSHOP_PAUSE'){stopAudio();}
 if(e.data?.type==='JB_WORKSHOP_RESUME'){if(view==='play'){try{$('#play-frame').contentWindow.ChristmasAudio?.setSystemMuted(false);}catch{}}}
});
if(window.parent!==window)window.parent.postMessage({type:'JB_WORKSHOP_READY'},'*');
