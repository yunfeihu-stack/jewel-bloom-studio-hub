const fs=require('fs'),path=require('path');
const T=require('./compiler.js');
const base=__dirname,out=path.dirname(base);
const project=JSON.parse(fs.readFileSync(path.join(base,'默认工程.json'),'utf8'));
const engine=fs.readFileSync(path.join(base,'engine.template.html'),'utf8');
const shell=fs.readFileSync(path.join(base,'editor.shell.html'),'utf8');
let html=shell.replace('@@PROJECT@@',()=>T.safeJSON(project)).replace('@@ENGINE@@',()=>T.safeJSON(engine)).replace('/*@@COMPILER@@*/',()=>fs.readFileSync(path.join(base,'compiler.js'),'utf8').replace(/<\/script/gi,'<\\/script')).replace('/*@@EDITOR@@*/',()=>fs.readFileSync(path.join(base,'editor.js'),'utf8').replace(/<\/script/gi,'<\\/script'));
fs.writeFileSync(path.join(out,'打开编辑器.html'),html);
fs.writeFileSync(path.join(out,'默认试玩.html'),T.compile(engine,project));
console.log('构建完成，工程验证通过。');

const workshop=fs.readFileSync(path.join(base,'workshop.shell.html'),'utf8')
 .replace('@@PROJECT@@',()=>T.safeJSON(project))
 .replace('@@EDITOR_HTML@@',()=>T.safeJSON(html))
 .replace('/*@@COMPILER@@*/',()=>fs.readFileSync(path.join(base,'compiler.js'),'utf8').replace(/<\/script/gi,'<\\/script'))
 .replace('/*@@WORKSHOP_JS@@*/',()=>fs.readFileSync(path.join(base,'workshop.js'),'utf8').replace(/<\/script/gi,'<\\/script'));
fs.writeFileSync(path.join(out,'index.html'),workshop);
fs.writeFileSync(path.join(out,'模板注册.json'),JSON.stringify({id:'findobject-coloring',badge:'模板 01',shortName:'找物拼豆',name:'找物 + 拼豆还原',desc:'背景、物品、拼豆关卡、UI 和音效可替换，支持横竖屏与单文件导出。',url:'./findobject-coloring/index.html?view=studio'},null,2));
console.log('工坊入口已生成。');
