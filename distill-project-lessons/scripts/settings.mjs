import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {readJSON,fail,inside} from './common.mjs';

export const digest = data => createHash('sha256').update(data).digest('hex');
const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const platforms = ['codex','claude'];

export function skillName(name){
  if(typeof name!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)||name.length>64||
     /^(?:con|prn|aux|nul|com\d|lpt\d|synced|distill-project-lessons)$/i.test(name))
    fail('workflow.name 应使用小写英文、数字和单连字符，不得覆盖复盘技能或使用保留名称。');
  return name;
}
export function stat(p){
  const s=fs.lstatSync(p,{throwIfNoEntry:false});
  if(s?.isSymbolicLink())fail('拒绝通过符号链接或目录联接读写 '+p);
  return s;
}
export function guard(p){
  let dir=path.resolve(p);
  while(true){
    stat(dir);
    const up=path.dirname(dir);
    if(up===dir)break;
    dir=up;
  }
  return p;
}
export function regular(p){
  guard(p);
  const s=stat(p);
  if(s&&(!s.isFile()||s.nlink>1))fail('目标不是独立普通文件 '+p);
  return s?fs.readFileSync(p):null;
}
function absolute(raw){
  if(typeof raw!=='string'||!raw.trim()||!path.isAbsolute(raw.trim())||raw.trim()!==raw||
      raw.includes('\0')||/(?:^|[\\/])\.\.(?:[\\/]|$)|[<>*?"|]|%[^%]+%|\$\{/.test(raw))return null;
  if(process.platform==='win32'&&!/^[A-Za-z]:[\\/]/.test(raw))return null;
  const p=path.resolve(raw);
  return p===path.parse(p).root||same(p,os.homedir())?null:p;
}
const norm = p => process.platform==='win32'?p.toLowerCase():p;
const same = (a,b) => norm(a)===norm(b);
const overlaps = (a,b) => inside(norm(a),norm(b))||inside(norm(b),norm(a));
function object(x,label,keys){
  if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!keys.includes(k)))
    fail(label+' 配置无效，请对照 config.example.json。');
}
export function settings(config,noInstall=false){
  const file=config?path.resolve(config):path.join(here,'config.json');
  const template=path.join(here,'config.example.json');
  const defaults=readJSON(template);
  // A repository template can never opt a user into a write destination.
  defaults.output_dir=''; defaults.auto_install=false;
  defaults.install_targets={codex:false,claude:false}; defaults.skill_paths={codex:'',claude:''};
  defaults.auto_update={"enabled":true,"on_lesson_added":true,"on_lesson_modified":true,"on_lesson_retired":true,"on_lesson_merged":true,"sync_installed_skills":true,"protect_manual_changes":true};
  const exists=!!stat(file);
  if(config&&!exists)fail('找不到指定的配置文件。');
  const raw=exists?readJSON(file):{};
  object(raw,'顶层',Object.keys(defaults));
  const cfg={...defaults,...raw};
  for(const k of ['install_targets','skill_paths']){
    object(cfg[k],k,platforms);
    cfg[k]={...defaults[k],...cfg[k]};
  }
  object(cfg.auto_update,'auto_update',Object.keys(defaults.auto_update));
  cfg.auto_update={...defaults.auto_update,...cfg.auto_update};
  for(const v of [...Object.values(cfg.auto_update),cfg.auto_install,cfg.generate_multiple_skills,...Object.values(cfg.install_targets)])
    if(typeof v!=='boolean')fail('开关必须填写布尔值 true 或 false。');
  if(!['ask','skip'].includes(cfg.on_conflict))fail('on_conflict 只支持 ask 或 skip。');
  const root=cfg.output_dir===''?path.join(os.homedir(),'.distill-project-lessons','library'):absolute(cfg.output_dir);
  if(!root||overlaps(root,here))fail('output_dir 应指向技能目录以外的独立绝对路径，或留空。');
  guard(root);
  if(stat(root)&&!stat(root).isDirectory())fail('经验库位置不是文件夹。');
  const targets={},skipped={};
  // Installation roots always come from explicit user settings. Never infer or fill them.
  for(const platform of platforms){
    if(noInstall||!cfg.auto_install||!cfg.install_targets[platform]){
      skipped[platform]='未启用'; continue;
    }
    const target=absolute(cfg.skill_paths[platform]);
    if(!target){
      skipped[platform]='未填写有效绝对路径，请手填该平台技能目录';continue;
    }
    try{
      guard(target);
      if(overlaps(target,root)||inside(norm(target),norm(here))||same(target,path.join(os.homedir(),'.distill-project-lessons')))
        fail('与经验库或复盘工具目录冲突');
      if(stat(target)&&!stat(target).isDirectory())fail('不是目录');
      if(Object.values(targets).some(t=>overlaps(t,target)))fail('与另一平台路径重复或包含');
      targets[platform]=target;
    }catch(e){skipped[platform]=e.message}
  }
  return {root,auto_update:cfg.auto_update,config:exists?file:null,multiple:cfg.generate_multiple_skills,conflict:cfg.on_conflict,targets,skipped};
}
export function current(root,name){
  const dir=path.join(root,'skills',skillName(name));
  const bytes=regular(path.join(dir,'SKILL.md'));
  const state=regular(path.join(dir,'state.json'));
  if(!bytes&&!state){
    if(stat(dir))fail('经验库已有未管理的同名目录，请检查 '+name);
    return null;
  }
  if(!state||!bytes)fail('经验库版本文件缺失，请先核对备份 '+name);
  const info=JSON.parse(state.toString('utf8'));
  if(info.hash!==digest(bytes)||!Number.isSafeInteger(info.revision)||info.revision<0||!Array.isArray(info.previous))
    fail('经验库技能曾被外部修改，已停止写入 '+name);
  return {...info,content:bytes.toString('utf8')};
}
export function extend(base,change,validate){
  if(!base||change.baseHash!==base.hash)fail('经验库版本变化或缺失，请重新 inspect 后再合并。');
  if(!Array.isArray(change.additions))fail('增量更新需要 additions 数组。');
  const normalize = s=>s.normalize('NFKC').trim().replace(/^[-*]\s+|\s+/g,'').replace(/[。.!！]$/,'').toLowerCase();
  const known=new Set(base.content.split('\n').map(normalize)),lines=[];
  for(const raw of change.additions){
    const line=validate(raw,'additions');
    if(/[\r\n]|^[-*#>]/.test(line))fail('每条新增经验应是一行纯文本。');
    const key=normalize(line);
    if(!key||known.has(key))continue;
    known.add(key);lines.push('- '+line);
  }
  if(!lines.length)return base.content;
  const section='## 补充经验';
  return base.content.trimEnd()+(base.content.includes('\n'+section+'\n')?'\n':'\n\n'+section+'\n\n')+lines.join('\n')+'\n';
}
