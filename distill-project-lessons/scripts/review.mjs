import {fail,clean} from './common.mjs';
import {digest} from './settings.mjs';

export const changeSignal=/弃用|舍弃|废弃|作废|撤回|撤销|取消|算了|改主意|推倒重来|还是按|不采纳|删掉|去掉|换成|不用再|不要再|不再|改为|改成|改回|恢复原|放弃|推翻|最终以|以后以|之前.{0,16}(?:不用|不要|不对)|\b(?:revert|scrap|withdraw|discard|instead|no longer|supersede|drop the|changed my mind|remove the|switch to|replace the|forget that)\b/i;
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/^\s*[-*]\s+/gm,'').replace(/\s+/g,' ').replace(/(?<=\p{Script=Han}) (?=\p{Script=Han})/gu,'').trim().replace(/[.!。！]$/,'');
const key=s=>norm(s).replace(/[\p{P}\s]/gu,'');
const id=(tag,parts)=>tag+digest(JSON.stringify(parts)).slice(0,16);
const unique=xs=>[...new Set(xs)];
const line=(s,label,limit=512)=>{
  if(typeof s!=='string'||!s.trim()||s.length>limit||/[\r\n<>]|\x60{3}|!\[|[\u0000-\u001f]/.test(s)||clean(s)!==s.trim())fail('Invalid private review field '+label);
  return s.trim();
};
export function changes(rows){
  return [...rows].filter(r=>!r.aborted&&changeSignal.test(r.user||''))
    .sort((a,b)=>(Date.parse(a.at||a.day)||0)-(Date.parse(b.at||b.day)||0)).map(r=>r.ref);
}

// A change signal requests adjudication. It never cancels unrelated or still-valid clauses.
export function adjudicate(draft,refs){
  const review=draft.review||{},activity=review.activity?line(review.activity,'activity',80):'';
  const needed=new Set(changes(refs.values())),rejected=new Map(),seen=new Set();
  if(review.changes!==undefined&&!Array.isArray(review.changes))fail('review.changes must be an array.');
  for(const d of review.changes||[]){
    if(!refs.has(d.ref)||seen.has(d.ref)||!['withdrawn','replaced','unrelated','confirmed','unclear'].includes(d.result))
      fail('Invalid or repeated change reference.');
    seen.add(d.ref);needed.delete(d.ref);line(d.reason,'change.reason');
    const held=['withdrawn','replaced','unclear'].includes(d.result);
    if(!Array.isArray(d.drop||[])||held&&(!d.drop?.length&&!d.noCandidate)||!held&&d.drop?.length)
      fail('Give the affected lesson numbers in drop, or explain noCandidate.');
    if(d.noCandidate)line(d.noCandidate,'noCandidate');
    for(const n of d.drop||[]){
      if(!Number.isSafeInteger(n)||n<1||n>draft.lessons.length)fail('Bad change.drop number.');
      rejected.set(n,d.result+' · '+d.ref+' · '+d.reason);
    }
  }
  if(needed.size)fail('请核实后续变更并在 review.changes 中逐条说明 '+[...needed].join(', '));
  const principal=draft.lessons.filter((x,i)=>!x.once&&!x.conflict&&!x.detail&&!rejected.has(i+1)&&!['失败','待验证','助手自述'].includes(x.status));
  if(principal.length>5||(draft.prompts||[]).length>2)line(review.extraReason,'review.extraReason (先合并同目标要求，超出五条或两段提示词需说明理由)');
  for(const x of draft.lessons){
    if(x.detail!==undefined&&typeof x.detail!=='boolean')fail('detail must be a boolean.');
    if(activity&&x.scope==='project'&&!x.once&&!x.detail&&!x.conflict&&!rejected.has(draft.lessons.indexOf(x)+1))
      line(x.projectReason,'projectReason (说明换项目后失效的原因，不能仅凭来源目录)');
  }
  return {activity,rejected,changes:review.changes||[]};
}
export const usable=l=>!!l?.active&&!l.once&&!l.retired;
export const outdated=(x,db)=>!!x.suspended||withdrawn(db,x.activity,[x.description,x.intro,x.text,x.check,x.except,x.when,x.title].join(' '))||x.lessonIds.some(id=>{
  const l=db.lessons.find(y=>y.id===id);
  return !usable(l)||l.revision!==x.revisions[id];
});
export function withdrawn(db,activity,content){
  const s=key(content);
  return (db.withdrawals||[]).some(w=>(!activity||norm(activity)===norm(w.activity))&&w.phrases.some(t=>s.includes(key(t))));
}
export function digestReview(db,query=''){
  const groups=new Map();
  const selected=label=>!query||norm(label).includes(norm(query));
  function group(activity){
    if(!groups.has(activity))groups.set(activity,{activity,lessons:[],prompts:[]});
    return groups.get(activity);
  }
  const legacy='未分类 · 旧记录';
  for(const l of db.lessons){
    if(!usable(l)||!selected(l.activity||legacy))continue;
    group(l.activity||legacy).lessons.push({id:l.id,scope:l.scope,context:l.context,rule:l.rule,project:l.project});
  }
  for(const p of db.prompts){
    if(p.retired||outdated(p,db))continue;
    const activity=p.activity||db.lessons.find(l=>p.lessonIds.includes(l.id)&&l.activity)?.activity||legacy;
    if(selected(activity))group(activity).prompts.push({id:p.id,title:p.title,text:p.text,project:p.project});
  }
  const support=new Map(db.lessons.map(l=>[l.id,new Set((l.evidence||[]).filter(e=>e.revision===l.revision).map(e=>e.project)).size]));
  const prompts=new Map(db.prompts.map(p=>[p.id,p.lessonIds]));
  return [...groups.values()].map(g=>{
    // Prefer transferable rules supported by distinct sources. Counts never decide validity.
    const shared=(a,b)=>Number(!!a.project)-Number(!!b.project);
    const lessons=g.lessons.sort((a,b)=>shared(a,b)||support.get(b.id)-support.get(a.id)).slice(0,5);
    const coverage=p=>lessons.filter(l=>prompts.get(p.id).includes(l.id)).length;
    const ordered=g.prompts.reverse().sort((a,b)=>shared(a,b)||coverage(b)-coverage(a));
    return {...g,total:g.lessons.length,lessons,promptCount:ordered.length,prompts:ordered.slice(0,1)};
  });
}

// Reorganize an existing library without opening source paths, transcripts, or a client directory.
// Rules, evidence and old prompt bodies stay in the private ledger when they leave active use.
export function curate(original,c){
  const db=structuredClone(original),reason=line(c.reason,'reason'),touched=new Set(),added=[],removed=[],activities=[];
  if(!Array.isArray(c.groups)||!Array.isArray(c.retire||[])||!Array.isArray(c.retirePrompts||[]))fail('Expected groups and optional retire/retirePrompts arrays.');
  const get=id=>{
    const l=original.lessons.find(x=>x.id===id);
    if(!usable(l))fail('Missing or inactive lesson '+id);
    return l;
  };
  for(const w of c.withdrawals||[]){
    if(!Array.isArray(w.phrases)||!w.phrases.length)fail('Empty withdrawal.');
    const phrases=w.phrases.map(t=>line(t,'phrase',160));
    if(phrases.some(t=>key(t).length<4))fail('Use precise withdrawal phrases.');
    (db.withdrawals??=[]).push({activity:line(w.activity,'activity',80),phrases,reason});
  }
  if(unique(c.retire||[]).length!==(c.retire||[]).length)fail('Duplicate retirement.');
  for(const id of c.retire||[]){
    get(id);
    const l=db.lessons.find(y=>y.id===id);
    l.active=false;l.retired=reason;l.revision++;removed.push(id);
  }
  for(const g of c.groups){
    const activity=line(g.activity,'activity',80);
    if(!Array.isArray(g.keep||[])||!Array.isArray(g.rules||[]))fail('Invalid group.');
    const rows=[];
    for(const k of g.keep||[]){
      get(k);
      const l=db.lessons.find(y=>y.id===k);
      if(!usable(l)||touched.has(k)||l.project)fail('Keep only unique transferable active lessons.');
      l.activity=activity;touched.add(k);rows.push(l);
    }
    for(const input of g.rules||[]){
      if(!Array.isArray(input.from)||!input.from.length)fail('New rules require source lessons.');
      const sources=unique(input.from).map(get);
      const context=line(input.context,'context'),rule=line(input.rule,'rule');
      const lid=id('L',[['task',norm(context),'',''].join('|'),norm(rule)]);
      if(db.lessons.some(l=>l.id===lid))fail('Use keep for an existing lesson. Retired IDs cannot be reused.');
      const evidence=[];
      for(const source of sources)for(const e of source.evidence){
        if(!evidence.some(x=>x.project===e.project&&x.event===e.event))
          evidence.push({...e,revision:1,status:'明确要求',derivedFrom:source.id});
      }
      if(!evidence.length)fail('Missing evidence.');
      const l={id:lid,activity,scope:'task',context,project:null,once:false,event:null,kind:'用户纠偏',rule,active:true,revision:1,
        tags:[activity],variants:[],evidence,history:[],from:unique(input.from),decision:reason};
      rows.push(l);db.lessons.push(l);added.push({id:lid,rule,from:l.from});
    }
    if(!rows.length)fail('Empty group.');
    if(rows.length>5)line(g.extraReason,'extraReason');
    if(rows.some(l=>withdrawn(db,activity,[l.context,l.rule].join(' '))))fail('Rule repeats a withdrawn clause.');
    if(g.prompt){
      const p=g.prompt;
      const when=line(p.when,'when'),text=line(p.text,'text',3000),except=line(p.except,'except');
      const pid=id('P',[null,norm(when),norm(text),norm(except)]);
      if(db.prompts.some(y=>y.id===pid)||withdrawn(db,activity,[p.title,when,text,p.check,except].join(' ')))fail('Duplicate or withdrawn prompt.');
      db.prompts.push({id:pid,activity,project:null,lessonIds:rows.map(l=>l.id),revisions:Object.fromEntries(rows.map(l=>[l.id,l.revision])),
        title:line(p.title,'title'),when,text,except,check:line(p.check,'check')});
    }
    activities.push({activity,ids:rows.map(l=>l.id),prompt:g.prompt?.text});
  }
  for(const pid of c.retirePrompts||[])if(!original.prompts.some(p=>p.id===pid&&!p.retired))fail('Missing active prompt '+pid);
  const retiredPrompts=[];
  for(const p of db.prompts){
    if(p.retired)continue;
    if(c.retirePrompts?.includes(p.id)||p.lessonIds.some(k=>removed.includes(k))||withdrawn(db,p.activity,[p.title,p.text,p.when,p.except,p.check,p.inputs].join(' '))){
      p.retired=reason;retiredPrompts.push(p.id);
    }
  }
  for(const l of db.lessons)if(usable(l)&&withdrawn(db,l.activity,l.rule))fail('Retire the affected rule first '+l.id);
  const impacted=db.skills.filter(s=>!outdated(s,original)&&outdated(s,db)).map(s=>s.name);
  if(!removed.length&&!activities.length&&!retiredPrompts.length&&!c.withdrawals?.length)fail('Empty change.');
  db.revision++;db.latest=null;
  return {db,review:{reason,removed,added,activities,retiredPrompts,impacted,withdrawals:c.withdrawals||[]}};
}
