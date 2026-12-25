import fs from 'node:fs';
import path from 'node:path';
import {inside,key,readJSON,hash,fail,clean} from './common.mjs';

export function projectId(id){
  if(typeof id!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)||id.length>44||
    /^(?:con|prn|aux|nul|com\d|lpt\d|pending|main)$/i.test(id))fail('Invalid project id. Use a short lowercase slug other than main or pending.');
  return id;
}
const markers=['.git','package.json','pyproject.toml','Cargo.toml','pom.xml','build.gradle','build.gradle.kts','go.mod','CMakeLists.txt','Makefile','settings.gradle','composer.json','pubspec.yaml'];
const slash=p=>p.split(path.sep).join('/');
const fold=s=>s.normalize('NFKC').toLowerCase();
const excluded=/^(?:\.|node_modules$|vendor$|build$|dist$|out$|target$|__pycache__$|coverage$)/i;

// All identifiers and paths here stay in the private collection. Never execute log commands.
export function router(scope,options,warnings){
  const root=scope.root,roots=[...scope.roots].sort((a,b)=>b.length-a.length);
  const projects=new Map(),names=new Map(),topDirs=new Set();
  function add(id,dir,aliases,source){
    if(!projects.has(id))projects.set(id,{id,paths:[],aliases:[],source});
    const item=projects.get(id);
    if(names.has(dir)&&names.get(dir)!==id)fail('Conflicting project path in map.');
    names.set(dir,id);
    if(!item.paths.includes(dir))item.paths.push(dir);
    for(const a of aliases){
      if(typeof a!=='string'||!a.trim()||a.length>100||/[\r\n]/.test(a))fail('Invalid project alias.');
      if(!item.aliases.includes(a))item.aliases.push(a);
    }
  }
  if(options.map){
    const m=readJSON(options.map);
    if(key(m.workspace)!==root||!Array.isArray(m.projects)||!m.projects.length)fail('Project map workspace must match the selected root.');
    for(const p of m.projects){
      const id=projectId(p.id);
      if(!Array.isArray(p.paths)||!p.paths.length||!Array.isArray(p.aliases||[]))fail('Invalid project paths/aliases.');
      for(const raw of p.paths){
        if(typeof raw!=='string'||!raw||path.isAbsolute(raw)||raw.split(/[\\/]/).includes('..'))fail('Use relative project paths.');
        const dir=key(path.resolve(root,raw.replace(/[\\/]?\*\*$/,'')));
        if(!dir||dir===root||!inside(dir,root)||/[*?]/.test(dir))fail('Project path escapes workspace or has unsupported wildcards.');
        add(id,slash(path.relative(root,dir)),[id,...(p.aliases||[])],'map');
      }
    }
  }
  let visited=0;
  function scan(dir,depth){
    if(++visited>600){if(visited===601)warnings.push('Project discovery reached 600 directories. Check the map.');return}
    let entries;
    try{entries=fs.readdirSync(dir,{withFileTypes:true})}catch{return}
    if(depth&&!options.map&&entries.some(e=>markers.includes(e.name)||/\.(?:sln|csproj|xcodeproj)$/i.test(e.name))){
      if(!scope.match(dir))return;
      const rel=slash(path.relative(root,dir)),base=path.basename(dir);
      const slug=fold(base).replace(/[^a-z0-9]+/g,'-').slice(0,28).replace(/^-|-$/g,'')||'project';
      add(slug+'-'+hash(rel).slice(0,8),rel,[base],'manifest');
      return;
    }
    if(depth>=3)return;
    for(const e of entries){
      if(!e.isDirectory()||e.isSymbolicLink()||excluded.test(e.name))continue;
      if(!depth&&topDirs.size<600)topDirs.add(e.name);
      if(!options.map&&visited<=600)scan(path.join(dir,e.name),depth+1);
    }
  }
  scan(root,0);
  // In a loose workspace, sibling folders may have no build manifests at all.
  // Require a workspace request and keep the weaker source of the suggestion visible.
  if(options.workspace&&!options.map&&!projects.size&&topDirs.size>1&&topDirs.size<=80&&
    !markers.some(m=>fs.existsSync(path.join(root,m)))){
    for(const folder of topDirs){
      if(/^(?:src|lib|docs?|tests?|scripts?|assets|tools?|bin|public|resources|examples|config|data|shared|common)$/i.test(folder))continue;
      const slug=fold(folder).replace(/[^a-z0-9]+/g,'-').slice(0,28).replace(/^-|-$/g,'')||'project';
      add(slug+'-'+hash(folder).slice(0,8),folder,[folder],'folder');
    }
  }
  const paths=[...names].sort(([a],[b])=>b.length-a.length);
  function relative(candidate,cwd){
    if(typeof candidate!=='string'||!candidate||candidate.includes('\0')||!cwd)return;
    const abs=path.resolve(cwd,candidate);
    if(!roots.some(r=>inside(process.platform==='win32'?abs.toLowerCase():abs,r)))return;
    const k=key(abs),base=roots.find(r=>inside(k,r));
    if(base&&scope.match(k))return slash(path.relative(base,k));
  }
  const locate=rel=>paths.find(([p])=>rel===p||rel?.startsWith(p+'/'))?.[1];
  const matchWord=(text,s)=>{
    const w=fold(s);
    if(w.length<2)return false;
    if(!/^[a-z0-9_. -]+$/.test(w))return text.includes(w);
    return new RegExp('(?:^|[^a-z0-9_])'+w.replace(/\./g,'\\.')+'(?=$|[^a-z0-9_])').test(text);
  };
  function classify(cwd,touches,user){
    const sub=relative(cwd,cwd),work=locate(sub),mentioned=new Set(),files=new Set(),hints=new Set();
    const msg=fold(user);
    for(const p of projects.values())if([...p.aliases,...p.paths].some(a=>matchWord(msg,a)))mentioned.add(p.id);
    for(const raw of touches){
      const rel=relative(raw,cwd),id=locate(rel);
      if(id)files.add(id);
      if(rel&&rel.includes('/'))hints.add(clean(rel.split('/')[0]).slice(0,64));
    }
    if(sub)hints.add(clean(sub.split('/')[0]).slice(0,64));
    const evidence=new Set([...files,...mentioned]);
    if(work)evidence.add(work);
    let id=evidence.size===1?[...evidence][0]:evidence.size?'pending':projects.size?'pending':'main';
    const reason=evidence.size>1?'mixed':files.size?'file':work?'cwd':mentioned.size?'mention':id==='main'?'workspace':'unknown';
    if(reason==='workspace'||reason==='unknown'){
      for(const a of topDirs)if(hints.size<8&&matchWord(msg,a))hints.add(clean(a).slice(0,64));
    }
    return {id,reason,candidates:[...evidence],hints:[...hints].slice(0,8)};
  }
  return {classify,projects:[...projects.values()]};
}

// Extract only structured working directories and edited paths. Ignore the command and its output.
export function touches(p,add){
  if(p.type==='exec_command_end'||p.type==='CommandExecution')add(p.cwd);
  if(p.type==='patch_apply_end'||p.type==='FileChange'){
    if(Array.isArray(p.changes))for(const c of p.changes)add(c.path);
    else for(const f of Object.keys(p.changes||{}))add(f);
  }
  if(p.type==='function_call'&&['exec_command','apply_patch'].includes(p.name)){
    try{const a=JSON.parse(p.arguments);add(a.workdir);if(p.name==='apply_patch')patch(a.input,add)}catch{}
  }
  if(p.type==='custom_tool_call'&&p.name==='apply_patch')patch(p.input,add);
  if(p.type==='tool_use'&&['Edit','MultiEdit','Write','NotebookEdit'].includes(p.name))add(p.input?.file_path||p.input?.notebook_path);
}
function patch(s,add){
  if(typeof s==='string')for(const m of s.matchAll(/^\*\*\* (?:Update File|Add File|Delete File|Move to): (.+)$/gm))add(m[1].trim());
}
