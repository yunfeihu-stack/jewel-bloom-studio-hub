(function(root){
'use strict';
const ids=['gingerbread','stocking','gift'];
function validate(p,draft=false){
 const errors=[];
 if(!p || p.version!==1) return ['工程版本不支持，请导入本编辑器保存的版本 1 工程。'];
 if(!p.assets||!p.objects||!p.levels||!p.palette||!p.settings||!p.theme||!p.texts) return ['工程缺少必要字段。'];
 for(const [k,v] of Object.entries(p.assets)){
  if(!/^asset_\d\d$/.test(k)||typeof v!=='string'||(v!==''&&!/^data:(image\/(png|jpeg|webp|gif)|audio\/(mpeg|mp3|wav|x-wav|ogg|mp4|aac|webm));base64,[A-Za-z0-9+/=]+$/.test(v))) errors.push(`素材 ${k} 格式不支持，请使用本地图片或音频文件。`);
 }
 for(let i=0;i<35;i++) if(!Object.hasOwn(p.assets,'asset_'+String(i).padStart(2,'0'))) errors.push('素材表不完整。');
 for(let i=0;i<35;i++){if(i>=20&&i<=27)continue;const key='asset_'+String(i).padStart(2,'0');if(!p.assets[key]||!p.assets[key].startsWith('data:image/'))errors.push(`图片 ${key} 不能为空。`);}
 const palIds=Object.keys(p.palette);
 if(palIds.length<1||palIds.length>12) errors.push('调色板需要 1–12 种颜色。');
 for(const [k,v] of Object.entries(p.palette)) if(!/^\d+$/.test(k)||!v||!['hex','hi','lo'].every(f=>/^#[\da-f]{6}$/i.test(v[f]))||!Number.isFinite(v.gray)||v.gray<0||v.gray>255) errors.push(`颜色 ${k} 无效。`);
 for(const id of ids){
  const o=p.objects[id], l=p.levels[id];
  if(!o||o.id!==id){errors.push(`物品 ${id} 缺失。`);continue;}
  for(const [box,W,H] of [[o,1080,1918],[o.land,1600,900]]){
   if(!box||!['x','y','w','h'].every(k=>Number.isFinite(box[k]))||box.w<=0||box.h<=0||box.x<0||box.y<0||box.x+box.w>W+0.1||box.y+box.h>H+0.1) errors.push(`${o.label} 的位置或尺寸超出场景。`);
  }
  for(const f of ['grayAsset','colorAsset','beadAsset']) if(!p.assets[o[f]]||!p.assets[o[f]].startsWith('data:image/')) errors.push(`${o.label} 缺少 ${f} 图片。`);
  if(!l||!Number.isInteger(l.w)||!Number.isInteger(l.h)||l.w<1||l.h<1||l.w>64||l.h>64||!Array.isArray(l.cells)||(!draft&&!l.cells.length)||l.cells.length>4096){errors.push(`${o.label} 的关卡需为 1–64 行列，且至少含一个豆格。`);continue;}
  const seen=new Set();
  for(const cell of l.cells){
   if(!Array.isArray(cell)||cell.length<3){errors.push(`${o.label} 含无效豆格。`);break;}
   const [x,y,c]=cell, key=x+','+y;
   if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=l.w||y>=l.h||!p.palette[c]||seen.has(key)){errors.push(`${o.label} 含越界、重复或颜色不明的豆格。`);break;}
   seen.add(key);
  }
 }
 for(const k of ['iosUrl','androidUrl']){
  try{const u=new URL(p.settings[k]);if(u.protocol!=='https:') throw 0;}catch{errors.push('商店地址必须是完整的 https 链接。');}
 }
 for(const k of ['bgmVolume','sfxVolume']) if(!Number.isFinite(p.settings[k])||p.settings[k]<0||p.settings[k]>1) errors.push('音量必须在 0–1 之间。');
 for(const k of ['redirectAfterTwoObjects','endcardFullscreen','ambient','startMuted']) if(typeof p.settings[k]!=='boolean') errors.push(`开关 ${k} 无效。`);
 if(!Number.isFinite(p.settings.hintDelay)||p.settings.hintDelay<0||p.settings.hintDelay>60000) errors.push('引导等待时间需要为 0–60000 毫秒。');
 if(!Array.isArray(p.settings.praiseWords)||!p.settings.praiseWords.length||p.settings.praiseWords.some(t=>typeof t!=='string')) errors.push('鼓励文案至少需要一句。');
 for(const v of Object.values(p.theme)) if(!/^#[\da-f]{6}$/i.test(v)) errors.push('主题颜色无效。');
 for(const [k,v] of Object.entries(p.texts)) if(typeof v!=='string') errors.push(`文案 ${k} 必须是文字。`);
 if(typeof p.customCss!=='string') errors.push('自定义 CSS 必须是文字。');
 if(typeof p.name!=='string') errors.push('工程名称无效。');
 return [...new Set(errors)];
}
function safeJSON(v){return JSON.stringify(v).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');}
function compile(template,p,preview=false){
 const errors=validate(p);if(errors.length) throw new Error(errors.join('\n'));
 const c=JSON.parse(JSON.stringify(p));delete c.assets;
 for(const o of Object.values(c.objects)) {o.graySrc=p.assets[o.grayAsset];o.colorSrc=p.assets[o.colorAsset];o.beadSrc=p.assets[o.beadAsset];}
 let html=template.replace(/@@(asset_\d\d|slot_\w+)@@/g,(_,key)=>key.startsWith('slot_')?p.assets[({gingerbread:'asset_05',stocking:'asset_07',gift:'asset_09'})[key.slice(5)]]:p.assets[key]);
 let runtime=`window.__TEMPLATE__=${safeJSON(c)};\n(${applyRuntime.toString()})(window.__TEMPLATE__,${preview});`;
 html=html.replace('/*@@RUNTIME@@*/',()=>runtime);
 if(preview) html=html.replace('<script src="mraid.js"></script>','');
 return html;
}
function applyRuntime(c,preview){
 for(const [sel,text] of Object.entries(c.texts)) document.querySelectorAll(sel).forEach(el=>el.textContent=text);
 const style=document.createElement('style');
 style.textContent=(c.settings.themeOverrides ? `#ui-bottom {background:${c.theme.bar};border-color:${c.theme.barEdge}} .bottom-title,.cta-brand-name {color:${c.theme.text}} .collect-slot {background:${c.theme.panel}} .wood-tray-box {background:${c.theme.tray}} #puzzle-layer {background-color:${c.theme.puzzle}} ` : "")+c.customCss;
 document.head.appendChild(style);
 document.title=c.name;
 document.querySelectorAll('.scene-obj').forEach(el=>el.title=c.objects[el.dataset.id]?.label||'');
 addEventListener('DOMContentLoaded',()=>{
  if(c.settings.startMuted) document.getElementById('mute-btn').textContent='🔇';
  if(preview){
   window.PlayableSDK.openStore=(source)=>{window.parent.postMessage({type:'template:store',source},'*');};
   window.PlayableSDK.trackEvent=(name,detail)=>{window.parent.postMessage({type:'template:event',name,detail},'*');};
  }
 });
}
const api={ids,validate,compile,safeJSON}; root.TemplateTools=api;
if(typeof module!=='undefined') module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
