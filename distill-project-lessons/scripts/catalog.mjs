import {adjudicate,usable,outdated,digestReview,withdrawn} from './review.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fail} from './common.mjs';
import {regular,guard,stat,digest,current,skillName} from './settings.mjs';

const unique=a=>[...new Set(a)];
const token=(tag,s)=>tag+digest(s).slice(0,16);
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/^\s*[-*]\s+/gm,'').replace(/\s+/g,' ').replace(/(?<=\p{Script=Han}) (?=\p{Script=Han})/gu,'').trim().replace(/[.!。！]$/,'');
const opposite=s=>/(?:不[要可得允使应能]|禁止|杜绝|避免|严禁|拒绝|不能|不可|无需|别用|不得|\b(?:no|never|not|avoid|without|forbid|disallow|don't)\b)/i.test(s);
const types=['preference','constraint','prompt','workflow'];
const scopes=['personal','task','domain','stack','project'];
const verified=['用户确认','检查通过','成品可见','明确要求'];
const byId=(rows,id)=>rows.find(x=>x.id===id);
const single=(v,label,validate)=>{
  const s=validate(v,label);
  if(s.length>512||/[\r\n]/.test(s))fail(label+' needs a single line of at most 512 characters.');
  return s;
};
function list(v,label,validate){
  if(v===undefined)return [];
  if(!Array.isArray(v)||v.length>64)fail('Invalid '+label);
  return unique(v.map(t=>single(t,label,validate)));
}
function grams(s){
  const chunks=norm(s).match(/[\p{Script=Han}]+|[\p{L}\p{N}]+/gu)||[];
  return new Set(chunks.flatMap(t=>/\p{Script=Han}/u.test(t)&&t.length>1?
    Array.from({length:t.length-1},(_,i)=>t.slice(i,i+2)):[t]));
}
export function score(a,b){
  const x=grams(a),y=grams(b);
  return [...x].filter(t=>y.has(t)).length*2/(x.size+y.size||1);
}
export function search(db,query){
  function rank(rows,parts){
    return rows.map(x=>{
      const fields=parts(x).filter(Boolean);
      const s=Math.max(0,...fields.map(f=>norm(f).includes(norm(query))?1:score(query,f)));
      return {score:+s.toFixed(3),...x};
    }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,20);
  }
  return {
    lessons:rank(db.lessons.filter(usable).map(({evidence,history,...l})=>({...l,...stats(l,evidence)})),l=>[l.id,l.activity,l.rule,l.context,...l.tags,...l.variants]),
    prompts:rank(db.prompts.filter(p=>!p.retired&&!stale(p,db)).map(p=>({...p,stale:stale(p,db)})),p=>[p.id,p.activity,p.title,p.when,p.text,...p.lessonIds]),
    skills:rank(db.skills.filter(s=>!stale(s,db)).map(s=>({...s,stale:stale(s,db)})),s=>[s.id,s.name,s.displayName,s.purpose,s.when,s.description,...s.aliases,...s.tags,...s.lessonIds])
  };
}
function stats(l,rows){
  return {sources:unique(rows.map(e=>e.event)).length,projects:unique(rows.map(e=>e.project)).length,
    verifiedProjects:unique(rows.filter(e=>e.revision===l.revision&&['检查通过','用户确认','成品可见'].includes(e.status)).map(e=>e.project)).length};
}
const stale=outdated;
export function summary(db){
  return {revision:db.revision,lessons:db.lessons.filter(usable).length,historyEntries:db.lessons.length,retired:db.lessons.filter(l=>l.retired).length,prompts:db.prompts.filter(p=>!p.retired&&!stale(p,db)).length,skills:db.skills.length,
    staleSkills:db.skills.filter(x=>stale(x,db)).map(x=>x.name),
    stalePrompts:db.prompts.filter(x=>!x.retired&&stale(x,db)).map(x=>x.id)};
}
const blank=()=>({format:4,revision:0,lessons:[],prompts:[],skills:[]});
function legacy(name,base){
  const raw=base.content.split('\n')[2].slice(13);
  const description=raw.startsWith('"')?JSON.parse(raw):raw;
  return {id:token('S',name),name,displayName:name,description,purpose:description,when:description,
    aliases:[],tags:[],type:'workflow',lessonIds:[],revisions:{},legacy:true};
}

// The per-skill state is authoritative after an interrupted publication. Old skills are indexed lazily.
export function loadCatalog(root){
  const file=path.join(root,'registry.json'),bytes=regular(file);
  const db=bytes?JSON.parse(bytes.toString()):blank();
  if(db.format!==4||!Number.isSafeInteger(db.revision)||!['lessons','prompts','skills'].every(k=>Array.isArray(db[k])))
    fail('Unrecognized registry.json. Restore the matching backup or choose a new library.');
  const dir=guard(path.join(root,'skills')),actual=[];
  if(stat(dir))for(const ent of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
    if(!ent.isDirectory()||ent.isSymbolicLink())continue;
    const name=ent.name;
    if(!stat(path.join(dir,name,'state.json')))continue;
    const base=current(root,name),meta=base?.identity||legacy(name,base);
    if(meta.name!==name||!/^S[0-9a-f]{16}$/.test(meta.id))fail('Invalid skill state '+name);
    actual.push({...meta,hash:base.hash,version:'1.'+base.revision});
  }
  db.skills=actual;
  return {db,bytes,file,base:digest(JSON.stringify(db))};
}
const boundary=l=>[l.scope,norm(l.context),l.project||'',l.once?l.event:''].join('|');
const idsOf=rows=>unique(rows.map(x=>x.id));
const versions=rows=>Object.fromEntries(rows.map(l=>[l.id,l.revision]));
function labels(x){return [x.name,x.displayName,...x.aliases].map(norm)}
function bodyOf(text){return text.split('\n').slice(5).join('\n').trim()}
function renderSkill(meta,rows,portable){
  const rules=rows.map(l=>'- '+l.context+' · '+l.rule);
  const content=[meta.intro,rules.join('\n')].filter(Boolean).join('\n\n');
  if(!content||content.length>30000)fail('Empty or oversized skill.');
  return '---\nname: '+skillName(meta.name)+'\ndescription: '+JSON.stringify(portable(meta.description,'description'))+'\n---\n\n'+portable(content,'skill')+'\n';
}
function checkRules(rows,project){
  for(const l of rows){
    if(!l||l.once||!l.active||l.project&&l.project!==project)fail('待验证、仅限本次或其他项目的经验不能编入技能。');
  }
}

// All proposals are computed against one frozen catalog, then checked again by plan/apply.
export function prepare(cfg,project,run,draft,refs,portable){
  const {db,base}=loadCatalog(cfg.root);
  const review=adjudicate(draft,refs),activity=review.activity;
  const patch={base,activity,changes:review.changes,lessons:[],prompts:[],revisions:[],held:[]};
  const text=(s,k)=>single(s,k,portable);
  const array=(v,k)=>list(v,k,portable);
  const resolved=[],generated=[],proposed=new Set(),excluded=new Set();
  const invalid=content=>withdrawn(db,activity,content)||[...review.rejected.keys()].some(n=>{
    const old=norm(draft.lessons[n-1].rule);
    return old.length>=4&&norm(content).includes(old);
  });
  for(const [i,x] of draft.lessons.entries()){
    if(!scopes.includes(x.scope)||typeof (x.once??false)!=='boolean')fail('Expected personal, task, domain, stack or project. Use project with once for one-off requirements.');
    if(x.once&&x.scope!=='project')fail('仅限本次的要求必须归入 project。');
    if(!x.once&&!x.distinct&&/(?:仅限本次|仅这次|只限这次|这次(?:报告|任务)?只|仅本次|this (?:time|run|report) only|only (?:for )?this (?:time|run|report))/i.test(x.quote||''))
      fail('这条原话可能仅限本次，请使用 project 和 once，或用 distinct 说明长期依据。');
    if(x.status==='明确要求'&&(!x.quote||['技术排障','技术经验','工具环境','失败纠偏'].includes(x.kind)))
      fail('明确要求只适用于有原话的用户偏好或约束，技术结论另行核验。');
    const context=text(x.context,'context'),rule=text(x.rule,'rule');
    const events=unique(x.refs.map(ref=>refs.get(ref).event||ref));
    const identity={scope:x.scope,context,project:x.scope==='project'?project:null,once:!!x.once,event:x.once?events[0]:null};
    const cause=review.rejected.get(i+1)||(x.detail?'仅保留为本次记录':'');
    const archived=db.lessons.some(l=>l.retired&&(!l.project||l.project===project)&&
      [l.rule,...l.variants].some(r=>norm(r)===norm(rule)));
    if(cause||archived||invalid(context+' '+rule)){
      const existingIds=x.detail?[]:db.lessons.filter(l=>usable(l)&&(!l.project||l.project===project)&&
        (x.sameAs===l.id||x.revise===l.id||[l.rule,...l.variants].some(r=>norm(r)===norm(rule)))).map(l=>l.id);
      existingIds.forEach(k=>excluded.add(k));
      patch.held.push({number:i+1,existingIds,reason:cause||'已撤回或合并，禁止从旧记录重新启用'});resolved.push(null);continue;
    }
    const candidates=db.lessons.filter(l=>!l.retired&&boundary(l)===boundary(identity));
    const exact=candidates.find(l=>[l.rule,...l.variants].some(v=>norm(v)===norm(rule)));
    const requested=x.sameAs||x.revise;
    if(x.sameAs&&x.revise)fail('Choose sameAs or revise.');
    let l=requested?byId(candidates,requested):exact;
    if(requested&&(!l||exact&&exact.id!==requested))fail('经验 ID 不存在、作用范围不同或与已有条目冲突。');
    if(x.conflict){
      patch.held.push({number:i+1,reason:text(x.conflict,'conflict')});resolved.push(null);continue;
    }
    const active=verified.includes(x.status);
    if(x.status==='失败'||(!active&&l?.active)){
      patch.held.push({number:i+1,reason:x.status});resolved.push(null);continue;
    }
    if(x.sameAs&&norm(l.rule)!==norm(rule)&&JSON.stringify(l.rule.match(/\d+(?:\.\d+)?/g))!==JSON.stringify(rule.match(/\d+(?:\.\d+)?/g)))
      fail('数值不同，请核对是否需要独立规则或标记 conflict。');
    if(x.sameAs&&opposite(l.rule)!==opposite(rule))fail('规则方向不同，请复核或标记 conflict。');
    if(!l){
      const core=s=>s.replace(/禁止|不得|不准|不要|允许|必须|严禁|不可|不能|避免|需要|\b(never|not|avoid|must|allow|forbid)\b/gi,'').trim();
      const near=candidates.find(y=>!y.once&&(score(y.rule,rule)>=0.72||
        (opposite(y.rule)!==opposite(rule)&&norm(core(y.rule))===norm(core(rule)))));
      if(near&&!x.distinct)fail('相近经验 '+near.id+'，请核对 sameAs、distinct 或 conflict。');
      const id=token('L',JSON.stringify([boundary(identity),norm(rule)]));
      if(byId(db.lessons,id))fail('该规则曾有不同版本，请先检查变更历史。');
      l={id,...identity,kind:x.kind,rule,active,revision:1,tags:[],variants:[],evidence:[],history:[]};
      if(x.distinct)l.distinct=text(x.distinct,'distinct');
      db.lessons.push(l);
    }else if(x.revise&&norm(rule)!==norm(l.rule)){
      if(!active||l.once||proposed.has(l.id))fail('无法修订此条经验，请单独核实。');
      patch.revisions.push({id:l.id,old:l.rule,rule,reason:text(x.reason,'reason')});
      l.history.push({revision:l.revision,rule:l.rule,variants:l.variants});
      l.rule=rule;l.revision++;l.variants=[];l.active=true;
    }else if(!exact){
      text(x.reason,'sameAs reason');
      l.variants=unique([...l.variants,rule]);
    }
    if(activity&&!l.activity)l.activity=activity;
    l.active||=active;
    l.tags=unique([...l.tags,...array(x.tags,'tags')]);
    for(const ref of unique(x.refs)){
      const row=refs.get(ref),event=row.event||ref;
      if(!l.evidence.some(e=>e.event===event&&e.project===project&&e.revision===l.revision&&e.status===x.status))
        l.evidence.push({project,run,ref,event,at:row.at||row.day,family:row.family,status:x.status,revision:l.revision,projectReason:x.projectReason});
    }
    if(!proposed.has(l.id))patch.lessons.push(l);
    proposed.add(l.id);resolved.push(l);
  }
  if(invalid([draft.trial,draft.counterexample].join(' ')))fail('试用示例中有已弃用要求。');
  if([...excluded].some(k=>proposed.has(k)))fail('同一经验同时被引用和排除，请核实最终要求。');
  const rowsFor=w=>w.basedOn.map(n=>resolved[n-1]);
  const allowed=rows=>rows.every(l=>l?.active&&!l.once);
  for(const p of draft.prompts){
    const rows=rowsFor(p);
    if(!allowed(rows))continue;
    if(invalid([p.title,p.when,p.text,p.check,p.except,p.method,p.risk,p.inputs].join(' ')))fail('提示词含已弃用要求，请删除该内容。');
    const key=rows.find(l=>l.project)?.project||null;
    const exactId=token('P',JSON.stringify([key,norm(p.when),norm(p.text),norm(p.except)]));
    const id=p.sameAs||exactId;
    const old=byId(db.prompts,id);
    if(old?.lessonIds.some(k=>excluded.has(k)))fail('提示词仍关联本次排除的经验，请先核对旧库。');
    if(old?.retired)fail('该提示词已停用，请重新提炼。');
    if(p.sameAs){
      if(!old||old.project!==key||stale(old,db)||old.lessonIds.slice().sort().join()!==idsOf(rows).sort().join())
        fail('提示词范围、来源或有效性不符，请新建或核对同义条目。');
      text(p.reason,'prompt.sameAs reason');
      patch.prompts.push(old);continue;
    }
    const links=unique([...(old?.lessonIds||[]),...idsOf(rows)]).map(n=>byId(db.lessons,n));
    if(old&&stale(old,db)&&old.lessonIds.some(n=>!idsOf(rows).includes(n)))continue;
    const prompt={id,activity:activity||old?.activity,project:key,lessonIds:idsOf(links),revisions:versions(links)};
    for(const k of ['title','when','text','check','except','inputs'])if(p[k])prompt[k]=portable(p[k],k);
    patch.prompts.push(prompt);
  }
  function build(meta,rows,prior,conflict=''){
    checkRules(rows,meta.project);
    meta.lessonIds=idsOf(rows);meta.revisions=versions(rows);
    const content=renderSkill(meta,rows,portable);
    if(rows.some(l=>excluded.has(l.id))||invalid(content)||withdrawn(db,meta.activity||activity,content))fail('技能中有已弃用的要求。');
    if(generated.some(g=>g.name===meta.name))fail('同一技能请先合并为一个提案 '+meta.name);
    const priorFile=prior&&current(cfg.root,prior.name);
    const mode=priorFile&&content.startsWith(priorFile.content.trimEnd()+'\n')?'extend':'full';
    generated.push({name:meta.name,mode,content,baseHash:priorFile?.hash||null,identity:meta,conflict});
  }
  for(const w of draft.workflows||[]){
    if(w.additions||w.baseHash)fail('v4 uses basedOn and include, not baseHash/additions.');
    const name=skillName(w.name),type=w.type||'prompt';
    if(!types.includes(type))fail('Invalid skill type.');
    const rows=rowsFor(w);
    for(const id of array(w.include,'include'))rows.push(byId(db.lessons,id));
    checkRules(rows,project);
    const description=portable(w.description,'description');
    if(description.length>800||/[\n<>]/.test(description))fail('Invalid description.');
    const newMeta={name,type,activity,displayName:text(w.displayName||name,'displayName'),description,
      purpose:text(w.purpose||description,'purpose'),when:text(w.when||description,'when'),
      aliases:array(w.aliases,'aliases'),tags:array(w.tags,'tags'),intro:w.body?portable(w.body,'body'):'',
      project:rows.some(l=>l.project)?project:null};
    const body=bodyOf(renderSkill(newMeta,rows,portable));
    const matches=db.skills.filter(s=>s.project===newMeta.project||(!s.project&&!newMeta.project)).filter(s=>
      labels(s).some(a=>labels(newMeta).includes(a))||norm(bodyOf(current(cfg.root,s.name).content))===norm(body)||
      norm(s.purpose)===norm(newMeta.purpose)&&norm(s.when)===norm(newMeta.when));
    const prior=w.sameAs?byId(db.skills,w.sameAs):matches[0];
    if(prior&&!w.sameAs&&!prior.legacy&&norm(bodyOf(current(cfg.root,prior.name).content))!==norm(body)&&
       (norm(prior.purpose)!==norm(newMeta.purpose)||norm(prior.when)!==norm(newMeta.when)))
      fail('同名或相同别名但用途有差异。确认同一技能请填写 sameAs '+prior.id+'，否则改用不同名称。');
    if((w.sameAs&&!prior)||matches.some(s=>s.id!==prior?.id))fail('Multiple or unknown skill matches. Review the registry before merging.');
    if(prior&&(prior.project||null)!==newMeta.project)fail('Cannot mix project-only and reusable skills.');
    if(!prior&&db.skills.some(s=>s.name===name))fail('Skill name already belongs to another scope.');
    if(!prior){
      const near=db.skills.find(s=>(s.project||null)===newMeta.project&&
        (score(s.purpose,newMeta.purpose)>.62||score(bodyOf(current(cfg.root,s.name).content),body)>.75));
      if(near&&!w.distinct)fail('相近技能 '+near.id+'，请核对 sameAs 或填写 distinct。');
      if(w.distinct)newMeta.distinct=text(w.distinct,'distinct');
    }
    if(prior&&name!==prior.name&&!w.sameAs&&!labels(prior).includes(norm(name))&&
      norm(bodyOf(current(cfg.root,prior.name).content))!==norm(body))
      fail('相同用途但名称或内容有差异，请核对并指定 sameAs '+prior.id);
    const meta={...newMeta,id:prior?.id||token('S',name),name:prior?.name||name};
    if(prior){
      const display=prior.legacy||w.replace?newMeta.displayName:prior.displayName;
      meta.aliases=unique([...prior.aliases,...meta.aliases,name,prior.displayName,newMeta.displayName]).filter(a=>a!==meta.name&&a!==display);
      meta.tags=unique([...prior.tags,...meta.tags]);
      if(!prior.legacy&&!w.replace){
        for(const k of ['type','displayName','description','when','purpose','intro'])meta[k]=prior[k];
        rows.unshift(...prior.lessonIds.map(id=>byId(db.lessons,id)));
      }
    }
    const all=idsOf(rows).map(id=>byId(db.lessons,id));
    if(generated.some(g=>labels(g.identity).some(v=>labels(meta).includes(v))||
        norm(bodyOf(g.content))===norm(body)||norm(g.identity.purpose)===norm(meta.purpose)&&norm(g.identity.when)===norm(meta.when)))
      fail('重复技能，请合并本次提案。');
    build(meta,all,prior,w.conflict?text(w.conflict,'conflict'):'');
  }
  // Refresh all managed dependents, including those outside the current project.
  for(const s of db.skills){
    if(s.legacy||s.project&&s.project!==project||!stale(s,db)||generated.some(g=>g.identity.id===s.id))continue;
    if(!s.lessonIds.some(id=>proposed.has(id))||s.lessonIds.some(id=>!usable(byId(db.lessons,id))))continue;
    const {hash,version,...meta}=s;
    build(meta,s.lessonIds.map(id=>byId(db.lessons,id)),s,'关联经验已修订，请检查完整技能。');
    generated.at(-1).refresh=true;
  }
  return {patch,generated,resolved,allowed,rowsFor};
}

export function materialize(db,patch){
  for(const kind of ['lessons','prompts']){
    for(const row of patch[kind]){
      const i=db[kind].findIndex(x=>x.id===row.id);
      if(i<0)db[kind].push(row);
      else db[kind][i]=row;
    }
  }
}
export function views(db){
  const safe=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/[\[\]()!*_\x60\\]/g,ch=>'\\'+ch);
  const lessons=['# 经验库','仅供本人使用。按适用条件选取，项目约束仅在来源项目内使用。'];
  const pref=['# 个人偏好','按适用场景选取。未经核实的推测、一次性要求及项目专属规则不列入此页。'];
  const prompts=['# 精华提示词库','复制前检查适用条件、项目限制与隐私。已过期的提示词需重新提炼。'];
  for(const l of db.lessons){
    if(!usable(l))continue;
    const info=stats(l,l.evidence);
    const label='已收录';
    const part=['## '+l.id+' · '+safe(l.context),'**'+l.scope+' · '+label+'** '+(l.project||''),safe(l.rule),
      'v'+l.revision+' · 来源项目 '+info.projects+' · 本版本有结果依据的项目 '+info.verifiedProjects];
    lessons.push(...part);
    if(l.active&&!l.project&&(l.scope==='personal'||['个人偏好','表达规范','调研习惯','开发习惯'].includes(l.kind)))pref.push(...part);
  }
  for(const p of db.prompts){
    if(p.retired||stale(p,db))continue;
    prompts.push('## '+p.id+' · '+safe(p.title),p.project?'仅限 '+p.project:'可跨项目选用');
    prompts.push(safe(p.when),...(p.inputs?[safe(p.inputs)]:[]),'\x60\x60\x60text\n'+p.text+'\n\x60\x60\x60','核验　'+safe(p.check),'例外　'+safe(p.except));
  }
  const highlights=['# 当前可用经验','按任务查看。每组最多展示 5 条和 1 个提示词。项目限定只在标注的项目使用。其他有效项见经验库。'];
  for(const group of digestReview(db)){
    highlights.push('## '+safe(group.activity));
    for(const l of group.lessons)highlights.push('- '+(l.project?'【'+l.project+'】':'')+safe(l.context)+' · '+safe(l.rule));
    const p=group.prompts[0];
    if(p)highlights.push('**'+safe(p.title)+'**'+(p.project?'（仅限 '+p.project+'）':''),'\x60\x60\x60text\n'+p.text+'\n\x60\x60\x60');
  }
  return {'当前可用经验.md':highlights,'经验库.md':lessons,'个人偏好.md':pref,'精华提示词库.md':prompts};
}
