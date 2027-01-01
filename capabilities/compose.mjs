// Plot compose: a declaration becomes recipes, and the seed acquires them.
//
//   "seeds": { "bank": "bank", "python": ["requests==2.32.3"], "node": ["express@^4"] }
//
// Nothing is installed here. The seed acquires a pinned CPython, then the tool that assembles
// layers, then the layers: each one an ordinary capability in the grave that the next builds on.
// With a bank, packages come only from the bank. Without one, the acquired CPython's own pip
// fetches them. No host Python and no virtual environment are involved.
import * as f from 'node:fs';
import * as p from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {loadRecipes,detect} from './bootstrap.mjs';
import {planClosure,serialize} from './cartographer.mjs';
import {planWheels} from './assembler.mjs';

const self=fileURLToPath(import.meta.url),here=p.dirname(self);
const NAMES=['python','assembler','python-packages','npm'];
const fail=m=>{throw Error(m)};
const sha=x=>createHash('sha256').update(x).digest('hex');
const one=(v,x)=>v==='*'||v===x||Array.isArray(v)&&v.includes(x);
const isList=x=>x===undefined||Array.isArray(x)&&x.every(s=>typeof s==='string'&&s.trim());
// Atomic rewrite that keeps the file's own mode; a new file is private.
function replace(file,text){const t=file+'.'+randomUUID(),fd=f.openSync(t,'wx',0o600);try{f.writeFileSync(fd,text);if(f.existsSync(file))f.fchmodSync(fd,f.statSync(file).mode&0o777);f.fsyncSync(fd)}finally{f.closeSync(fd)}f.renameSync(t,file)}

// A Plot tool as a capability: copied into the grave, and a changed source is a new object.
const tool=file=>{const source=p.join(here,file);return {install:[{cmd:'node',args:['-e',"require('node:fs').copyFileSync(process.argv[1],process.argv[2])",source,file,sha(f.readFileSync(source))]}]}};

// True when the grave holds a finished object built from exactly this runtime recipe.
function held(root,recipe){const dir=p.join(root,'.grave','objects'),want=JSON.stringify([recipe.url,recipe.sha256]);
 try{return f.readdirSync(dir).some(n=>{if(!n.startsWith('python-'))return false;try{const c=JSON.parse(JSON.parse(f.readFileSync(p.join(dir,n,'.plot.json'),'utf8')).key)[0].python;return JSON.stringify([c.url,c.sha256])===want}catch{return false}})}catch{return false}}

// The CPython this host acquires: from the bank or a bootstrap kit that holds the pinned archive, else the pinned URL.
// The recipe already written for the same archive is kept while the grave holds it or its source still answers,
// so an acquired runtime is not fetched again because a different source would also do.
export function pinnedRuntime(bank,offline=false,kit=null,prior=null,root=null){
 const h=detect(),r=loadRecipes().python,a=r.artifacts.find(a=>one(a.platform,h.platform)&&one(a.arch,h.arch)&&(a.libc==null||a.libc===h.libc));
 if(!a)fail(`no pinned CPython for ${h.platform}-${h.arch}; give seeds.runtime your own python recipe, e.g. {"depth":"shallow"}`);
 if(prior?.sha256===a.sha256&&(root&&held(root,prior)||f.existsSync(prior.url)||!offline&&/^https:/.test(prior.url)))return prior;
 const local=[bank,kit].map(d=>d&&p.join(p.resolve(d),a.file)).find(x=>x&&f.existsSync(x)),url=local||(offline?fail(`offline: put ${a.file} in the bank or a kit`):a.url);
 return {depth:'deep',url,sha256:a.sha256,version:r.version,exe:a.exe||r.exe[h.platform==='win32'?'win32':'posix']};
}

// A plan names its files; directory packages carry no digest, so their bytes are folded in here.
// The plan is stored under its own digest: changed bank contents give a new recipe and a new object.
function treeDigest(dir){const h=createHash('sha256');(function walk(rel){for(const e of f.readdirSync(p.join(dir,rel),{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){const r=rel?rel+'/'+e.name:e.name;if(e.name==='node_modules'||e.name==='.git')continue;if(e.isDirectory())walk(r);else if(e.isFile())h.update(r+'\0'+sha(f.readFileSync(p.join(dir,r)))+'\n')}})('');return h.digest('hex')}
function keep(root,plan,what){
 if(!plan.ok)fail(`${what} plan failed: `+plan.diagnostics.map(d=>d.detail).join('; '));
 const text=serialize({...plan,contents:plan.nodes.filter(n=>n.source?.kind==='dir').map(n=>[n.id,treeDigest(n.source.path)])}),dir=p.join(root,'.grave','plans'),file=p.join(dir,sha(text)+'.json');
 f.mkdirSync(dir,{recursive:true,mode:0o700});if(!f.existsSync(file))replace(file,text);return file;
}

export function declaration(s){
 if(!s||typeof s!=='object'||Array.isArray(s))fail('no seeds declaration: add "seeds" to manifest.json or pass one');
 const unknown=Object.keys(s).filter(k=>!['bank','python','node','runtime'].includes(k));if(unknown.length)fail('unknown seeds key: '+unknown.join(', '));
 if(!isList(s.python)||!isList(s.node))fail('seeds.python and seeds.node are arrays of package specs');
 if(s.python===undefined&&s.node===undefined)fail('seeds declares neither python nor node packages');
 if(s.node?.length&&!s.bank)fail('node packages are composed from a bank: set seeds.bank to a directory of package folders or npm pack archives');
 return s;
}

// Writes the recipes for one declaration and has the seed provision view `name` from them.
// The default view's recipes stay in manifest.json; a named view is built and the manifest restored.
export async function compose({root,name='default',seeds,offline=false,kit=null,core=p.join(here,'..','main.js'),say=()=>{}}){
 root=f.realpathSync(root);
 const file=p.join(root,'manifest.json'),original=f.readFileSync(file,'utf8'),m=JSON.parse(original),s=declaration(seeds??m.seeds),bank=s.bank?f.realpathSync(p.resolve(root,s.bank)):null;
 const owned=new Set(m.composed||[]),mine=Object.fromEntries(Object.entries(m.capabilities||{}).filter(([k])=>!owned.has(k)));
 const tenant=m.tenants?.python,wantsPython=s.python!==undefined;
 if(wantsPython&&tenant?.packages?.length)fail('declare Python packages once: tenants.python.packages or seeds.python');
 for(const k of NAMES)if(mine[k])fail(`capability "${k}" is already declared in manifest.json; compose needs that name`);
 const use=(m.environment?.use??(tenant?[]:Object.keys(mine))).filter(k=>!owned.has(k));
 const {tenants,composed:_,...rest}=m,{python:__,...others}=tenants||{};
 const base=wantsPython?{...rest,...Object.keys(others).length?{tenants:others}:{}}:{...rest,...tenants?{tenants}:{}};
 const defs={},tops=[];
 const write=()=>replace(file,JSON.stringify({...base,capabilities:{...mine,...defs},environment:{...m.environment,use:[...use,...tops]},composed:Object.keys(defs),...name==='default'?{seeds:s}:{}},null,2)+'\n');
 const {openPlot}=await import(pathToFileURL(core).href),plot=openPlot(root);
 let done=false;
 try{
  if(bank)defs.assembler=tool('assembler.mjs');
  const assemble=(plan,extra=[])=>[{cmd:'node',args:['${cap:assembler}/assembler.mjs','assemble','--into','${stage}','--bank',bank,'--plan',plan,...extra]}];
  if(wantsPython){
   defs.python={python:s.runtime??pinnedRuntime(bank,offline,kit,owned.has('python')?m.capabilities.python?.python:null,root)};write();
   say('acquiring the Python runtime');
   const runtime=await plot.provision('_seed',{use:['python']});
   if(bank&&s.python.length){
    say(`planning ${s.python.length} Python requirement(s) from the bank`);
    const plan=keep(root,planWheels({bank,target:runtime.python,requirements:s.python}),'wheel'),exe=p.relative(runtime.assets.python.path,runtime.python).split(p.sep).join('/');
    defs['python-packages']={needs:['python','assembler'],install:assemble(plan,['--python','${cap:python}/'+exe])};
   }else{
    offline&&s.python.length&&fail('offline: Python packages need a bank');
    defs['python-packages']={needs:['python'],packages:s.python,pip:tenant?.pip||[]};
   }
   tops.push('python-packages');
  }
  if(s.node?.length){
   say(`planning ${s.node.length} Node requirement(s) from the bank`);
   defs.npm={needs:['assembler'],install:assemble(keep(root,planClosure({corpus:bank,requested:s.node}),'npm'))};
   tops.push('npm');
  }
  write();
  say(`acquiring view "${name}"`);
  const view=await plot.provision(name);
  done=true;
  return {view:name,runtime:view.python??null,packages:view.assets['python-packages']?.path??null,npm:view.assets.npm?.path??null,objects:Object.fromEntries(Object.entries(view.assets).map(([k,v])=>[k,p.basename(v.path)]))};
 }finally{if(!done||name!=='default')replace(file,original)}
}

if(process.argv[1]&&f.realpathSync(process.argv[1])===self){
 try{
  const a=process.argv.slice(2),flags={root:p.dirname(here)};
  while(a[0]?.startsWith('--')){const k=a.shift();if(k==='--root')flags.root=p.resolve(a.shift()??fail('--root needs a directory'));else if(k==='--offline')flags.offline=true;else fail('usage: compose.mjs [--root DIR] [--offline] [VIEW] [SEEDS-JSON]')}
  const name=a.shift()||'default',text=a.join(' ');
  console.log(JSON.stringify(await compose({...flags,name,seeds:text?JSON.parse(text):undefined,say:m=>process.stderr.write('[compose] '+m+'\n')})));
 }catch(e){console.error('[plot compose] '+e.message);process.exitCode=1}
}
