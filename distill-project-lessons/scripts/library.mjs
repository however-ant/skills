import {curate,digestReview,outdated} from './review.mjs';
import {loadCatalog,search,summary,views,materialize} from './catalog.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {parseArgs} from 'node:util';
import {fail} from './common.mjs';
import {settings,skillName,digest,stat,guard,regular,current} from './settings.mjs';

const {values:o,positionals:[action]}=parseArgs({allowPositionals:true,options:{
  query:{type:'string'},config:{type:'string'},from:{type:'string'},name:{type:'string'},expect:{type:'string'},
  'no-install':{type:'boolean'},approve:{type:'string',multiple:true}
}});
const usage='node library.mjs list|search|inspect|digest|plan|apply|curate-plan|curate-apply [--query TEXT] [--config FILE] [--name NAME] [--from RESULT] [--no-install] [--expect PLAN_ID] [--approve PLATFORM:NAME]';
const plain = b => b.toString('utf8');
const value = v => Buffer.from(JSON.stringify(v,null,2)+'\n');
const infoFile='local/发布清单.private.json';
const reports=['local/项目复盘.md','local/关键原话.md','local/证据对照.private.json','share/给其他AI的提示词.md','share/经验手册.md'];
const runPattern=/^\d{8}T\d{9}Z-[a-f0-9]{8}$/;
const projectPattern=/^[\p{L}\p{N}_-]{1,45}-[a-f0-9]{10}$/u;
const version = revision=>'1.'+revision;
const print = v=>console.log(JSON.stringify(v,null,2));
const maybeHash=b=>b===null?null:digest(b);

function mkdir(p){
  guard(p);
  fs.mkdirSync(p,{recursive:true,mode:0o700});
  guard(p);
}
function folders(dir){
  guard(dir);
  if(!stat(dir))return [];
  return fs.readdirSync(dir,{withFileTypes:true}).filter(e=>e.isDirectory()&&!e.isSymbolicLink()).map(e=>e.name).sort();
}
function read(p){
  const b=regular(p);
  if(!b)fail('缺少必需文件 '+p);
  return b;
}
function inventory(cfg,name){
  const library=path.join(cfg.root,'skills');
  const {db}=loadCatalog(cfg.root);
  const result={...cfg,catalog:summary(db),library:[],installed:{},syncStatus:{}};
  if(name){
    skillName(name);
    result.identity=db.skills.find(s=>s.name===name);
    result.library=current(cfg.root,name);
    if(result.library)result.library.version=version(result.library.revision);
  }else{
    for(const key of folders(library)){
      try{
        const base=current(cfg.root,key);
        const meta=db.skills.find(s=>s.name===key);
        result.library.push({name:key,id:meta?.id,type:meta?.type,purpose:meta?.purpose,project:meta?.project,version:version(base.revision),description:meta?.description?.slice(0,240)});
      }catch(e){result.library.push({name:key,warning:e.message})}
    }
  }
  for(const [k,root] of Object.entries(cfg.targets)){
    try{
      const status=result.syncStatus[k]={};
      function report(n,managed){
        try{
          const file=regular(path.join(root,n,'SKILL.md'));
          status[n]=!file?'not-installed':!managed?'unmanaged':digest(file)===managed.hash?'synced':managed.previous.includes(digest(file))?'older-version':'modified-or-unmanaged';
        }catch{status[n]='unreadable'}
      }
      if(!name){
        result.installed[k]=folders(root).filter(n=>!n.startsWith('.')&&n!=='distill-project-lessons'&&fs.existsSync(path.join(root,n,'SKILL.md')));
        for(const n of result.installed[k])status[n]='unmanaged';
        for(const row of result.library)if(!row.warning)report(row.name,current(cfg.root,row.name));
      }else{
        report(name,result.library);
        const b=regular(path.join(root,name,'SKILL.md'));
        result.installed[k]=b?{hash:digest(b),content:plain(b).slice(0,32000),truncated:b.length>32000}:null;
      }
    }catch(e){result.installed[k]={warning:e.message}}
  }
  return result;
}

// Never import arbitrary files from a result directory or install scripts from it.
function capture(dir,cfg){
  const meta=read(path.join(dir,infoFile)), manifest=JSON.parse(plain(meta));
  const {id,projectKey,candidates,files}=manifest;
  if(![1,4].includes(manifest.format)||!runPattern.test(id)||!projectPattern.test(projectKey)||!Array.isArray(candidates))
    fail('无效的复盘清单，请重新渲染。');
  if(!cfg.multiple&&candidates.filter(c=>!c.refresh).length>1)fail('配置仅允许一个技能。');
  const items=new Map([[infoFile,meta]]);
  function add(file,hash){
    const b=read(path.join(dir,file));
    if(hash!==digest(b))fail('复盘文件发生变化，请重新渲染 '+file);
    items.set(file,b);return plain(b);
  }
  for(const f of reports)add(f,files[f]);
  const patch=manifest.format===4?JSON.parse(add('local/知识变更.private.json',files['local/知识变更.private.json'])):null;
  const workflows=new Map();
  for(const w of candidates){
    const name=skillName(w.name);
    if(workflows.has(name))fail('存在重复的技能名。');
    const content=add('share/'+name+'/SKILL.md',w.hash);
    if(!content.startsWith('---\nname: '+name+'\ndescription: "')||!/^---\nname: [a-z0-9-]+\ndescription: "[^\n]+"\n---\n\n[\s\S]+$/.test(content))
      fail('待安装文件头无效 '+name);
    if(patch&&(w.identity?.name!==name||!/^S[0-9a-f]{16}$/.test(w.identity.id)))fail('Invalid identity.');
    workflows.set(name,{...w,content});
  }
  return {patch,manifest,items,workflows,identity:digest(meta),dest:path.join(cfg.root,'projects',projectKey,id)};
}
function delta(oldText,newText){
  const lines=t=>new Set(t.split(/\r?\n/).map(x=>x.trim()).filter(Boolean));
  const a=lines(oldText),b=lines(newText);
  return {added:[...b].filter(x=>!a.has(x)),removed:[...a].filter(x=>!b.has(x))};
}
function strategy(base,w){
  if(base?.hash===w.hash)return {action:'unchanged'};
  if(w.conflict)return {action:'conflict',reason:w.conflict};
  if(w.mode==='extend'){
    if(!base||w.baseHash!==base.hash||!w.content.startsWith(base.content.trimEnd()+'\n'))
      return {action:'stale',reason:'当前基线已经变化，请重新读取并渲染增量。'};
    return {action:'extend'};
  }
  if(!base)return {action:'create'};
  return {action:'conflict',reason:'全文修改可能改变已有规则，请检查差异或改用增量模式。'};
}
function platformPlan(root,name,w,base){
  const dir=path.join(root,name),file=path.join(dir,'SKILL.md');
  try{
    const old=regular(file),hash=maybeHash(old);
    if(hash===w.hash)return {action:'unchanged',hash};
    if(!old&&!stat(dir))return {action:'install',hash};
    if(!old)return {action:'blocked',reason:'同名目录缺少 SKILL.md，已保护。'};
    if(old.length>160000)return {action:'blocked',reason:'已有文件过大，请手动处理。'};
    const known=base&&(base.hash===hash||base.previous.includes(hash));
    if(known)return {action:'update',hash};
    return {action:'conflict',hash,reason:'已有同名技能未由本库管理，或包含手动修改。',diff:delta(plain(old),w.content)};
  }catch(e){return {action:'blocked',reason:e.message}}
}
function preview(cfg,snapshot){
  const plan={root:cfg.root,targets:cfg.targets,skipped:cfg.skipped,on_conflict:cfg.conflict,
    archive:snapshot.dest,manifest:snapshot.identity,skills:[]};
  const {db,base}=loadCatalog(cfg.root),patch=snapshot.patch;
  plan.catalogBase=base;
  if(patch){
    if(patch.base!==base&&db.latest!==snapshot.identity)fail('经验库已变化，请按当前版本重新渲染，再预览。');
    plan.knowledge={lessons:patch.lessons.map(l=>({id:l.id,scope:l.scope,context:l.context,rule:l.rule,
      active:l.active,once:l.once,action:db.lessons.some(x=>x.id===l.id)?'reuse':'new'})),
      prompts:patch.prompts.map(p=>p.id),held:patch.held,revisions:db.latest===snapshot.identity?[]:patch.revisions};
  }
  for(const [name,w] of snapshot.workflows){
    const base=current(cfg.root,name);
    if(!patch&&base?.identity&&outdated(base.identity,db))fail('旧技能已过期，不能从旧快照安装。');
    if(base?.identity&&!patch&&base.hash!==w.hash)fail('已有新版技能，请用 format 4 更新。');
    const decision=strategy(base,w);
    const revision=base?base.revision+(decision.action==='unchanged'?0:1):0;
    const entry={name,id:w.identity?.id,alias:w.identity?.aliases,scope:w.identity?.project,oldHash:base?.hash||null,newHash:w.hash,version:version(revision),
      library:decision,targets:{}};
    if(base&&base.hash!==w.hash)entry.diff=delta(base.content,w.content);
    for(const [k,dir] of Object.entries(cfg.targets))
      entry.targets[k]=(w.identity?.project||base?.identity?.project)?{action:'local-only',reason:'仅限来源项目'}:platformPlan(dir,name,w,base);
    plan.skills.push(entry);
  }
  const conflicts=(plan.knowledge?.revisions||[]).map(r=>'lesson:'+r.id);
  for(const e of plan.skills){
    for(const [k,d] of Object.entries({library:e.library,...e.targets}))
      if(d.action==='conflict')conflicts.push(k+':'+e.name);
  }
  plan.conflicts=conflicts;
  plan.planId=digest(JSON.stringify(plan));
  return plan;
}

// Write new material first. Replace only the exact revision that was inspected.
function atomic(file,bytes,expected=null){
  const dir=path.dirname(file);mkdir(dir);
  const temp=path.join(dir,'.lessons-'+randomUUID()+'.tmp');
  fs.writeFileSync(temp,bytes,{flag:'wx',mode:0o600});
  try{
    if(maybeHash(regular(file))!==expected)fail('目标在检查后发生变化，停止覆盖 '+file);
    if(expected===null)fs.copyFileSync(temp,file,fs.constants.COPYFILE_EXCL);
    else fs.renameSync(temp,file);
    if(!read(file).equals(bytes))fail('写入核验失败 '+file);
  }finally{if(fs.existsSync(temp))fs.unlinkSync(temp)}
}
function ensure(file,bytes){
  const old=regular(file);
  if(!old)atomic(file,bytes);
  else if(!old.equals(bytes))fail('归档已有不同内容，保留原文件 '+file);
}
function backup(cfg,run,name,k,bytes){
  const dest=path.join(cfg.root,'backups',run,name,k,'SKILL.md');
  ensure(dest,bytes);
  return dest;
}
function archive(cfg,snap){
  for(const [f,b] of snap.items)if(f!==infoFile)ensure(path.join(snap.dest,f),b);
  ensure(path.join(snap.dest,infoFile),snap.items.get(infoFile));
}
function rebuildIndex(cfg){
  const lines=['# 项目复盘索引','','按项目归档，日期采用 UTC。请勿对外分享 local 下的内容。'];
  if(stat(path.join(cfg.root,'registry.json')))lines.push('','[当前可用经验](当前可用经验.md) · [个人偏好](个人偏好.md) · [精华提示词库](精华提示词库.md) · [经验库](经验库.md) · [技能注册表](registry.json)');
  const stale=new Set(summary(loadCatalog(cfg.root).db).staleSkills);
  const central=path.join(cfg.root,'skills');
  const names=folders(central);
  if(names.length)lines.push('','## 当前技能','');
  for(const n of names){
    if(stale.has(n)){lines.push('- '+n+' · 关联规则已变，停止复用并核查已安装的副本。');continue}
    try{const latest=current(cfg.root,n);if(latest)lines.push('- ['+n+'](skills/'+n+'/SKILL.md) · v'+version(latest.revision));}catch{lines.push('- 有一项版本记录异常，请检查 list。')}
  }
  lines.push('','## 历史快照','','下方保留当时的判断，可能已撤回。日常复用请先看当前可用经验。');
  const dir=path.join(cfg.root,'projects');
  for(const project of folders(dir).filter(x=>projectPattern.test(x))){
    lines.push('','## '+project,'');
    for(const id of folders(path.join(dir,project)).filter(x=>runPattern.test(x)).reverse()){
      const ref='projects/'+project+'/'+id+'/';
      if(!stat(path.join(cfg.root,ref,infoFile)))continue;
      const rawTitle=plain(regular(path.join(cfg.root,ref,'local','项目复盘.md'))||Buffer.alloc(0)).split('\n')[0];
      const title=rawTitle.replace(/^# +/,'').replace(/[<>\[\]()!*_\x60\\]/g,' ').slice(0,100).trim();
      const date=id.slice(0,4)+'-'+id.slice(4,6)+'-'+id.slice(6,8)+' '+id.slice(9,11)+':'+id.slice(11,13)+':'+id.slice(13,15);
      lines.push('- '+date+'　'+title+'　[项目复盘]('+ref+'local/项目复盘.md) · [提示词]('+ref+'share/给其他AI的提示词.md) · [经验手册]('+ref+'share/经验手册.md)');
    }
  }
  const index=path.join(cfg.root,'索引.md'),old=regular(index),next=Buffer.from(lines.join('\n')+'\n');
  if(old&&!plain(old).startsWith('# 项目复盘索引\n'))fail('索引位置已有其他文件，未覆盖。');
  if(!old?.equals(next))atomic(index,next,maybeHash(old));
}

function commitLibrary(cfg,run,e,w,snap){
  const name=e.name,base=current(cfg.root,name),dir=path.join(cfg.root,'skills',name);
  if((base?.hash||null)!==e.oldHash)fail('经验库内容有变，重新检查后再发布。');
  const md=path.join(dir,'SKILL.md'),state=path.join(dir,'state.json');
  const oldState=regular(state);
  const info={identity:w.identity,hash:w.hash,revision:base?base.revision+1:0,
    previous:base?[...new Set([...base.previous,base.hash])]:[],
    source:snap.manifest.projectKey+'/'+snap.manifest.id};
  let saved=null;
  if(base){
    saved=backup(cfg,run,name,'library',Buffer.from(base.content));
    ensure(path.join(path.dirname(saved),'state.json'),oldState);
  }
  atomic(md,Buffer.from(w.content),e.oldHash);
  try{atomic(state,value(info),maybeHash(oldState))}
  catch(err){
    if(base)atomic(md,Buffer.from(base.content),w.hash);
    else if(maybeHash(regular(md))===w.hash)fs.unlinkSync(md);
    throw err;
  }
  return saved;
}
function saveCatalog(cfg,snap,run,final){
  const {db,bytes,file}=loadCatalog(cfg.root);
  if(!snap.patch&&!bytes)return;
  if(snap.patch)materialize(db,snap.patch);
  db.latest=snap.identity;
  if(!bytes||!value(db).equals(bytes)){
    db.revision++;
    if(bytes)ensure(path.join(cfg.root,'backups',run,final?'published':'before','registry.json'),bytes);
    atomic(file,value(db),maybeHash(bytes));
  }
  if(final)writeViews(cfg,db);
  return summary(db);
}
function writeViews(cfg,db){
  for(const [name,parts] of Object.entries(views(db))){
    const p=path.join(cfg.root,name),old=regular(p),next=Buffer.from(parts.join('\n\n')+'\n');
    if(old&&!plain(old).startsWith(parts[0]+'\n'))fail('保留经验库中的非受管文件 '+p);
    if(!old?.equals(next))atomic(p,next,maybeHash(old));
  }
}
function apply(cfg,snap,plan,approved){
  const run=snap.manifest.id+'-'+randomUUID().slice(0,8);
  const result={archive:snap.dest,index:path.join(cfg.root,'索引.md'),skipped:cfg.skipped,skills:[],pending:[],errors:[]};
  const allowed=(name,k,d)=>{
    if(d.action==='conflict'&&!approved.has(k+':'+name)){
      if(cfg.conflict==='ask')result.pending.push(k+':'+name);
      return false;
    }
    return true;
  };
  for(const change of plan.knowledge?.revisions||[]){
    if(!approved.has('lesson:'+change.id))fail('经验修订需要明确确认，未写入。请移除修订或按计划逐项确认。');
  }
  archive(cfg,snap);
  saveCatalog(cfg,snap,run,false);
  for(const e of plan.skills){
    const name=e.name,w=snap.workflows.get(name),record={name,targets:{},backups:[]};
    result.skills.push(record);
    if(e.library.action==='stale'||!allowed(name,'library',e.library)){
      record.library='skipped';record.reason=e.library.reason;
      if(e.library.action==='stale')result.errors.push(name+' 版本过期');
      continue;
    }
    if(e.library.action!=='unchanged'){
      const file=commitLibrary(cfg,run,e,w,snap);
      if(file)record.backups.push(file);
    }
    if(e.library.action==='unchanged'&&w.identity){
      const state=path.join(cfg.root,'skills',name,'state.json'),old=read(state),info=JSON.parse(plain(old));
      if(JSON.stringify(w.identity)!==JSON.stringify(info.identity)){
        if(info.hash!==w.hash)fail('Skill changed before registry update.');
        const saved=backup(cfg,run,name,'library',read(path.join(cfg.root,'skills',name,'SKILL.md')));
        ensure(path.join(path.dirname(saved),'state.json'),old);
        record.backups.push(saved);
        atomic(state,value({...info,identity:w.identity}),digest(old));
      }
    }
    record.library=e.library.action==='conflict'?'approved-update':e.library.action;
    record.version=e.version;
    for(const [k,d] of Object.entries(e.targets)){
      if(d.action==='local-only'){record.targets[k]='local-only';continue}
      if(d.action==='blocked'||!allowed(name,k,d)){
        record.targets[k]='skipped: '+d.reason;
        if(d.action==='blocked')result.errors.push(k+' / '+name+' '+d.reason);
        continue;
      }
      if(d.action==='unchanged'){record.targets[k]='unchanged';continue}
      try{
        const file=path.join(cfg.targets[k],name,'SKILL.md');
        if(d.hash){
          const old=read(file);
          if(digest(old)!==d.hash)fail('目标已改变，请重新预览。');
          record.backups.push(backup(cfg,run,name,k,old));
        }
        atomic(file,Buffer.from(w.content),d.hash);
        record.targets[k]=d.action==='conflict'?'approved-update':d.action;
      }catch(err){record.targets[k]='error';result.errors.push(k+' / '+name+' '+err.message)}
    }
  }
  result.catalog=saveCatalog(cfg,snap,run,true);
  rebuildIndex(cfg);
  const receipt=path.join(snap.dest,'local','发布记录-'+run.slice(-8)+'.private.json');
  atomic(receipt,value(result));
  result.receipt=receipt;
  if(result.errors.length)process.exitCode=2;
  return result;
}
// This path never accesses projects, chat logs or platform copies.
function curateLibrary(cfg){
  const file=path.resolve(o.from);
  function compute(){
    const {db,bytes,base,file:registry}=loadCatalog(cfg.root);
    if(!bytes)fail('没有可整理的本地经验库。');
    const source=read(file),{db:next,review}=curate(db,JSON.parse(plain(source).replace(/^\uFEFF/,'')));
    const planId=digest(JSON.stringify([cfg.root,base,digest(bytes),digest(source)]));
    return {plan:{...review,before:summary(db),after:summary(next),planId},next,bytes,registry};
  }
  if(action==='curate-plan')return print(compute().plan);
  const lock=path.join(cfg.root,'.publish.lock');
  if(!o.expect)fail('先检查整理计划。');
  fs.writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600});
  try{
    const {plan,next,bytes,registry}=compute();
    if(plan.planId!==o.expect)fail('整理计划已变化，请重新预览。');
    const backup=path.join(cfg.root,'backups','curation-'+randomUUID());
    const files=['registry.json','索引.md',...Object.keys(views(next))];
    const saved=new Map();
    for(const f of files){
      const dest=path.join(cfg.root,f),old=regular(dest);
      if(f!=='registry.json'&&old&&!plain(old).startsWith(f==='索引.md'?'# 项目复盘索引\n':views(next)[f][0]+'\n'))
        fail('已有非受管文件 '+f);
      if(old)ensure(path.join(backup,f),old);
      saved.set(dest,old);
    }
    ensure(path.join(backup,'plan.private.json'),value(plan));
    let changed=false;
    try{
      atomic(registry,value(next),digest(bytes));changed=true;
      writeViews(cfg,next);rebuildIndex(cfg);
      if(!read(registry).equals(value(next)))fail('写入未通过验证。');
    }catch(e){
      if(changed)for(const [p,old] of saved)if(old&&!old.equals(read(p)))atomic(p,old,digest(read(p)));
      throw e;
    }
    print({backup,after:plan.after,impacted:plan.impacted,installed:0});
  }finally{fs.unlinkSync(lock)}
}
function run(){
  const maintenance=['digest','curate-plan','curate-apply'].includes(action);
  const cfg=settings(o.config,maintenance||o['no-install']);
  if(action==='digest'){
    const {db}=loadCatalog(cfg.root);
    return print({catalog:summary(db),groups:digestReview(db,o.query),withdrawals:db.withdrawals||[]});
  }
  if(maintenance&&o.from)return curateLibrary(cfg);
  if(action==='search'&&o.query?.trim())return print(search(loadCatalog(cfg.root).db,o.query));
  if(action==='list')return print(inventory(cfg));
  if(action==='inspect'&&o.name)return print(inventory(cfg,o.name));
  if(!['plan','apply'].includes(action)||!o.from)fail(usage);
  const src=path.resolve(o.from);
  const snap=capture(src,cfg),plan=preview(cfg,snap);
  if(action==='plan')return print(plan);
  if(!o.expect||o.expect!==plan.planId)fail('请先预览，目标或内容有变化时需重新 plan。');
  const approved=new Set(o.approve||[]);
  for(const id of approved){
    if(cfg.conflict!=='ask'||!plan.conflicts.includes(id))fail('仅可确认本次计划列出的冲突。');
  }
  mkdir(cfg.root);
  const lock=path.join(cfg.root,'.publish.lock');
  try{fs.writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600})}
  catch{fail('经验库不可写或已有发布任务，请检查 '+lock)}
  try{
    // Re-read after acquiring the lock. A concurrent run cannot silently win.
    const after=preview(cfg,snap);
    if(after.planId!==plan.planId)fail('经验库已更新，请再次预览。');
    print(apply(cfg,snap,after,approved));
  }finally{fs.unlinkSync(lock)}
}
try{run()}catch(e){console.error(e.message);process.exitCode=1}
