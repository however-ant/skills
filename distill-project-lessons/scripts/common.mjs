import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

export const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,16);
export function fail(msg){throw new Error(msg)}
export function readJSON(p){try{return JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''))}
  catch{fail('JSON 文件无法读取或格式错误，请检查文件和编码。')}}
export function write(dir,name,s){
  fs.writeFileSync(path.join(dir,name),typeof s==='string'?s:JSON.stringify(s,null,2)+'\n',{flag:'wx',mode:0o600});
}
export function fresh(out){
  if(!out) return fs.mkdtempSync(path.join(os.tmpdir(),'project-lessons-'));
  const p=path.resolve(out);
  if(fs.existsSync(p))fail('输出目录已存在，为避免覆盖请指定全新目录。');
  fs.mkdirSync(path.dirname(p),{recursive:true});
  fs.mkdirSync(p,{mode:0o700}); return p;
}
export function key(v){
  if(typeof v!=='string'||!v.trim())return '';
  if(process.platform==='win32') v=v.replace(/^\\\\\?\\UNC\\/i,'\\\\').replace(/^\\\\\?\\/,'');
  if(!path.isAbsolute(v))return '';
  let p=path.resolve(v);
  try {p=fs.realpathSync.native(p)} catch {}
  return process.platform==='win32'?p.toLowerCase():p;
}
export const inside=(p,r)=>p===r||p.startsWith(r+path.sep);
function git(cwd,args){
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^GIT_/i.test(k)));
  try{return execFileSync('git',['-C',cwd,...args],{encoding:'utf8',env,windowsHide:true,timeout:5000,stdio:['ignore','pipe','ignore']})}
  catch{return ''}
}
export function scope(opt){
  const start=key(path.resolve(opt.project||'.'));
  if(!start||!fs.statSync(start,{throwIfNoEntry:false})?.isDirectory())fail('请指定存在的项目目录。');
  const top=(opt.folder||opt.workspace)?'':key(git(start,['rev-parse','--show-toplevel']).trim());
  const root=top||start, roots=new Set([root]);
  if(top){
    const items=git(top,['worktree','list','--porcelain','-z']).split('\0');
    for(const item of items)if(item.startsWith('worktree ')){
      const dir=key(item.slice(9));
      if(dir&&fs.existsSync(dir))roots.add(dir);
    }
  }
  for(const other of opt.include||[])roots.add(key(path.resolve(other)));
  for(const r of roots){
    if(!r||r===path.parse(r).root||r===key(os.homedir())||r===key(path.join(os.homedir(),'.codex'))||r===key(path.join(os.homedir(),'.claude')))
      fail('范围过宽，请将 --project 指向具体项目，必要时加 --folder。');
  }
  const memo=new Map();
  function match(cwd){
    if(!cwd||typeof cwd!=='string')return false;
    if(memo.has(cwd))return memo.get(cwd);
    const p=key(cwd);
    const found=[...roots].some(r=>{
      if(!inside(p,r))return false;
      for(let dir=p;dir!==r;dir=path.dirname(dir)){
        if((!opt.workspace&&fs.existsSync(path.join(dir,'.git')))||path.dirname(dir)===dir)return false;
      }
      return true;
    });
    memo.set(cwd,found);return found;
  }
  return {root,roots:[...roots],mode:top?'git':'folder',match};
}

// Only bounded lines are decoded. Skip large embedded images and tool responses.
export const canReadZstd=typeof zlib.createZstdDecompress==='function';
export async function* records(file,meta=false){
  let parts=[],size=0,skip=false,n=0,bytes=0;
  const max=meta?4*1024*1024:8*1024*1024;
  const compressed=/\.zst$/i.test(file);
  if(compressed&&!canReadZstd)fail('此 Node.js 不支持 zstd。');
  const source=fs.createReadStream(file,{highWaterMark:meta?16384:131072});
  const stream=compressed?zlib.createZstdDecompress():source;
  if(compressed){
    source.on('error',e=>stream.destroy(e));
    source.pipe(stream);
  }
  function decode(){
    ++n;let row=null;
    if(!skip){
      const s=Buffer.concat(parts,size).toString('utf8').replace(/^\uFEFF/,'').trim();
      if(!s)return {n,blank:true};
      try{row=JSON.parse(s)}catch{}
    }
    return {n,row,issue:skip?'oversize':!row?'invalid':null};
  }
  try{
    for await(const chunk of stream){
      let start=0;
      while(start<chunk.length){
        const nl=chunk.indexOf(10,start),end=nl<0?chunk.length:nl;
        size+=end-start; bytes+=end-start;
        if(size>max){skip=true;parts=[]}
        if(!skip)parts.push(chunk.subarray(start,end));
        if(meta&&bytes>max)return;
        if(nl<0)break;
        const entry=decode();parts=[];size=0;skip=false;start=nl+1;
        if(!entry.blank)yield entry;
        if(meta&&n>=64)return;
      }
    }
    if(size){const entry=decode();if(!entry.blank)yield entry}
  }finally{source.destroy();stream.destroy()}
}

export function clean(input,roots=[]){
  let s=String(input).replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g,'');
  s=s.replace(/[A-Za-z0-9+/_=-]{140,}/g,'[长串已省略]').replace(/-----BEGIN [^\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^\n]*PRIVATE KEY-----|$)/gi,'[已隐藏密钥]')
     .replace(/(?:https?|ssh|ftp|file):\/\/[^\s<>"'，。；）]+/gi,'[链接]')
     .replace(/\b(?:sk-[a-z0-9_-]{10,}|gh[pousr]_[a-z0-9_]{12,}|github_pat_[\w-]+|AKIA[A-Z0-9]{16}|xox[baprs]-[\w-]+|eyJ[\w-]+\.[\w-]+\.[\w-]+)\b/gi,'[凭据]')
     .replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{6,}/gi,'[凭据]')
     .replace(/(?:["']?(?:[\w-]{0,40}(?:api[_-]?key|secret|password|passwd|access[_-]?token|token|authorization|cookie|private[_-]?key)|口令|密码|密钥|令牌)["']?\s*[:=：]\s*)[^\n]+/gi,'[敏感字段]')
     .replace(/[A-Z0-9._%+-]{1,100}@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[邮箱]')
     .replace(/(?<!\d)(?:\+?86[- ]?)?1[3-9]\d{9}(?!\d)/g,'[电话]')
     .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g,'[地址]')
     .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi,'[标识]');
  for(const r of roots){
    if(!r)continue;
    for(const v of new Set([r,r.replaceAll('\\','/')]))s=s.replace(new RegExp(v.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'),'gi'),'{项目目录}');
  }
  return s.replace(/(?:[A-Za-z]:[\\/]|\\\\[^\\\s]+\\|\/(?:Users|home|mnt|private|var|tmp|opt|etc|root|srv|data|workspace)\/|~[\\/])[^\n"'<>|，。；）]+/g,'[本机路径]')
    .replace(/(?:data:[^,;\s]+;base64,)?[A-Za-z0-9+/_=-]{100,}/g,'[长串已省略]').trim();
}
