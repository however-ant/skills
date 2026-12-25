import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {curate,adjudicate,digestReview} from '../scripts/review.mjs';

const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'lessons-review-'));
const file=(...xs)=>path.join(tmp,...xs);
const write=(p,d)=>{fs.writeFileSync(p,Buffer.isBuffer(d)?d:JSON.stringify(d));return p};
const read=p=>fs.readFileSync(p,'utf8'),load=p=>JSON.parse(read(p));
const logs=file('fake','sessions'),workspace=file('course'),archive=file('fake','archived_sessions');
for(const dir of [logs,workspace,archive])fs.mkdirSync(dir,{recursive:true});
const config=write(file('conf.json'),{output_dir:file('central'),auto_install:false});
const draft=load(path.join(base,'references/example-v4.json'));
const first='资料整理时把详解紧跟在每组答案后。',second='这套排法已舍弃，改为由当次样卷决定顺序。',third='整理练习册时按模板留出解题空间。';
function log(id,turns){
  return Buffer.from([{type:'session_meta',payload:{id,cwd:workspace}},...turns.flatMap((message,i)=>[
    {type:'turn_context',payload:{turn_id:id+i,cwd:workspace}},
    {type:'event_msg',timestamp:'2026-03-0'+(i+1)+'T00:00:00Z',payload:{type:'user_message',message}},
    {type:'event_msg',payload:{type:'task_complete'}}])].map(x=>JSON.stringify(x)).join('\n'));
}
const compressed=typeof zlib.zstdCompressSync==='function';
const firstLog=log('a',[first,second]);
write(file('fake','sessions','a.jsonl'),firstLog);
if(compressed){
  write(path.join(archive,'a.jsonl.zst'),zlib.zstdCompressSync(firstLog));
  write(path.join(archive,'b.jsonl.zst'),zlib.zstdCompressSync(log('b',[third])));
  write(path.join(archive,'bad.jsonl.zst'),Buffer.from('bad compressed data'));
}else write(path.join(archive,'b.jsonl'),log('b',[third]));
function cli(tool,args,bad=false){
  const result=spawnSync(process.execPath,[path.join(base,'scripts',tool+'.mjs'),...args,
    ...(['render','library'].includes(tool)?['--config',config]:[])],{windowsHide:true,encoding:'utf8',timeout:30000});
  if(bad){assert.notEqual(result.status,0);return result.stderr}
  assert.equal(result.status,0,result.stderr||String(result.error));
  return JSON.parse(result.stdout);
}
const info=cli('history',['collect','--project',workspace,'--codex-home',file('fake'),'--out',file('collection')]);
assert.equal(info.total,3);
if(compressed){assert.equal(info.counts.unreadable,1);assert.equal(info.counts.compressed,3)}
const source=cli('split',['--from',info.out,'--out',file('groups')]).projects[0].dir;
const rows=read(path.join(source,'batch-001.jsonl')).trim().split('\n').map(x=>JSON.parse(x));
const ref=s=>rows.find(r=>r.user===s).ref;
const make=(q,extra={})=>({...draft.lessons[0],quote:q,refs:[ref(q)],status:'明确要求',context:'练习册',scope:'task',rule:q,...extra});
const a={...draft,review:{activity:'资料整理'},lessons:[make(first),make(third)],prompts:[],workflows:[]};
assert.throws(()=>adjudicate(a,new Map(rows.map(r=>[r.ref,r]))),/后续变更/);
a.review.changes=[{ref:ref(second),result:'withdrawn',drop:[1],reason:'用户明确舍弃排法'}];
a.prompts=[{...draft.prompts[0],text:first,basedOn:[1]},{...draft.prompts[0],text:third,basedOn:[2]}];
let n=0;
const render=(d,bad=false)=>cli('render',['--from',source,'--draft',write(file('draft.json'),d),'--out',file('out'+ ++n)],bad);
assert.match(render({...a,workflows:[{...draft.workflows[0],basedOn:[1]}]},true),/待验证/);
assert.match(render({...a,prompts:[{...a.prompts[0],basedOn:[2]}]},true),/已弃用/);
assert.match(render({...a,trial:first},true),/已弃用/);
const result=render(a);
assert.equal(result.active,1);assert.equal(result.held.length,1);assert.equal(result.prompts,1);
assert.ok(!read(path.join(result.dest,'share','给其他AI的提示词.md')).includes(first));
assert.ok(read(path.join(result.dest,'local','项目复盘.md')).includes('withdrawn'));
const invoke=(...args)=>cli('library',args);
const plan=invoke('plan','--from',result.dest);
invoke('apply','--from',result.dest,'--expect',plan.planId);
const db=load(file('central','registry.json')),lesson=db.lessons[0].id;
assert.equal(db.lessons.length,1);
assert.equal(invoke('digest').groups[0].activity,'资料整理');
const revoked=render({...a,review:{...a.review,changes:[{...a.review.changes[0],drop:[1,2]}]}});
assert.deepEqual(revoked.held[1].existingIds,[lesson]);
assert.equal(revoked.prompts,0);
const tooMany={...a,lessons:Array.from({length:7},()=>make(third))};
assert.throws(()=>adjudicate(tooMany,new Map(rows.map(r=>[r.ref,r]))),/extraReason/);
const detail=render({...a,lessons:[make(first),make(third,{detail:true})],prompts:[]});
assert.equal(detail.active,0);
assert.match(render({...a,lessons:[make(first),make(third,{scope:'project'})]},true),/projectReason/);
console.log('OK plain and compressed log dedup, later withdrawal, no exported obsolete prompt, size and scope review');

// A restored registry, with no sessions, original project or old review directories at the new location.
const central2=file('standalone');fs.mkdirSync(central2);
write(config,{output_dir:central2});
write(path.join(central2,'registry.json'),db);
const correction={reason:'改用新的作答区规范',retire:[lesson],
  withdrawals:[{activity:'资料整理',phrases:['按模板留出解题空间']}],
  groups:[{activity:'资料整理',rules:[{from:[lesson],context:'练习册',rule:'留白按题目难度设置。'}],
    prompt:{title:'排版',when:'整理练习册',text:'按难度留白。',check:'逐题检查',except:'原件归档'}}]};
const change=write(file('change.json'),correction),args=['--from',change];
const review=invoke('curate-plan',...args);
assert.deepEqual(fs.readdirSync(central2),['registry.json']);
assert.match(cli('library',['curate-apply',...args,'--expect','wrong'],true),/重新预览/);
const saved=invoke('curate-apply',...args,'--expect',review.planId);
assert.equal(saved.installed,0);assert.equal(saved.after.lessons,1);assert.equal(saved.after.retired,1);
assert.deepEqual(load(path.join(saved.backup,'registry.json')),db);
const digest=invoke('digest','--query','资料整理');
assert.equal(digest.groups.length,1);assert.equal(digest.groups[0].lessons.length,1);
assert.ok(!JSON.stringify(invoke('search','--query','留白')).includes(third));
for(const f of ['经验库.md','精华提示词库.md','当前可用经验.md','个人偏好.md'])assert.ok(!read(path.join(central2,f)).includes(third));
const replay=render(a);assert.equal(replay.active,0);assert.equal(replay.prompts,0);
assert.equal(digestReview(db).length,1);
const many={lessons:Array.from({length:9},(_,i)=>({...db.lessons[0],id:'item'+i,project:i<3?'private':null})),prompts:[]};
many.lessons.at(-1).evidence=[{revision:1,project:'x'},{revision:1,project:'y'}];
const group=digestReview(many)[0];assert.equal(group.total,9);assert.equal(group.lessons.length,5);
assert.equal(group.lessons[0].id,'item8');assert.ok(!group.lessons.some(l=>l.project));
assert.throws(()=>curate(db,{...correction,retire:['Lunknown']}),/inactive/);
console.log('OK library-only curation, preview, stale-plan refusal, backup, retirement and replay protection');

// Two subject archives remain independent. Their current reusable output is one activity.
const courses={format:4,revision:1,prompts:[],lessons:[],skills:[]};
for(const [index,rule] of ['请核对题图下标。','区分原件和回忆稿。','答案紧接每年题目。'].entries()){
  const project=index===1?'subject-b':'subject-a';
  courses.lessons.push({...db.lessons[0],id:'src'+index,scope:'project',project,rule,
    evidence:[{project,event:'req'+index,revision:1,status:'明确要求'}]});
}
courses.prompts.push({id:'old',lessonIds:['src2'],revisions:{src2:1},text:'旧版编排'});
courses.skills.push({name:'legacy-booklet',lessonIds:['src2'],revisions:{src2:1}});
const task='自测卷制作';
const changeSet={reason:'换科目后同样适用，取消之前的编排。',retire:['src0','src1','src2'],
  withdrawals:[{activity:task,phrases:['答案紧接每年题目']}],
  groups:[{activity:task,rules:[{from:['src0','src1'],context:'核对原件',rule:'标明来源类型，并对照题图核实下标。'}],
           prompt:{title:'制作试卷',when:'自测',check:'来源和下标准确',except:'无图时跳过',text:'检查题源和题图下标。'}}]};
const compact=curate(courses,changeSet);
assert.deepEqual(compact.review.impacted,['legacy-booklet']);
assert.deepEqual(compact.review.retiredPrompts,['old']);
const common=compact.db.lessons.at(-1);
assert.equal(common.scope,'task');assert.equal(common.project,null);
assert.deepEqual(common.evidence.map(e=>e.project),['subject-a','subject-b']);
assert.equal(digestReview(compact.db)[0].lessons.length,1);
assert.equal(digestReview(compact.db)[0].prompts.length,1);
assert.equal(courses.lessons[0].active,true);
changeSet.groups[0].prompt.text='新版中也要求答案紧接每年题目。';
assert.throws(()=>curate(courses,changeSet),/withdrawn prompt/);
console.log('OK separate course sources, one transferable activity, retired dependency and withdrawn phrase checks');
