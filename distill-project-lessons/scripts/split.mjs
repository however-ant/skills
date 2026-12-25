import {changes} from './review.mjs';
import path from 'node:path';
import fs from 'node:fs';
import {parseArgs} from 'node:util';
import {key,inside,readJSON,fail,write,fresh,hash} from './common.mjs';
import {projectId} from './routing.mjs';

const {values:o}=parseArgs({options:{from:{type:'string'},out:{type:'string'},decisions:{type:'string'}}});
function run(){
  if(!o.from)fail('node split.mjs --from COLLECTION [--decisions FILE] [--out NEW_DIR]');
  const read=f=>readJSON(path.join(o.from,f));
  const idx=read('index.json'),sources=read('sources.private.json');
  if(idx.partition)fail('Already partitioned. Start from the original collection.');
  const decisions=o.decisions?readJSON(o.decisions):{};
  if(!decisions||typeof decisions!=='object'||Array.isArray(decisions))fail('Expected a ref to project mapping.');
  const remaining=new Set(Object.keys(decisions)),seen=new Set(),groups=new Map();
  const segments=[],reasons={},pending=[];
  let shared=0;
  for(const b of idx.batches){
    if(!/^batch-\d+\.jsonl$/.test(b))fail('Invalid batch.');
    for(const line of fs.readFileSync(path.join(o.from,b),'utf8').split('\n').filter(Boolean)){
      const row=JSON.parse(line),ref=row.ref;
      if(!/^[CA][a-f0-9]{10}-\d+L\d+$/.test(ref)||seen.has(ref))fail('Invalid evidence.');
      seen.add(ref);
      const override=remaining.delete(ref);
      const v=override?decisions[ref]:row.route?.id??'main';
      const ids=[...new Set(Array.isArray(v)?v:[v])];
      if(!ids.length||ids.length>1&&ids.includes('pending'))fail('Invalid shared decision '+ref);
      if(ids.length>1)shared++;
      const session=ref.split('-')[0],reason=override?'decision':row.route?.reason||'workspace';
      reasons[reason]=(reasons[reason]||0)+1;
      for(const id of ids){
        if(id==='pending'){pending.push(ref);continue}
        if(id!=='main')projectId(id);
        if(!groups.has(id))groups.set(id,[]);
        groups.get(id).push({...row,assigned:id,shared:ids.length>1});
      }
      const last=segments.at(-1),target=ids.join(',');
      if(last?.session===session&&last.target===target)last.refs.push(ref);
      else segments.push({session,target,refs:[ref]});
    }
  }
  if(remaining.size||seen.size!==idx.total)fail('Unknown decision reference or incomplete collection.');
  const out=fresh(o.out),projects=[];
  for(const [id,rows] of groups){
    const dir=fresh(path.join(out,id)),parts=new Set(),counts=new Map(),repeats=new Map(),batches=[];
    let block='';
    function flush(){
      if(!block)return;
      const b='batch-'+String(batches.length+1).padStart(3,'0')+'.jsonl';
      write(dir,b,block);batches.push(b);block='';
    }
    for(const row of rows){
      const part=row.ref.split('L')[0],session=part.split('-')[0];
      parts.add(part);counts.set(session,(counts.get(session)||0)+1);
      const text=hash(row.user.replace(/\s+/g,' ').toLowerCase());
      if(!repeats.has(text))repeats.set(text,[]);
      repeats.get(text).push(row.ref);
      const line=JSON.stringify(row)+'\n';
      if(block.length+line.length>22000)flush();
      block+=line;
    }
    flush();
    const sessions=idx.sessions.filter(s=>counts.has(s.session)).map(s=>({...s,kept:counts.get(s.session)}));
    // A discovered child and a later direct review of the same directory share an archive.
    // User-defined IDs may span several directories and deliberately keep their own identity.
    const group=idx.routing?.find(p=>p.id===id);
    const physical=group&&group.source!=='map'&&group.paths.length===1?key(path.resolve(idx.project,group.paths[0])):null;
    if(physical&&!inside(physical,idx.project))fail('Project boundary changed. Collect again.');
    const partition={id,physical,workspaceTotal:idx.total,pending:pending.length,shared:rows.filter(r=>r.shared).length};
    write(dir,'index.json',{...idx,partition,decisionRefs:changes(rows),routing:undefined,total:rows.length,batches,sessions,withEvidence:sessions.length,
      repeated:[...repeats.values()].filter(a=>a.length>1)});
    write(dir,'sources.private.json',Object.fromEntries(Object.entries(sources).filter(([k])=>parts.has(k))));
    projects.push({id,dir,decisionPoints:changes(rows).length,turns:rows.length,sessions:sessions.length,shared:partition.shared});
  }
  const result={out,projects,total:idx.total,shared,pending:pending.length,reasons};
  write(out,'routing.private.json',{...result,pendingRefs:pending,segments,decisions});
  console.log(JSON.stringify(result,null,2));
}
try{run()}catch(e){console.error(e.message);process.exitCode=1}
