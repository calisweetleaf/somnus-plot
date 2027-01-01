// Composition, end to end, through the `plot` command on real processes: a declaration and a seed
// bank become recipes, the seed acquires a pinned CPython and builds the layers, and run, jobs,
// sessions and `up` all use them. The bank's wheels and npm packages are built here in plain Node,
// so no host Python, pip or npm is involved. Needs the pinned CPython archive for this host: taken
// from $PLOT_KIT or a bootstrap cache, otherwise downloaded once and checked against its sha256.
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {crc32} from 'node:zlib';
import {base,tar} from './helpers.mjs';
import {pinnedRuntime} from '../capabilities/compose.mjs';

const tmp=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'plot-compose-'))),home=path.join(tmp,'home'),proj=path.join(tmp,'proj'),bank=path.join(proj,'seeds'),root=path.join(proj,'.plot');
const cli=path.join(base,'adapters/cli/plot.mjs'),env={...process.env,PLOT_HOME:home};delete env.PLOT_ROOT;delete env.NODE_PATH;
fs.mkdirSync(bank,{recursive:true});
const plot=(args,o={})=>spawnSync(process.execPath,[cli,...args],{cwd:proj,env,encoding:'utf8',timeout:600000,...o});
const ok=(args,o)=>{const r=plot(args,o);assert.equal(r.status,0,`plot ${args.join(' ')}\n${r.stdout}\n${r.stderr}`);return r.stdout};
const json=(args,o)=>JSON.parse(ok(args,o));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const manifestText=()=>fs.readFileSync(path.join(root,'manifest.json'),'utf8'),view=(n='default')=>JSON.parse(fs.readFileSync(path.join(root,'.grave/envs',n+'.json'),'utf8'));
const objects=v=>Object.fromEntries(Object.entries(v.assets).map(([k,a])=>[k,path.basename(a.path)]));

// ---- a wheel is a stored ZIP with a digest record
function zip(entries){let parts=[],central=[],offset=0;for(const [name,data] of entries){const n=Buffer.from(name),crc=crc32(data),local=Buffer.alloc(30),head=Buffer.alloc(46);
  local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(0x21,12);local.writeUInt32LE(crc,14);local.writeUInt32LE(data.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(n.length,26);
  head.writeUInt32LE(0x02014b50,0);head.writeUInt16LE(3<<8|20,4);head.writeUInt16LE(20,6);head.writeUInt16LE(0x21,14);head.writeUInt32LE(crc,16);head.writeUInt32LE(data.length,20);head.writeUInt32LE(data.length,24);head.writeUInt16LE(n.length,28);head.writeUInt32LE((0o100644<<16)>>>0,38);head.writeUInt32LE(offset,42);
  parts.push(local,n,data);central.push(head,n);offset+=30+n.length+data.length}
 const dir=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);return Buffer.concat([...parts,dir,end])}
function wheel(name,version,source,{requires=[],entry}={}){const mod=name.replace(/-/g,'_'),info=`${mod}-${version}.dist-info`;
 const files=[[`${mod}.py`,source],[info+'/METADATA',`Metadata-Version: 2.1\nName: ${name}\nVersion: ${version}\n`+requires.map(r=>`Requires-Dist: ${r}\n`).join('')],[info+'/WHEEL','Wheel-Version: 1.0\nRoot-Is-Purelib: true\nTag: py3-none-any\n'],...entry?[[info+'/entry_points.txt',`[console_scripts]\n${entry}\n`]]:[]].map(([n,d])=>[n,Buffer.from(d)]);
 const record=files.map(([n,d])=>`${n},sha256=${createHash('sha256').update(d).digest('base64url')},${d.length}\n`).join('')+info+'/RECORD,,\n';
 fs.writeFileSync(path.join(bank,`${mod}-${version}-py3-none-any.whl`),zip([...files,[info+'/RECORD',Buffer.from(record)]]))}
const greet=text=>{fs.mkdirSync(path.join(bank,'greet'),{recursive:true});fs.writeFileSync(path.join(bank,'greet/package.json'),JSON.stringify({name:'greet',version:'1.0.0',main:'index.js',dependencies:{d:'^1'}}));fs.writeFileSync(path.join(bank,'greet/index.js'),`module.exports=${JSON.stringify(text)}+'+'+require('d')\n`)};

async function runtimeArchive(){
 const r=pinnedRuntime(null),file=decodeURIComponent(new URL(r.url).pathname.split('/').pop()),dirs=[process.env.PLOT_KIT,path.join(os.tmpdir(),'plot-bootstrap-kit'),path.join(os.tmpdir(),'plot-compose-cache')].filter(Boolean);
 const matches=x=>fs.existsSync(x)&&createHash('sha256').update(fs.readFileSync(x)).digest('hex')===r.sha256;
 let have=dirs.map(d=>path.join(d,file)).find(matches);
 if(!have){have=path.join(dirs.at(-1),file);fs.mkdirSync(dirs.at(-1),{recursive:true});console.log('fetching '+file);const res=await fetch(r.url);assert.ok(res.ok,'download '+res.status);fs.writeFileSync(have,Buffer.from(await res.arrayBuffer()));assert.ok(matches(have),'sha256 of the downloaded runtime')}
 fs.copyFileSync(have,path.join(bank,file));
}

let passed=0,failed=0;
const check=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name)}catch(e){failed++;console.log('FAIL '+name+'\n'+e.stack)}};
const declaration='{"bank":"seeds","python":["hello-plot"],"node":["greet"]}';
const useBoth='import hello_plot,sys;print(hello_plot.V,hello_plot.DEP)';
const job=async(args)=>{const {id}=json(['job','submit','default',...args]);for(let i=0;i<400;i++){const s=json(['job','inspect',id]);if(!['queued','running'].includes(s.state)){assert.equal(s.state,'succeeded',JSON.stringify(s));return json(['job','output',id]).text}await sleep(25)}throw Error('job deadline')};

try{
 await runtimeArchive();
 wheel('hello-plot','1.0','import plot_dep\nV="wheel"\nDEP=plot_dep.V\ndef main():\n print("entry",V)\n',{requires:['plot-dep ; python_version >= "3.8"','plot-win ; sys_platform == "win32"'],entry:'hello = hello_plot:main'});
 wheel('plot-dep','0.9','V="0.9"\n');wheel('plot-dep','1.0','V="1.0"\n');wheel('plot-win','1.0','V="win"\n');
 greet('npm');fs.writeFileSync(path.join(bank,'d-1.0.1.tgz'),tar([{name:'package/package.json',data:JSON.stringify({name:'d',version:'1.0.1'})},{name:'package/index.js',data:"module.exports='dep'\n"}]));
 ok(['init']);

 let first;
 await check('compose --offline acquires its own CPython, its assembler and both layers from the bank',()=>{
  const built=json(['compose','--offline',declaration]);first=objects(view());
  assert.deepEqual(Object.keys(first).sort(),['assembler','npm','python','python-packages']);
  assert.ok(built.runtime.startsWith(path.join(root,'.grave','objects')),'runtime is a grave object: '+built.runtime);
  const m=JSON.parse(manifestText());assert.equal(m.seeds.bank,'../seeds','a bank typed at the prompt is stored relative to the root');assert.equal(m.tenants,undefined);assert.equal(m.capabilities.python.python.depth,'deep');
 });
 await check('plot run imports the wheel and npm layers, uses the acquired interpreter and stays in the caller directory',()=>{
  const out=ok(['run','default','python','-c',useBoth+';import os;print(os.path.realpath(sys.base_prefix));print(os.getcwd())']).trim().split(/\r?\n/);
  assert.equal(out[0],'wheel 1.0');assert.ok(out[1].startsWith(path.join(root,'.grave','objects')),out[1]);assert.equal(fs.realpathSync.native(out[2]),proj);
  assert.equal(ok(['run','default','node','-e',"console.log(require('greet'))"]).trim(),'npm+dep');
  assert.equal(ok(['run','default','python','--entry','hello']).trim(),'entry wheel');
 });
 await check('plot run NAME python with no arguments is a console with the packages on its path',()=>{
  const r=plot(['run','default','python'],{input:'import hello_plot\nprint("console",hello_plot.V)\nexit(3)\n'});assert.equal(r.status,3,r.stderr);assert.match(r.stdout,/console wheel/);
 });
 await check('jobs import both layers; job start refreshes a resident recipe that names an older file',async()=>{
  const m=JSON.parse(manifestText()),digest=m.capabilities.resident.install[0].args[3];m.capabilities.resident.install[0].args[3]='older';fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify(m));
  json(['job','start']);assert.equal(JSON.parse(manifestText()).capabilities.resident.install[0].args[3],digest);
  assert.equal((await job(['python','-c',useBoth])).trim(),'wheel 1.0');assert.equal((await job(['node','-e',"console.log(require('greet'))"])).trim(),'npm+dep');
 });
 await check('sessions import both layers',()=>{
  json(['session','open','lab','--view','default']);
  try{assert.equal(json(['session','exec','lab','python','import hello_plot; hello_plot.DEP']).result,"'1.0'");assert.equal(json(['session','exec','lab','node',"require('greet')"]).result,"'npm+dep'")}
  finally{json(['session','close','lab'])}
 });
 await check('composing the same declaration again acquires nothing, even after the runtime archive leaves the bank',()=>{
  for(const f of fs.readdirSync(bank))if(f.startsWith('cpython-'))fs.rmSync(path.join(bank,f));
  const count=()=>fs.readdirSync(path.join(root,'.grave/objects')).length,before=count();json(['compose','--offline']);assert.deepEqual(objects(view()),first);assert.equal(count(),before);
 });
 await check('a named view takes other versions from the same bank and leaves the default and manifest.json alone',()=>{
  const before=manifestText();json(['compose','--offline','old','{"bank":"seeds","python":["plot-dep==0.9"]}']);assert.equal(manifestText(),before);
  assert.equal(ok(['run','old','python','-c','import plot_dep;print(plot_dep.V)']).trim(),'0.9');assert.equal(ok(['run','default','python','-c',useBoth]).trim(),'wheel 1.0');
  assert.equal(view('old').assets.python.path,view().assets.python.path,'one runtime object for both');
 });
 await check('a declaration the bank cannot satisfy fails and leaves manifest.json byte-identical',()=>{
  const before=manifestText(),r=plot(['compose','--offline','{"bank":"seeds","python":["not-in-the-bank"]}']);assert.equal(r.status,1);assert.match(r.stderr,/not in bank/);assert.equal(manifestText(),before);
 });
 await check('changed bank bytes give new objects under the same names; unchanged layers are reused',()=>{
  wheel('hello-plot','1.0','import plot_dep\nV="rebuilt"\nDEP=plot_dep.V\n',{requires:['plot-dep']});greet('npm2');json(['compose','--offline']);
  const next=objects(view());assert.equal(next.python,first.python);assert.notEqual(next['python-packages'],first['python-packages']);assert.notEqual(next.npm,first.npm);
  assert.equal(ok(['run','default','python','-c',useBoth]).trim(),'rebuilt 1.0');assert.equal(ok(['run','default','node','-e',"console.log(require('greet'))"]).trim(),'npm2+dep');
 });
 await check('plot up composes from manifest.json and runs its steps',()=>{
  const m=JSON.parse(manifestText());m.steps=[{cmd:'python',args:['-c','import hello_plot;print("up-python",hello_plot.V)']},{cmd:'node',args:['-e',"console.log('up-node',require('greet'))"]}];fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify(m));
  const out=ok(['up','.','--offline']),summary=JSON.parse(out.trim().split(/\r?\n/).at(-1));assert.match(out,/up-python rebuilt/);assert.match(out,/up-node npm2\+dep/);assert.equal(summary.python,'composed');assert.equal(summary.steps,2);
 });
 await check('cache prune removes superseded layers and keeps everything a view binds',()=>{
  plot(['job','stop']);const report=json(['maintain','--apply','--max-age-days','0','--jobs-days','0']);assert.equal(report.results.filter(x=>x.error).length,0,JSON.stringify(report));
  assert.ok(!fs.existsSync(path.join(root,'.grave/objects',first['python-packages'])),'superseded layer pruned: '+JSON.stringify(report.results[0].result?.retained));
  assert.equal(ok(['run','default','python','-c',useBoth]).trim(),'rebuilt 1.0');assert.equal(ok(['run','old','python','-c','import plot_dep;print(plot_dep.V)']).trim(),'0.9');
 });
}finally{
 plot(['job','stop']);
 console.log(`${passed}/${passed+failed} compose checks`);if(failed||!passed)process.exitCode=1;
 try{fs.rmSync(tmp,{recursive:true,force:true})}catch{}
}
