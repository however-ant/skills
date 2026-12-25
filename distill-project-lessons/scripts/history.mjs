import {changeSignal,changes} from './review.mjs';
import {router,touches} from './routing.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {parseArgs} from 'node:util';
import {scope,records,canReadZstd,clean,hash,fail,write,fresh} from './common.mjs';

const help='node history.mjs list|collect [--project DIR] [--folder | --workspace] [--map FILE] [--include OLD_DIR] [--codex-home DIR] [--claude-home DIR] [--only SESSION,...] [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--out NEW_PRIVATE_DIR]';
const {values:o,positionals}=parseArgs({allowPositionals:true,options:{
  project:{type:'string'},workspace:{type:'boolean'},map:{type:'string'},folder:{type:'boolean'},include:{type:'string',multiple:true},
  'codex-home':{type:'string'},'claude-home':{type:'string'},only:{type:'string'},
  since:{type:'string'},until:{type:'string'},out:{type:'string'},help:{type:'boolean'}
}});
if(o.help){console.log(help);process.exit(0)}
const action=positionals[0];
const counts={compressed:0,unsupportedZstd:0,files:0,other:0,subagents:0,unknown:0,unreadable:0,invalid:0,oversize:0,
  filteredByDate:0,excludedContexts:0,duplicates:0,clipped:0,reviewTurns:0};
const warnings=[];
function* walk(dir,depth=0){
  if(depth>12)return;
  let entries;
  try{entries=fs.readdirSync(dir,{withFileTypes:true})}
  catch(e){if(e.code!=='ENOENT')counts.unreadable++;return}
  for(const ent of entries){
    const p=path.join(dir,ent.name);
    if(ent.isSymbolicLink())continue;
    if(ent.isDirectory()&&ent.name!=='subagents')yield*walk(p,depth+1);
    if(ent.isFile()&&/\.jsonl(?:\.zst)?$/i.test(ent.name)&&!ent.name.startsWith('agent-'))yield p;
  }
}
async function header(f,tool){
  for await(const {row:r} of records(f,true)){
    if(!r)continue;
    if(tool==='codex'&&r.type==='session_meta'){
      const m=r.payload||{};
      if(m.source?.subagent||m.source==='subagent'||m.thread_source?.subagent||m.thread_source==='subagent')return {child:true};
      if(!m.cwd)return;
      return {id:m.id||m.session_id||hash(f),parent:m.forked_from_id||'',cwd:m.cwd,time:m.timestamp||r.timestamp};
    }
    if(tool==='claude'&&r.cwd&&r.sessionId){
      if(r.isSidechain||r.agentId)return {child:true};
      return {id:r.sessionId,cwd:r.cwd,time:r.timestamp};
    }
  }
}
async function find(s){
  const home=path.resolve(o['codex-home']||process.env.CODEX_HOME||path.join(os.homedir(),'.codex'));
  const sources=[['codex',path.join(home,'sessions')],['codex',path.join(home,'archived_sessions')]];
  if(o['claude-home'])sources.push(['claude',path.join(path.resolve(o['claude-home']),'projects')]);
  if(!sources.some(([,d])=>fs.existsSync(d)))warnings.push('未找到本地会话目录。');
  const groups=new Map();
  for(const [tool,d] of sources){
    for(const f of walk(d)){
      counts.files++;
      if(/\.zst$/i.test(f)){
        counts.compressed++;
        if(!canReadZstd){counts.unsupportedZstd++;continue}
      }
      try{
        const h=await header(f,tool);
        if(!h){counts.unknown++;continue}
        if(h.child){counts.subagents++;continue}
        if(!s.match(h.cwd)){counts.other++;continue}
        const id=String(h.id),k=tool+'|'+id;
        if(!groups.has(k))groups.set(k,{id,tool,session:(tool==='codex'?'C':'A')+hash(k).slice(0,10),parent:h.parent,parts:[]});
        const group=groups.get(k);
        group.parts.push({file:f,cwd:h.cwd,time:String(h.time||''),bytes:fs.statSync(f).size});
      }catch{counts.unreadable++}
    }
  }
  if(counts.unsupportedZstd)warnings.push('跳过 '+counts.unsupportedZstd+' 个压缩日志，当前 Node 缺少 zstd。请使用 Node 24 LTS 或带 zstd 的 22.15+。');
  if(counts.unreadable)warnings.push('部分日志头不可读，覆盖范围不完整。');
  for(const group of groups.values()){
    group.parts.sort((a,b)=>a.time.localeCompare(b.time)||a.file.localeCompare(b.file));
    let cur=group;const seen=new Set();
    while(cur.parent&&!seen.has(cur.id)){
      seen.add(cur.id);
      const parent=groups.get(group.tool+'|'+cur.parent);
      if(!parent)break;
      cur=parent;
    }
    group.family=cur.parent&&!groups.has(cur.tool+'|'+cur.parent)?'C'+hash('codex|'+cur.parent).slice(0,10):cur.session;
  }
  const all=[...groups.values()].sort((a,b)=>a.parts[0].time.localeCompare(b.parts[0].time));
  if(!o.only)return all;
  const requested=new Set(o.only.split(',').map(x=>x.trim()));
  const subset=all.filter(g=>requested.delete(g.session));
  if(requested.size)fail('--only 含未匹配的会话代号，请先用 list 检查。');
  return subset;
}
function text(c){
  if(typeof c==='string')return c;
  if(!Array.isArray(c))return '';
  return c.filter(b=>['text','input_text','output_text'].includes(b?.type)&&typeof b.text==='string').map(b=>b.text).join('\n');
}
function human(v){
  return v.replace(/<(environment_context|permissions instructions|app-context|turn_aborted|skill|system-reminder|ide_opened_file|ide_selection|local-command-stdout|command-name|task-notification|subagent_notification|collaboration_message)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
    .replace(/# AGENTS\.md instructions[^\n]*\n\s*<INSTRUCTIONS>[\s\S]*?<\/INSTRUCTIONS>/gi,'')
    .replace(/^# Context from my IDE:[\s\S]*?## My request for Codex:\s*/i,'')
    .trim();
}
const flags=[
 ['变更',changeSignal],
 ['偏好',/喜欢|习惯|风格|口吻|语气|偏好|格式|模板|太像|ai\s*味|prefer|style|tone|template/i],
 ['时效',/仅这次|本次|这一次|只限|临时|以后|每次|今后|only this|this time|from now/i],
 ['纠偏',/不是|不对|还是没|错了|改回|搞错|重新|应该是|我说的|不要再|仍然|instead|wrong|not what|revert/i],
 ['边界',/保留|不要|不得|禁止|只需|不能|必须|只改|别动|without|preserve|must|never/i],
 ['核验',/检查|测试|验证|复现|验收|对照|对比|确认|实际|check|test|verify/i],
 ['反馈',/成功|可以了|解决了|有效|没问题|不行|没用|works|fixed|failed/i]
];
function isReview(v){
  return /^(?:(?:请|帮我|麻烦|用|使用|调用|只读|对|你|再|现在|一下|\s)*)[$/]?distill-project-lessons\b|^(?:请|帮我|麻烦|对|将|把|只读|现在|\s)*(?:复盘|总结|回顾|提取|挖掘|分析|梳理).{0,55}(?:项目经验|历史会话|复用的提示词|精华提示词|项目.*经验|用户纠偏)|^请只读复盘这次任务/i.test(v);
}
function clip(str,limit){
  if(str.length<=limit)return str;
  counts.clipped++;return str.slice(0,Math.floor(limit*0.7))+'\n[…已截断…]\n'+str.slice(-Math.floor(limit*0.3));
}
async function extract(g,part,s){
  const arr=[];let cwd=part.cwd,active=true,current=null,turn='',stamp=part.time;
  const finalize=()=>{
    if(!current)return;
    // Discard raw responses before advancing to the next turn.
    const {raw,answer,n,t,uid,review,aborted,checks,routeCwd,paths}=current;
    current=null;
    if(review){counts.reviewTurns++;return}
    const question=clean(raw,s.roots);
    if(!question)return;
    arr.push({n,t,uid,aborted,checks,route:s.routing.classify(routeCwd,paths,question),digest:hash(raw),
      norm:hash(question.replace(/\s+/g,' ').toLowerCase()),
      question:clip(question,3600),answer:clip(clean(answer,s.roots),1200),
      edited:question!==raw||question.length>3600});
  };
  const user=(msg,origin,n,t,uid)=>{
    const v=human(msg);
    if(!v||/^(?:# AGENTS\.md instructions|<environment_context>|<turn_aborted>|<subagent_notification>|<local-command-caveat>|<task-notification>|This session is being continued from a previous conversation)/i.test(v))return;
    // Several Codex versions record the same message in two or three representations.
    if(current&&!current.origins.has(origin)&&(turn||current.raw===v||current.raw.includes(v)||v.includes(current.raw))){
      current.origins.add(origin);return;
    }
    finalize();
    current={routeCwd:cwd,paths:new Set(),raw:v,origins:new Set([origin]),n,t,uid:uid||turn,answer:'',checks:{},commands:new Set(),review:isReview(v)};
  };
  const add=v=>{if(current&&typeof v==='string'&&v.length<=4096&&current.paths.size<100)current.paths.add(v)};
  const answer=v=>{if(current&&v)current.answer=v};
  const check=(cmd,code,id)=>{
    if(!current||typeof code!=='number')return;
    if(id&&current.commands.has(id))return;
    if(id)current.commands.add(id);
    const kind=/\b(?:pytest|vitest|jest|go test|cargo test|test|unittest|ctest|check|lint|tsc|build|validate|quick_validate)\b/i.test(String(cmd))?'check_like':'other';
    const k=kind+(code===0?'_exit0':'_nonzero'); current.checks[k]=(current.checks[k]||0)+1;
  };
  let detached=false;
  for await(const {row:r,n,issue} of records(part.file)){
    if(issue){
      counts[issue]++;if(issue==='invalid'){finalize();detached=true}continue;
    }
    const p=r.payload||{},t=String(r.timestamp||stamp);
    if(g.tool==='claude'){
      if(r.isSidechain||r.agentId||r.isMeta||r.isCompactSummary||r.isApiErrorMessage)continue;
      if(r.cwd){cwd=r.cwd;active=s.match(r.cwd);if(!active)counts.excludedContexts++}
      if(!active||String(r.sessionId)!==g.id){finalize();continue}
      const v=text(r.message?.content);
      if(r.type==='user'&&r.message?.role==='user'&&v)user(v,'claude',n,t,r.uuid);
      if(r.type==='assistant'&&r.message?.role==='assistant'){
        answer(v);if(Array.isArray(r.message.content))for(const block of r.message.content)if(block)touches(block,add);
      }
      continue;
    }
    if(r.type==='session_meta'||r.type==='turn_context'){
      if(r.type==='session_meta'||(p.turn_id&&p.turn_id!==turn))finalize();
      if(r.type==='session_meta'&&(!p.cwd||p.source?.subagent||p.source==='subagent')){active=false;continue}
      if(p.cwd){cwd=p.cwd;active=s.match(p.cwd);detached=false;if(!active){counts.excludedContexts++;finalize()}}
      if(p.turn_id)turn=p.turn_id;
      continue;
    }
    if(r.type==='event_msg'&&p.type==='task_started'){
      finalize();turn=p.turn_id||'';stamp=t;continue;
    }
    if(!active||detached)continue;
    if(current){touches(p,add);if(p.item)touches(p.item,add)}
    if(r.type==='response_item'&&p.type==='message'){
      if(p.role==='user')user(text(p.content),'response',n,t);
      if(p.role==='assistant'&&p.phase!=='commentary')answer(text(p.content));
    }
    if(r.type!=='event_msg')continue;
    if(p.type==='user_message')user(text(p.message),'event',n,t);
    if(p.type==='agent_message'&&p.phase!=='commentary')answer(text(p.message));
    if(p.type==='exec_command_end')check(p.command,p.exit_code,p.call_id);
    if(p.type==='item_completed'){
      const i=p.item||{};
      if(i.type==='UserMessage')user(text(i.content),'item',n,t);
      if(i.type==='AgentMessage'&&i.phase!=='commentary')answer(text(i.content));
      if(i.type==='CommandExecution')check(i.command,i.exit_code,i.id);
    }
    if(p.type==='task_complete'){answer(text(p.last_agent_message));finalize();turn=''}
    if(p.type==='turn_aborted'){if(current)current.aborted=true;finalize();turn=''}
  }
  if(g.id!==process.env.CODEX_THREAD_ID)finalize();
  return arr;
}
async function run(){
  if(!['list','collect'].includes(action)||positionals.length!==1)fail(help);
  for(const d of [o.since,o.until])if(d&&(!/^\d{4}-\d{2}-\d{2}$/.test(d)||isNaN(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d))fail('日期格式应为 YYYY-MM-DD。');
  if(o.since&&o.until&&o.since>o.until)fail('起始日期晚于截止日期。');
  if(o.workspace&&o.folder)fail('Use --workspace or --folder.');
  const s=scope(o);
  s.routing=router(s,o,warnings);
  const groups=await find(s);
  const sessions=groups.map(g=>({session:g.session,family:g.family,source:g.tool,files:g.parts.length,
    start:g.parts[0].time.slice(0,10),bytes:g.parts.reduce((a,p)=>a+p.bytes,0)}));
  const info={routing:s.routing.projects,workspace:!!o.workspace,project:s.root,scope:s.mode,roots:s.roots,counts,warnings,sessions};
  if(action==='list'){console.log(JSON.stringify(info,null,2));return}
  const out=fresh(o.out),batches=[],seen=new Set(),repeats=new Map(),sources={};
  let block='',total=0;const decisions=[];
  const replay=new Map();
  function flush(){
    if(!block)return;
    const file='batch-'+String(batches.length+1).padStart(3,'0')+'.jsonl';
    write(out,file,block);batches.push(file);block='';
  }
  for(const [idx,g] of groups.entries()){
    const session=sessions[idx]; session.kept=0;const turns=[];
    for(const [i,part] of g.parts.entries()){
      const partKey=g.session+'-'+(i+1);sources[partKey]=part.file;
      try{for(const item of await extract(g,part,s))turns.push({...item,partKey,start:part.time})}
      catch{counts.unreadable++;warnings.push('无法完整解析 '+partKey)}
    }
    turns.sort((a,b)=>a.t.localeCompare(b.t));
    // Check unlabelled replayed prefixes only between explicitly related forks.
    const inherited=replay.get(g.family)||[];
    const prefix=[];
    let matching=true;
    for(const u of turns){
      const day=/^\d{4}-\d\d-\d\d/.test(u.t)?u.t.slice(0,10):'';
      if((o.since&&(!day||day<o.since))||(o.until&&(!day||day>o.until))){counts.filteredByDate++;continue}
      const {digest,question}=u;
      if(!u.uid&&(!u.t||u.t===u.start)){
        const i=prefix.length;prefix.push(digest);
        if(matching&&inherited[i]===digest){counts.duplicates++;continue}
        matching=false;
      }
      const ids=[u.uid?'id:'+u.uid+'|'+digest:'',day&&u.t!==u.start?'time:'+g.family+'|'+u.t+'|'+digest:''].filter(Boolean);
      if(ids.some(x=>seen.has(x))){counts.duplicates++;continue}
      ids.forEach(x=>seen.add(x));
      const ref=u.partKey+'L'+u.n;
      const entry={ref,at:u.t,event:hash(g.family+'|'+(u.uid||u.t+'|'+u.n)+'|'+digest),route:u.route,family:g.family,day,signals:flags.filter(([,r])=>r.test(question)).map(([v])=>v),
        user:question,assistant_claim:u.answer,exit_signals:u.checks};
      if(u.aborted)entry.aborted=true;
      if(u.edited)entry.edited=true;
      if(entry.signals.includes('变更'))decisions.push(entry);
      const line=JSON.stringify(entry)+'\n';
      if(block.length+line.length>22000)flush();block+=line;total++;session.kept++;
      const norm=u.norm;
      if(!repeats.has(norm))repeats.set(norm,[]);
      repeats.get(norm).push(ref);
    }
    if(!inherited.length&&prefix.length)replay.set(g.family,prefix);
  }
  flush();
  const repeated=[...repeats.values()].filter(v=>v.length>1).sort((a,b)=>b.length-a.length);
  if(!total)warnings.push('没有可用的项目对话，请核对路径、时间范围或提供旧材料。');
  const withEvidence=sessions.filter(x=>x.kept>0).length;
  const summary={...info,decisionRefs:changes(decisions),withEvidence,range:[o.since||null,o.until||null],total,batches,repeated};
  write(out,'index.json',summary);write(out,'sources.private.json',sources);
  console.log(JSON.stringify({out,project:s.root,mode:s.mode,sessions:groups.length,withEvidence,total,batches:batches.length,decisionPoints:decisions.length,counts,warnings},null,2));
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
