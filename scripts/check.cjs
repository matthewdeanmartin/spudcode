'use strict';
// Three gates. Quick: unit tests. Changed: quick plus the suites your changes can
// affect. Full: everything. GitHub Actions runs all but the local-only suites on push.
//   npm run check:quick   npm run check   npm run check:full
//   node scripts/check.cjs --list            show what would run and why
//   node scripts/check.cjs --suites data     run named suites, ignoring the cache
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const cacheFile=path.join(root,'.test-runs','checks.json');

const node=(...files)=>files.map(f=>['node',f]),npm=name=>[['npm','run','-s',name]];
// Suites run beside each other. The commands inside a suite run in order.
const suites={
  unit:[['node','--test','test/*.test.js']],
  design:npm('design-check'),
  setup:node('test/setup-browser.cjs'),
  pages:node('scripts/pages-check.cjs'),
  gallery:node('test/gallery-browser.cjs','test/gallery-ui.cjs'),
  continuation:node('test/continuation-browser.cjs','test/limit-recovery.cjs'),
  studio:node('test/bench-studio.cjs','test/web-refocus.cjs','test/artifact-browser.cjs'),
  'studio-runs':node('test/studio-runs.cjs'),
  applets:node('test/python-export.cjs','test/typescript-browser.cjs','test/applet-browser.cjs','test/unguided-browser.cjs','test/modular-browser.cjs'),
  office:node('test/office-browser.cjs'),
  workbench:node('test/office-workbench.cjs'),
  data:node('test/data-browser.cjs'),
  spreadsheet:node('test/spreadsheet-browser.cjs'),
  reader:node('test/reader-browser.cjs'),
  offline:node('test/e2e_offline.js'),
  handbook:npm('test:handbook')
};
// These start benchmarks, which the app refuses to do in CI (see /start-bench).
const localOnly=['studio-runs'];
const everything=Object.keys(suites);
// Unit tests always run, so a rule lists only the browser suites a file can affect.
// The first matching rule wins. A file without a rule runs everything.
const rules=[
  // The app's own pages. These three suites grade files without loading them.
  [/^ui\/(app|bench|bench-studio|projects|providers|components|shell|files|routes|new-project|studio|artifacts|progress|browser-work)\.js$|^ui\/index\.html$/,everything.filter(s=>!['data','workbench','offline'].includes(s))],
  [/^(spec|bench\/results|examples|\.agents|skills|operator-skills)\/|^docs\/(?!public\/)|^[^/]+\.md$|^llms\.txt$/,['handbook']],
  [/^test\/[^/]+\.test\.js$|^\.gitignore$|^LICENSE/,[]],
  [/^storybook\//,['design']],
  [/^scripts\/check\.cjs$|^\.github\//,[]],
  [/^ui\/(reader-app|reader-rank)\.js$|^src\/spud\/reader\.js$/,['design','reader']],
  [/^ui\/(spreadsheet-app|data-runtime)\.js$|^src\/spud\/spreadsheet\.js$/,['design','data','spreadsheet','gallery']],
  [/^ui\/office-(pdf|word|workbench)\.js$|^src\/spud\/office\.js$/,['design','workbench']],
  [/^ui\/(analytics|tool-report|milestone-report|milestones|replay)\.js$/,['design','pages','studio-runs']],
  [/^ui\/(front\.js|demo\.js|product\.|.*runs\.json)/,['design','pages']],
  [/^ui\/(help\.js)$|^docs\/public\/|^src\/spud\/handbook\.js$/,['design','handbook']],
  [/^ui\/gallery(\.js|\/)/,['design','gallery']],
  [/^ui\/.*\.(css|scss)$/,['design','reader','spreadsheet']],
  [/^bench\/office\/web\/(data|catalog)/,['data','office','gallery']],
  [/^bench\/office\//,['office','data','gallery']],
  [/^bench\/applet-(browser|grader)\.js$/,['applets','office','data','gallery']],
  [/^scripts\/demos\//,['gallery','studio','studio-runs','applets','pages','handbook']]
];
for(const [suite,commands] of Object.entries(suites))for(const command of commands){
  const file=command[1];
  if(/^(test|scripts)\//.test(file)&&suite!=='unit')rules.unshift([new RegExp('^'+file.replace(/[.]/g,'\\.')+'$'),[suite]]);
}
function affected(file){
  const rule=rules.find(([pattern])=>pattern.test(file));
  return rule?['unit',...rule[1]]:everything;
}

const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:64e6,stdio:['ignore','pipe','ignore']});
const lines=text=>text.split('\0').filter(Boolean);
function changedFiles(){
  // Pushed work already went through the full checks in GitHub Actions.
  let base='HEAD';
  try{base=git('merge-base','HEAD','origin/main').trim()}catch{}
  return [...new Set([...lines(git('diff','--name-only','--no-renames','-z',base)),...lines(git('ls-files','-o','--exclude-standard','-z'))])];
}
// A suite's fingerprint covers every file that can affect it, including deletions.
function fingerprints(){
  const files=[...new Set(lines(git('ls-files','-co','--exclude-standard','-z')))].sort();
  const out=Object.fromEntries(everything.map(s=>[s,createHash('sha256').update(process.version+process.platform+JSON.stringify(suites[s]))]));
  for(const file of files){
    let hash='gone';
    try{hash=createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')}catch{}
    for(const suite of affected(file))out[suite].update(file+'\0'+hash+'\0');
  }
  return Object.fromEntries(Object.entries(out).map(([s,h])=>[s,h.digest('hex')]));
}
function readCache(){try{return JSON.parse(fs.readFileSync(cacheFile,'utf8'))}catch{return {}}}
function plan({mode,named,changed,prints,cache}){
  if(named)return named.map(suite=>({suite,run:true,why:'requested'}));
  return everything.map(suite=>{
    if(mode==='full')return {suite,run:true,why:'full run'};
    if(mode==='quick')return {suite,run:suite==='unit',why:suite==='unit'?'always':'not in the quick gate'};
    const files=changed.filter(f=>affected(f).includes(suite));
    if(!files.length)return {suite,run:false,why:'no related changes'};
    if(cache[suite]===prints[suite])return {suite,run:false,why:'already passed on these files'};
    return {suite,run:true,why:files[0]+(files.length>1?' and '+(files.length-1)+' more':'')};
  });
}

function command([bin,...args]){
  // On Windows npm is a script, so it needs a shell. The commands are fixed text.
  if(bin==='npm'&&process.platform==='win32')args=[['npm',...args].join(' ')];
  return new Promise(done=>{
    const options={cwd:root,stdio:['ignore','pipe','pipe']};
    const child=bin!=='npm'?spawn(process.execPath,args,options):
      process.platform==='win32'?spawn(args[0],{...options,shell:true}):spawn('npm',args,options);
    let output='';
    for(const stream of [child.stdout,child.stderr]){stream.setEncoding('utf8');stream.on('data',s=>output=(output+s).slice(-20000))}
    child.on('error',e=>done({ok:false,output:e.message}));
    child.on('close',code=>done({ok:code===0,output}));
  });
}
async function runSuite(suite){
  const start=Date.now();
  for(const c of suites[suite]){
    const {ok,output}=await command(c);
    if(!ok)return {suite,ok,output:c.join(' ')+'\n'+output,ms:Date.now()-start};
  }
  return {suite,ok:true,ms:Date.now()-start};
}
async function main(args){
  const at=args.indexOf('--suites');
  const named=at<0?null:args[at+1]?.split(',');
  if(at>=0&&(!named||named.some(s=>!Object.hasOwn(suites,s))))throw Error('Choose suites from '+everything.join(', '));
  const mode=args.includes('--full')?'full':args.includes('--quick')?'quick':'changed';
  const prints=fingerprints(),cache=readCache();
  const jobs=plan({mode,named,changed:mode==='changed'&&!named?changedFiles():[],prints,cache});
  for(const j of jobs)if(j.run||mode==='changed')console.log((j.run?'run   ':'skip  ')+j.suite.padEnd(13)+j.why);
  if(args.includes('--list'))return true;
  const queue=jobs.filter(j=>j.run).map(j=>j.suite),failed=[],start=Date.now();
  // Browser suites time real clicks. Too many at once makes good code fail.
  const workers=Math.min(3,Math.max(1,Math.floor(os.availableParallelism()/4)));
  await Promise.all(Array.from({length:workers},async()=>{
    while(queue.length){
      const r=await runSuite(queue.shift());
      console.log((r.ok?'pass  ':'FAIL  ')+r.suite.padEnd(13)+(r.ms/1000).toFixed(0)+' s');
      if(!r.ok){failed.push(r);console.log(r.output.split('\n').filter(l=>!/^✔|^ℹ/.test(l)).slice(-60).join('\n'))}
      else passed.push(r.suite);
    }
  }));
  // Remember a pass only if its files did not change while it ran.
  const after=fingerprints(),next=readCache();
  for(const s of passed)if(after[s]===prints[s])next[s]=prints[s];
  for(const f of failed)delete next[f.suite];
  fs.mkdirSync(path.dirname(cacheFile),{recursive:true});
  fs.writeFileSync(cacheFile,JSON.stringify(next,null,2));
  console.log(failed.length?'Failed: '+failed.map(f=>f.suite).join(', '):'Passed in '+Math.round((Date.now()-start)/1000)+' s');
  return !failed.length;
}
const passed=[];
module.exports={suites,affected,plan,localOnly};
if(require.main===module)main(process.argv.slice(2)).then(ok=>process.exitCode=ok?0:1,e=>{console.error(e.message);process.exitCode=1});
