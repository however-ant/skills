import {spawnSync} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lesson-v4-'));
const at=(...a)=>path.join(dir,...a),read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const mkdir=(...a)=>{fs.mkdirSync(at(...a),{recursive:true});return at(...a)};
const save=(p,v)=>{fs.writeFileSync(p,typeof v==='string'?v:JSON.stringify(v));return p};
let next=0;
const tmp=()=>at('run'+(++next));
const workspace=mkdir('Games'),one=mkdir('Games','snake'),two=mkdir('Games','tiles');
const project3=mkdir('Games','third','.git');
save(path.join(one,'CMakeLists.txt'),'');save(path.join(two,'pom.xml'),'');
const home=mkdir('home','sessions');
function log(id,cwd,turns){
  const rows=[{type:'session_meta',payload:{cwd,id}}];
  for(const [i,[message,edit,context]] of turns.entries()){
    const turn_id=id+i;
    rows.push({type:'turn_context',payload:{turn_id,cwd:context||cwd}},
      {type:'event_msg',payload:{type:'user_message',message}});
    if(edit)rows.push({type:'response_item',payload:{type:'custom_tool_call',name:'apply_patch',input:'*** Update File: '+edit+'\n+FAKE_PRIVATE_DATA'}});
    rows.push({type:'event_msg',payload:{type:'task_complete'}});
  }
  save(path.join(home,id+'.jsonl'),rows.map(x=>JSON.stringify(x)).join('\n'));
}
const q='以后写报告保留我的原话，不要用套话。',once='这次报告只写三段。';
log('A',one,[[q],[once]]);log('B',one,[['不要消耗宝石。']]);
log('C',two,[[q]]);log('D',workspace,[['修复贪吃蛇。','snake/src/f.c']]);
log('E',workspace,[['调整 2048。','tiles/src/F.java']]);
log('F',workspace,[['snake 核对边界'],['tiles 补验收'],['两个项目都要做。'],['再看看。'],['改一下',null,two]]);
log('G',path.dirname(project3),[['nested']]);
const library=at('library');
const config=save(at('config.json'),{output_dir:library,auto_install:true,install_targets:{codex:true,claude:true},skill_paths:{codex:at('cx'),claude:at('cc')}});
function cli(tool,args,fail=false){
  const flags=['library','render'].includes(tool)?['--config',config]:[];
  const p=spawnSync(process.execPath,[path.join(root,'scripts',tool+'.mjs'),...args,...flags],{windowsHide:true,encoding:'utf8',timeout:25000});
  if(fail){assert.notEqual(p.status,0);return p.stderr}
  assert.equal(p.status,0,p.stderr||String(p.error));return JSON.parse(p.stdout);
}
const lib=(...a)=>cli('library',a);
const collect=(...a)=>cli('history',['collect','--project',workspace,'--codex-home',at('home'),'--out',tmp(),...a]);
const batches=d=>json(path.join(d,'index.json')).batches.flatMap(b=>read(path.join(d,b)).trim().split('\n').map(x=>JSON.parse(x)));
const raw=collect();
assert.equal(raw.sessions,6);assert.equal(raw.total,11);
const rows=batches(raw.out);
assert.ok(!JSON.stringify(rows).includes('FAKE_PRIVATE_DATA'));
assert.equal(rows.find(r=>r.user==='修复贪吃蛇。').route.reason,'file');
const split=(...a)=>cli('split',['--from',raw.out,'--out',tmp(),...a]);
const grouped=split();
assert.deepEqual(grouped.projects.map(p=>p.sessions).sort(),[3,4]);
assert.equal(grouped.pending,2);
const ids=grouped.projects.map(p=>p.id);
const decisions=save(tmp(),{[rows.find(x=>x.user==='两个项目都要做。').ref]:ids});
const grouped2=split('--decisions',decisions);
assert.equal(grouped2.shared,1);assert.equal(grouped2.pending,1);
const map=save(tmp(),{workspace,projects:[{id:'a-game',paths:['snake/**'],aliases:['贪吃蛇']},{id:'b-game',paths:['tiles'],aliases:['2048']}]});
const mapped=collect('--workspace','--map',map);
assert.equal(mapped.sessions,7);
assert.equal(batches(mapped.out).find(x=>x.user==='调整 2048。').route.id,'b-game');
const a=grouped.projects.find(p=>p.id.startsWith('snake-')).dir,b=grouped.projects.find(p=>p.dir!==a).dir;
console.log('OK 6 sessions, mixed turns, structured edits, linked projects, nested repo opt-in and pending queue');
const example=json(path.join(root,'references','example-v4.json'));
const lesson=(d,t,options={})=>({...example.lessons[0],title:'报告语气',status:'明确要求',kind:'个人偏好',quote:t,
  scope:'task',context:'课程报告',rule:'报告保留用户原话，避免空泛套话。',tags:['写作','report'],refs:[batches(d).find(r=>r.user===t).ref],...options});
const prompt={...example.prompts[0],text:'根据样本润色报告，保留原话。',title:'润色',when:'修改报告',except:'直译任务'};
const skill={name:'write-personal-report',displayName:'个人报告',type:'preference',aliases:['报告润色'],tags:['report'],description:'撰写个人报告时使用',basedOn:[1]};
const skill2={...skill,name:'edit-lab-notes',displayName:'修改实验笔记',aliases:[],body:'保留原始数据。',description:'修改实验笔记的文字表达'};
const data={...example,review:{activity:'报告写作'},lessons:[lesson(a,q),lesson(a,once,{scope:'project',once:true,rule:'只写三段。'})],prompts:[prompt,{...prompt,text:'本次只写三段。',basedOn:[2]}],workflows:[skill,skill2]};
function render(src,d,bad=false){
  const res=cli('render',['--from',src,'--draft',save(tmp(),d),'--out',tmp()],bad);
  return bad?res:res.dest;
}
const plan=d=>lib('plan','--from',d);
const apply=(d,p,...flags)=>lib('apply','--from',d,'--expect',p.planId,...flags);
const publish=d=>apply(d,plan(d));
const db=()=>json(path.join(library,'registry.json'));
assert.match(render(raw.out,data,true),/split/);
assert.match(render(a,{...data,workflows:[{...skill,basedOn:[2]}]},true),/仅限/);
assert.match(render(a,{...data,lessons:[lesson(a,q,{once:true})],prompts:[],workflows:[]},true),/project/);
const first=render(a,data);
const direct=cli('history',['collect','--folder','--project',one,'--codex-home',at('home'),'--out',tmp()]);
const child=cli('split',['--from',direct.out,'--out',tmp()]).projects[0].dir;
const manifest=folder=>json(path.join(folder,'local','发布清单.private.json'));
const directDraft={...data,lessons:[lesson(child,q)],prompts:[prompt],workflows:[skill]};
assert.equal(manifest(first).projectKey,manifest(render(child,directDraft)).projectKey);
console.log('OK same project identity via parent workspace or direct folder');
const firstPlan=plan(first);
assert.ok(!fs.existsSync(library));
apply(first,firstPlan);const revision=db().revision;
publish(first);assert.equal(db().revision,revision);
assert.equal(db().lessons.length,2);assert.equal(db().prompts.length,1);
assert.ok(!read(path.join(first,'share','给其他AI的提示词.md')).includes('三段'));
assert.ok(!read(path.join(library,'个人偏好.md')).includes('三段'));
assert.equal(lib('list').library.find(w=>w.name===skill.name).description,skill.description);
assert.match(render(a,{...data,lessons:[lesson(a,once)],prompts:[],workflows:[]},true),/仅限本次/);
const identity=db().skills.find(x=>x.name===skill.name),id=identity.lessonIds[0];
assert.ok(lib('search','--query','报告').lessons.some(x=>x.id===id));
const installed=(k='cx',name=skill.name)=>at(k,name,'SKILL.md');
assert.equal(read(installed()),read(installed('cc')));
assert.deepEqual(fs.readdirSync(path.dirname(installed())),['SKILL.md']);
const duplicate={...data,lessons:[lesson(b,q,{rule:'报告保留用户原话，避免空泛套话！'})],prompts:[prompt],
  workflows:[{...skill,name:'personal-report-copy',displayName:'其他名称',aliases:[]}]};
publish(render(b,duplicate));
assert.equal(db().skills.length,2);assert.equal(db().lessons.length,2);
assert.equal(db().lessons.find(x=>x.id===id).evidence.length,2);
assert.equal(db().prompts.length,1);
assert.ok(db().skills.find(x=>x.id===identity.id).aliases.includes('personal-report-copy'));
const badHomonym={...duplicate,workflows:[{...skill,description:'评审物理实验设计',body:'控制变量。'}]};
assert.match(render(b,badHomonym,true),/同名/);
const alt={...duplicate,prompts:[{...prompt,text:'按样本修订，原话予以保留。',sameAs:db().prompts[0].id,reason:'只调整语序'}],workflows:[]};
publish(render(b,alt));assert.equal(db().prompts.length,1);assert.equal(db().prompts[0].text,prompt.text);
const synonyms={...duplicate,lessons:[lesson(b,q,{rule:'沿用原稿表达，避免陈词滥调。',sameAs:id,reason:'报告措辞相同要求'})],workflows:[]};
publish(render(b,synonyms));assert.equal(db().lessons.find(x=>x.id===id).variants.length,1);
assert.match(render(b,{...synonyms,lessons:[lesson(b,q,{rule:'报告使用套话。',sameAs:id,reason:'测试'})]},true),/方向/);
assert.match(render(b,{...synonyms,lessons:[lesson(b,q,{rule:'报告保留用户原话，避免空泛套话，至多 500 字。',sameAs:id,reason:'测试'})]},true),/数值/);
assert.match(render(b,{...synonyms,lessons:[lesson(b,q,{scope:'stack',context:'Java',sameAs:id,reason:'测试'})]},true),/范围/);
const held={...synonyms,lessons:[lesson(b,q,{rule:'使用套话。',conflict:'要求相反'})]};
const heldResult=publish(render(b,held));assert.equal(db().lessons.length,2);
assert.ok(!read(path.join(heldResult.archive,'share','给其他AI的提示词.md')).includes('根据样本'));
console.log('OK portable preference skills, stable identities, alias reuse, deduplicated evidence, prompts, scope and contradiction checks');
const local={...data,lessons:[lesson(a,'不要消耗宝石。',{scope:'project',projectReason:'仅适用于这个项目的虚拟货币',context:'资源操作',rule:'禁止消耗宝石。',kind:'行为约束'})],
  workflows:[{name:'resource-rule',type:'constraint',description:'执行资源相关任务时使用',basedOn:[1]}],prompts:[]};
const pr=publish(render(a,local));assert.equal(pr.skills[0].targets.codex,'local-only');
assert.ok(!fs.existsSync(installed('cx','resource-rule')));
const localId=db().lessons.find(x=>x.rule.includes('宝石')).id;
assert.match(render(b,{...duplicate,workflows:[{...skill,include:[localId]}]},true),/其他项目/);
const change={...duplicate,workflows:[],prompts:[],lessons:[lesson(b,q,{revise:id,rule:'保留原话，避免模板化表达或无依据的结论。',reason:'增加结论核对'})]};
const d=render(b,change),p=plan(d);
assert.ok(p.conflicts.includes('lesson:'+id));assert.equal(p.updates.items.filter(e=>e.action==='update').length,2);
assert.match(cli('library',['apply','--from',d,'--expect',p.planId],true),/明确确认/);
assert.equal(db().lessons.find(x=>x.id===id).revision,1);
const result=apply(d,p,...p.conflicts.flatMap(x=>['--approve',x]));
assert.equal(result.catalog.staleSkills.length,0);
assert.equal(result.catalog.stalePrompts.length,1);
for(const k of ['cx','cc'])for(const w of [skill,skill2])assert.match(read(installed(k,w.name)),/无依据/);
assert.equal(db().lessons.find(x=>x.id===id).history.length,1);
assert.ok(fs.existsSync(path.join(library,'backups')));
assert.match(cli('library',['plan','--from',first],true),/重新渲染/);
console.log('OK local-only constraints, guarded revision, multi-skill rebuild, stale prompts and snapshots');

const loose=mkdir('loose'),arts=mkdir('loose','report'),app=mkdir('loose','planner');
log('H',arts,[['报告要保留原话。']]);log('I',app,[['整理材料。']]);
const flat=cli('history',['collect','--workspace','--project',loose,'--codex-home',at('home'),'--out',tmp()]);
assert.equal(new Set(batches(flat.out).map(r=>r.route.id)).size,2);
const sharedObservation=grouped2.projects.map(p=>batches(p.dir).find(x=>x.shared).event);
assert.equal(new Set(sharedObservation).size,1);
console.log('OK loose workspace without build files and stable shared source identity');
