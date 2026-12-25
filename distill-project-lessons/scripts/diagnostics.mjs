import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {absolute,digest,guard,here,readConfig,regular,same,settings,stat,validateTarget} from './settings.mjs';

const tool='distill-project-lessons';
const active=path.join(here,'SKILL.md');
const configPath=path.join(here,'config.json');
const unique=items=>items.filter((p,i)=>items.findIndex(x=>same(x,p))===i);
const warning=(code,message,extra={})=>({code,message,...extra});
const home=os.homedir();
export const marker=path.join(here,'.last-library.local.json');
const fallback=path.join(home,'.distill-project-lessons','library');

function roots(check,warnings){
  const paths=[here];
  const bases=['.codex','.agents','.agent','.claude'].map(d=>path.join(home,d));
  for(const v of [process.env.CODEX_HOME,process.env.CLAUDE_CONFIG_DIR])if(v&&absolute(v))bases.push(path.resolve(v));
  if(path.basename(path.dirname(here))==='skills')bases.push(path.resolve(here,'../..'));
  else bases.push(path.dirname(here));
  for(const b of unique(bases)){
    const root=path.join(b,'skills');
    paths.push(path.join(b,tool),path.join(root,tool),path.join(root,'skills',tool));
    // Renamed folders can have the same invocation name. Read only the header of direct children.
    try{
      guard(root);
      if(!stat(root)?.isDirectory())continue;
      for(const item of fs.readdirSync(root,{withFileTypes:true})){
        if(!item.isDirectory()||item.isSymbolicLink()||item.name.startsWith('.')||item.name===tool)continue;
        const file=path.join(root,item.name,'SKILL.md');
        try{
          if(!stat(file)?.isFile())continue;
          const fd=fs.openSync(file,'r'),buf=Buffer.alloc(3000);
          try{
            const head=buf.toString('utf8',0,fs.readSync(fd,buf,0,buf.length,0));
            if(sameName(head))paths.push(path.dirname(file));
          }finally{fs.closeSync(fd)}
        }catch{continue}
      }
    }catch(e){warnings.push(warning('UNCHECKED_ROOT','未能安全检查同名副本。',{dir:root,detail:e.message}))}
  }
  if(check)paths.push(path.resolve(check));
  return unique(paths);
}
function sameName(head){
  const header=/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(head);
  return header&&/^name:\s*['"]?distill-project-lessons['"]?\s*$/m.test(header[1]);
}
function copies(check,warnings){
  const found=[];
  for(const dir of roots(check,warnings)){
    try{
      const file=path.join(dir,'SKILL.md');
      if(!stat(dir))continue;
      const bytes=regular(file);
      if(!bytes||!sameName(bytes.toString('utf8').slice(0,3000)))continue;
      const cfg=path.join(dir,'config.json');
      const c={entry:file,executing:same(file,active),hash:digest(bytes),config:stat(cfg)?cfg:null};
      if(!c.executing){
        if(c.config){
          try{
            const other=readConfig(cfg);
            c.auto_install=other?.auto_install;
            c.sameConfig=!!stat(configPath)&&digest(regular(cfg))===digest(regular(configPath));
          }catch(e){c.configError=e.message}
        }
        const client=p=>p.split(path.sep).some(s=>s.toLowerCase()==='.claude')?'claude':'codex';
        const misplaced=path.basename(path.dirname(dir))!=='skills'||path.basename(path.resolve(dir,'../..'))==='skills';
        const code=misplaced?'MISPLACED_COPY':client(dir)!==client(here)?'OTHER_CLIENT_COPY':'POSSIBLE_DUPLICATE';
        warnings.push(warning(code,misplaced?'发现层级异常的同名副本，核对你编辑的配置。':
          code==='OTHER_CLIENT_COPY'?'另一客户端有独立副本，配置可能不同。':'发现另一份同名技能，核对实际加载路径，不自动选择。',{file,config:c.config,configError:c.configError}));
      }
      found.push(c);
    }catch(e){warnings.push(warning('UNCHECKED_COPY','无法安全检查候选位置。',{dir,detail:e.message}))}
  }
  return found;
}
function libraryAt(dir){
  guard(dir);
  const file=path.join(dir,'registry.json');
  const registered=stat(file)?.isFile()||false;
  const history=['projects','skills'].some(name=>{
    const p=path.join(dir,name);
    return stat(p)?.isDirectory()&&fs.readdirSync(p,{withFileTypes:true}).some(x=>x.isDirectory()&&!x.isSymbolicLink());
  });
  let counts=null;
  if(registered){
    let db;
    try{db=JSON.parse(regular(file).toString('utf8').replace(/^\uFEFF/,''))}catch{throw Error('无法读取经验库注册表，请检查文件或备份。')}
    if(!['lessons','skills','prompts'].every(k=>Array.isArray(db[k])))throw Error('无法核对旧注册表结构。');
    counts={lessons:db.lessons.length,prompts:db.prompts.length,skills:db.skills.length};
  }
  const hasData=!!history||!!counts&&Object.values(counts).some(x=>x>0);
  const state=registered?(hasData?'registry':'empty-registry'):history?'partial':!stat(dir)?'missing':
    fs.readdirSync(dir).length?'other-files':'empty';
  return {dir,registered,history,hasData,counts,state};
}
function localConfig(cfg){return !cfg.config||same(cfg.config,configPath)}
function lastLocation(){
  const data=regular(marker);
  if(!data)return null;
  const json=JSON.parse(data.toString());
  if(json?.owner!==tool||json.format!==1||!absolute(json.root))throw Error('Invalid local history');
  return {root:json.root,hash:digest(data)};
}
// Track successful use for this installed copy only. Never write beside an external configuration.
export function remember(cfg,atomic){
  if(!localConfig(cfg)||!stat(path.join(cfg.root,'registry.json')))return;
  const last=lastLocation();
  if(last&&same(last.root,cfg.root))return;
  atomic(marker,Buffer.from(JSON.stringify({owner:tool,format:1,root:cfg.root})+'\n'),last?.hash??null);
}
function migration(cfg,previous,warnings){
  let last;
  try{last=lastLocation()?.root}catch{warnings.push(warning('INVALID_MARKER','上次经验库记录无法读取，已忽略。'))}
  const dirs=[previous&&path.resolve(previous),last,fallback].filter(Boolean);
  if(!localConfig(cfg)){
    try{dirs.push(settings(undefined,true).root)}catch{}
  }
  const current=libraryAt(cfg.root);
  if(current.state==='partial'||current.state==='other-files')
    warnings.push(warning('CHECK_CONTENTS','当前目录非空但没有注册表，请核对内容后再归档。',{dir:cfg.root}));
  for(const dir of unique(dirs)){
    if(same(dir,cfg.root))continue;
    try{
      const prior=libraryAt(dir);
      if(!prior.hasData){
        if(previous&&same(dir,path.resolve(previous)))warnings.push(warning('PREVIOUS_NOT_FOUND','指定的旧目录缺少可识别的库。',{dir}));
        continue;
      }
      if(current.hasData&&!previous&&last&&same(last,cfg.root))continue;
      warnings.push(warning(current.hasData?'LIBRARY_SWITCH':'MIGRATION_NEEDED',
        current.hasData?'两个目录都有经验，先比较版本和内容，切勿整库覆盖。':
        '检测到已有经验库。切换 output_dir 不会搬迁数据。请先备份、复制整库并核验，或明确选择另建空库。',
        {previous:dir,previousCounts:prior.counts,current:cfg.root,state:current.state}));
    }catch(e){warnings.push(warning('UNCHECKED_LIBRARY','未能安全检查旧库。',{dir,detail:e.message}))}
  }
  return current;
}
export function diagnose(config,{previous,check,known}={}){
  const file=config?path.resolve(config):configPath;
  const warnings=[],errors=[];
  const report={activeEntry:active,configPath:file,source:config?'explicit':'beside-skill',warnings,errors};
  report.copies=copies(check,warnings);
  try{
    const cfg=known||settings(config);
    report.source=cfg.config?report.source:'defaults';
    const opts=cfg.options;
    report.auto_install=opts.auto_install;
    report.install_targets=opts.install_targets;
    report.auto_update=cfg.auto_update;
    report.targets=cfg.targets;
    report.skipped=cfg.skipped;
    if(!cfg.config&&stat(file+'.txt'))warnings.push(warning('WRONG_EXTENSION','检测到 config.json.txt，实际使用默认值。',{file:file+'.txt'}));
    const sample=path.join(here,'config.example.json');
    try{
      const t=readConfig(sample);
      if(t.auto_install||t.output_dir||t.install_targets?.codex||t.install_targets?.claude||t.skill_paths?.codex||t.skill_paths?.claude)
        warnings.push(warning('TEMPLATE_EDITED','模板含个人设置。请核对实际生效的 config.json，不要把模板当成个人配置。',{file:sample}));
    }catch(e){warnings.push(warning('TEMPLATE_UNREADABLE',e.message))}
    if(same(file,sample))warnings.push(warning('TEMPLATE_SELECTED','指定了随包模板，请核对个人配置路径。'));
    for(const k of ['codex','claude']){
      const target=cfg.targets[k];
      if(target){
        if(path.basename(target).toLowerCase()!=='skills')
          warnings.push(warning('CUSTOM_TARGET','自定义技能父目录，请核对客户端是否加载该目录。',{platform:k,target}));
        if(!stat(target))warnings.push(warning('TARGET_MISSING','目标尚不存在，首次安装时才创建。',{platform:k,target}));
      }else if(opts.auto_install&&opts.install_targets[k]){
        errors.push(warning('INVALID_TARGET',cfg.skipped[k],{field:'skill_paths.'+k}));
      }else if(opts.skill_paths[k]){
        try{
          const candidate=absolute(opts.skill_paths[k]);
          if(!candidate)throw Error('需要有效的绝对路径。');
          validateTarget(k,candidate,cfg.root,cfg.targets);
        }catch(e){warnings.push(warning('DISABLED_TARGET',e.message,{field:'skill_paths.'+k}))}
      }
    }
    if(opts.auto_install&&!Object.values(opts.install_targets).some(Boolean))
      warnings.push(warning('NO_TARGET','已打开总开关，但未启用任何平台。'));
    if(!opts.auto_install&&Object.values(opts.install_targets).some(Boolean))
      warnings.push(warning('INSTALL_OFF','平台已选中，但自动安装总开关关闭。'));
    report.library=migration(cfg,previous,warnings);
  }catch(e){errors.push(warning('INVALID_CONFIG',e.message,{file}))}
  report.ok=!errors.length;
  return report;
}
