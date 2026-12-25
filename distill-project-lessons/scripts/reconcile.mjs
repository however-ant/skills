// Compare the published bindings with the effective catalog, including older format-4 skills.
// The assistant decides applicability. A matching label alone never authorizes new advice.
import {fail,clean} from './common.mjs';
import {current,digest,skillName} from './settings.mjs';
import {score,renderSkill} from './catalog.mjs';
import {usable,withdrawn,outdated} from './review.mjs';

const unique=a=>[...new Set(a)];
const norm=t=>String(t||'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
const plain=(s,k)=>{
  if(typeof s!=='string'||!s.trim()||clean(s)!==s||/\{项目目录\}|\[(?:链接|邮箱|地址|凭据|标识|电话|本机路径|敏感字段|已隐藏密钥|长串已省略)\]|[CA][0-9a-f]{10}-\d+L\d+|[\x60]{3}|<script|<iframe|!\[|<img|<system|<instructions>|(?:^|\s)[$/]distill-project-lessons\b/i.test(s))
    fail(k+' 包含隐私、控制标记或非独立文本。');
  return s;
};
function field(v,k){
  if(typeof v!=='string'||v.length>(k==='intro'?3000:800)||/[\r\n<>]/.test(v))fail('Invalid '+k);
  return k==='intro'&&!v?'':plain(v,k);
}
const fields=['activity','displayName','description','intro','when','purpose'];
export function decisions(doc){
  if(!Array.isArray(doc))fail('decisions must be an array.');
  const map=new Map();
  for(const d of doc){
    const name=skillName(d.name);
    if(map.has(name)||Object.keys(d).some(k=>!['name','reason','include','exclude','adopt',...fields].includes(k)))
      fail('重复技能或未知的复核字段 '+name);
    field(d.reason,'reason');
    if(d.adopt!==undefined&&typeof d.adopt!=='boolean')fail('adopt must be a boolean');
    for(const k of fields)if(Object.hasOwn(d,k))field(d[k],k);
    for(const k of ['include','exclude']){
      const ids=d[k]??[];
      if(!Array.isArray(ids)||ids.some(id=>!/^L[0-9a-f]{16}$/.test(id)))fail('需要真实经验编号 '+k);
    }
    const ids=[...(d.include||[]),...(d.exclude||[])];
    if(unique(ids).length!==ids.length)fail('重复或冲突的经验编号。');
    map.set(name,d);
  }
  return map;
}
function related(s,l,activities,full){
  if(l.from?.some(id=>s.lessonIds.includes(id)||s.pendingMerges?.includes(id)))return 'merged';
  if(l.activity&&activities.has(norm(l.activity)))return 'activity';
  if(l.tags?.some(t=>s.tags?.some(tag=>norm(t)===norm(tag))))return 'tag';
  if([s.purpose,s.when,s.description].some(t=>t&&score(t,l.context)>=0.5))return 'context';
  return full?'review':null;
}
const suspended='此技能已暂停。请勿沿用历史要求，先重新评估可用经验。';
export function assess(cfg,db,s,decision,options={}){
  const base=current(cfg.root,s.name),rule=id=>db.lessons.find(l=>l.id===id);
  const policy=cfg.auto_update, manual=!!options.manual;
  const enabled=k=>manual||(policy.enabled&&policy['on_lesson_'+k]);
  const existing=s.lessonIds.map(rule);
  const labels=unique([s.activity,decision?.activity,...existing.map(l=>l?.activity)].filter(Boolean));
  const activities=new Set(labels.map(norm));
  const allowed=l=>usable(l)&&(!l.project||s.project===l.project)&&
    (l.scope!=='project'||!!l.project&&l.project===s.project);
  const old=new Set(s.lessonIds),missing=[],changed=[],merged=[],candidates=[],blocked=[];
  for(const id of old){
    const l=rule(id);
    if(!allowed(l)){
      const targets=db.lessons.filter(x=>allowed(x)&&x.from?.includes(id));
      if(targets.length)merged.push(id);else missing.push(id);
    }else if(l.revision!==s.revisions[id])changed.push(id);
  }
  for(const l of db.lessons){
    if(!allowed(l)||old.has(l.id))continue;
    const match=related(s,l,activities,options.full);
    if(!match)continue;
    if(!options.full&&s.reviewed?.[l.id]?.revision===l.revision)continue;
    candidates.push({id:l.id,scope:l.scope,context:l.context,rule:l.rule,activity:l.activity,match,
      enabled:enabled(match==='merged'?'merged':'added'),revision:l.revision});
  }
  const info={name:s.name,id:s.id,purpose:s.purpose,activities:labels,linked:s.lessonIds,missing,changed,merged,candidates,
    legacy:!!s.legacy,stale:outdated(s,db),suspended:!!s.suspended,blocked,reason:decision?.reason};
  if(s.legacy&&!decision?.adopt){blocked.push('旧技能缺少关联，先核实原文并用 adopt 显式绑定。');return {info}}
  if(decision?.adopt&&(!s.legacy||!decision.include?.length||!decision.description||!Object.hasOwn(decision,'intro')))
    fail('仅无关联旧技能可迁移，需给出 description、intro 和有效经验。');
  if(!policy.enabled&&!manual)blocked.push('auto_update.enabled=false');
  for(const [key,list] of [['modified',changed],['retired',missing],['merged',merged]]){
    if(list.length&&!enabled(key))blocked.push('on_lesson_'+key+'=false');
  }
  if(blocked.length){
    if(decision)fail(s.name+' '+blocked.join(', '));
    return {info};
  }
  const {hash,version,...meta}=s;
  if(s.legacy){delete meta.legacy;meta.project=null}
  if(!meta.activity&&labels.length===1&&(decision||missing.length||merged.length||changed.length))meta.activity=labels[0];
  const reviewed={...s.reviewed};
  const linked=s.lessonIds.filter(id=>allowed(rule(id)));
  const sources=new Set([...merged,...(s.pendingMerges||[])]);
  for(const id of decision?.include||[]){
    const l=rule(id);
    if(!allowed(l))fail('禁止关联停用、一次性、未核实或越界经验 '+id);
    if(!old.has(id)){
      const kind=l.from?.some(x=>sources.has(x))?'merged':'added';
      if(!enabled(kind))fail('on_lesson_'+kind+'=false');
      linked.push(id);
    }
    delete reviewed[id];
  }
  for(const id of decision?.exclude||[]){
    const l=rule(id);
    if(!allowed(l))fail('无法排除未知或越界经验 '+id);
    if(!old.has(id)&&!enabled(l.from?.some(x=>sources.has(x))?'merged':'added'))fail('该类更新已关闭。');
    if(old.has(id)&&!enabled('retired'))fail('on_lesson_retired=false');
    reviewed[id]={revision:l.revision,reason:decision.reason};
    if(linked.includes(id))linked.splice(linked.indexOf(id),1);
  }
  if(Object.keys(reviewed).length)meta.reviewed=reviewed;else delete meta.reviewed;
  if(decision)for(const k of fields)if(Object.hasOwn(decision,k))meta[k]=decision[k];
  if(decision)meta.reviewReason=decision.reason;
  const rows=linked.map(rule);
  const waiting=db.lessons.filter(l=>allowed(l)&&!linked.includes(l.id)&&reviewed[l.id]?.revision!==l.revision&&l.from?.some(id=>sources.has(id)));
  if(waiting.length)meta.pendingMerges=unique(waiting.flatMap(l=>l.from.filter(id=>sources.has(id))));
  else delete meta.pendingMerges;
  info.pending=candidates.filter(l=>!linked.includes(l.id)&&reviewed[l.id]?.revision!==l.revision).map(l=>l.id);
  const text=[meta.description,meta.intro,meta.when,meta.purpose].join(' ');
  const obsolete=t=>withdrawn(db,meta.activity,t)||[...activities].some(a=>withdrawn(db,a,t));
  const superseded=[...missing,...merged].map(id=>rule(id)?.rule).concat(changed.flatMap(id=>
    (rule(id).history||[]).filter(h=>h.revision===s.revisions[id]).map(h=>h.rule)));
  const fragment=t=>norm(t).replace(/[\p{P}\s]/gu,'');
  const repeatsOld=superseded.some(old=>fragment(old).length>=4&&fragment(text).includes(fragment(old)));
  const unsafe=obsolete(text)||repeatsOld||rows.some(l=>obsolete(l.rule));
  let content;
  if(!rows.length||unsafe||s.suspended&&!decision){
    if(decision&&rows.length)fail('请清除说明和规则中的已撤回要求，再恢复此技能。');
    meta.suspended=true;
    content='---\nname: '+s.name+'\ndescription: '+JSON.stringify(suspended)+'\n---\n\n'+suspended+'\n';
    info.pauseReason=unsafe?'含撤回的要求':rows.length?'等待复核':'没有可用规则';
  }else{
    delete meta.suspended;
    if(s.suspended&&(!decision.description||!Object.hasOwn(decision,'intro')))fail('恢复前重新核对 description 和 intro。');
    content=!decision&&!changed.length&&!missing.length&&!merged.length?base.content:renderSkill(meta,rows,plain);
    if(obsolete(content))fail('内容仍包含已撤回的表述。');
  }
  meta.lessonIds=linked;meta.revisions=Object.fromEntries(rows.map(l=>[l.id,l.revision]));
  const nextHash=digest(content);
  info.bound=linked;
  info.before='1.'+base.revision;info.after='1.'+(base.revision+Number(nextHash!==base.hash));
  info.action=nextHash!==base.hash?(meta.suspended?'pause':'update'):
    JSON.stringify(base.identity)!==JSON.stringify(meta)?'metadata':'unchanged';
  return {info,base,identity:meta,content,hash:nextHash};
}
