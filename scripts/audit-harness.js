'use strict';

// Offline behavior probes. Run in a fresh Node process. Never send real requests.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { SmallCode } = require('../src/api');
const { getAllTools, registeredTools } = require('../bin/tools');
const { EscalationEngine } = require('../bin/escalation');
const { TDDStateMachine } = require('../src/session/tdd_state');
const { TDDGovernor, getTDDGovernor, resetTDDGovernor } = require('../src/governor/tdd_governor');
const { buildDependencyGraph, toParallelBatches } = require('../src/session/dependency_graph');
const { parseOutput } = require('../src/tools/run_tests');

async function audit(dir) {
  const report = [];
  const check = (name, ok, observed) => report.push({name, ok, observed});
  delete process.env.SMALLCODE_TOOL_ROUTING;
  const config = {context:{detected_window:16384}};
  const names = category => getAllTools(config, category).map(t => t.function.name);
  const registry = registeredTools().map(t => t.function.name);
  check('registry includes offered write', names('write').includes('write_file') &&
    registry.includes('write_file'), 'selector: ' + names(null).join(','));

  // Stub fetch before constructing an engine. Only a fake key is present.
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.DEEPSEEK_API_KEY;
  process.env.OPENAI_API_KEY = 'offline-fixture';
  let requests = 0;
  global.fetch = async () => {
    requests++;
    return {ok:true, json: async () => ({choices:[{message:{content:'mock'}}]})};
  };
  const engine = new EscalationEngine({confirm:true});
  if (engine.canEscalate()) await engine.escalate([{role:'user', content:'fixture'}], []);
  check('no escalation without explicit approval', requests === 0, requests + ' mock requests');

  const agent = new SmallCode({model:'fixture', cwd:dir, maxToolCalls:1});
  agent._chatCompletion = async () => ({choices:[{message:{role:'assistant',tool_calls:
    [1,2].map(id => ({id:String(id), type:'function', function:{name:'read_file', arguments:'{"path":"missing"}'}}))}}]});
  agent._executeTool = async () => ({error:'missing'});
  const result = await agent.run('Read missing file');
  check('tool budget enforced inside batch', result.toolCalls.length <= 1, result.toolCalls.length);
  check('failed tools and exhausted budget fail task', !result.success, result.success);

  const graph = buildDependencyGraph(['after step 2','after step 1'], dir);
  let cycleRejected = false;
  try { toParallelBatches(graph, 2); } catch (err) { cycleRejected = /cycle/.test(err.message); }
  check('cycle rejected before dispatch', cycleRejected, cycleRejected);

  const state = new TDDStateMachine({workdir:dir});
  state.beginCycle('test_this_target');
  const red = state.confirmRed({exitCode:127, failed:0, errors:0, passed:0, failures:[]});
  check('missing runner cannot confirm RED', !red.ok, red.message);
  let clean = false;
  const gov = new TDDGovernor({state:{phase:'idle',loopActive:true, requirements:[],
    allRequirementsDone:()=>true, markRegressionClean:()=>{clean=true;}}});
  gov.processTestResult({failed:0,errors:0,passed:1,exitCode:1});
  check('nonzero exit cannot close TDD loop', !clean, clean);
  resetTDDGovernor();
  const a = getTDDGovernor({workdir:dir});
  const b = getTDDGovernor({workdir:path.join(dir,'other')});
  check('TDD governor isolated by workspace', a !== b, a === b ? 'same instance' : 'distinct');
  const parsed = parseOutput('unittest','Ran 3 tests in 0.015s\n\nOK\n',0);
  check('Python unittest count recognized', parsed.passed === 3, parsed.passed);

  const {executeTool} = require('../bin/executor');
  const {getSnapshotManager,resetSnapshotManager} = require('../src/session/snapshot');
  const original = process.cwd();
  try {
    process.chdir(dir);
    const file = 'fixture.txt';
    const tui = {renderDiff:()=>''};
    const read = () => fs.readFileSync(file,'utf8');
    fs.writeFileSync(file,'original');
    const snap = getSnapshotManager({workdir:process.cwd(),snapshotDir:path.join(dir,'snapshots')});
    snap.begin('compound edit');
    const edit = await executeTool('read_and_patch',
      {path:file,old_str:'original',new_str:'edited'}, {tui});
    if (edit.error || read() !== 'edited') throw new Error('Compound edit fixture failed');
    snap.rollback();
    check('compound edit covered by rollback',read() === 'original',read());

    const api = new SmallCode({model:'fixture',cwd:dir});
    fs.writeFileSync(file,'before');
    const noop = await executeTool('patch',
      {path:file,old_str:'before',new_str:'before'},{tui});
    check('identical patch cannot claim an edit',noop.action !== 'Edited',noop.action);
    await api._executeTool('patch',{path:file,old_str:'before',new_str:'$$'});
    check('patch replacement stays literal',read() === '$$',read());

    fs.writeFileSync(file,'old');
    snap.begin('concurrent edit');
    snap.write(file,'old','agent update');
    fs.writeFileSync(file,'later human update');
    snap.rollback();
    check('rollback preserves intervening human edit',read() === 'later human update',read());
  } finally {
    process.chdir(original);
    resetSnapshotManager();
  }
  console.table(report);
  process.exitCode = report.some(row => !row.ok) ? 1 : 0;
}

if (require.main === module) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'smallcode-audit-'));
  audit(dir).finally(() => fs.rmSync(dir,{recursive:true,force:true}));
}
