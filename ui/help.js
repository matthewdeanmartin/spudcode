'use strict';
function helpContent(h,link,demoSite){
  const paragraph=(...parts)=>h('p',parts);
  const heading=text=>h('h2',text);
  const proposal=text=>h('section',{class:'helpPlan'},[h('strong','Proposed'),paragraph(text)]);
  const definitions=rows=>h('dl',{class:'helpTerms'},rows.map(([name,description])=>
    h('div',{key:name},[h('dt',name),h('dd',description)])));
  // Each level is read in order. Siblings in a level share the same parent.
  function diagram(caption,levels){
    return h('figure',{class:'helpMap'},[
      h('figcaption',caption),
      ...levels.map((level,index)=>h('div',{class:'helpLevel'},[
        index?h('span',{class:'helpEdge'},level.edge):null,
        h('div',{class:['helpNodes',level.nodes.length>1&&'helpBranches']},level.nodes.map(([name,detail])=>
          h('div',{class:'helpNode'},[h('strong',name),h('span',detail)])))
      ]))
    ]);
  }
  const chapters={
    projects:()=>[
      paragraph('A project keeps your work. A session keeps a conversation about it. Workspace is the screen where you work on the active session.'),
      demoSite?null:paragraph('Start with ',link('projects?create=1','New project'),'. Filter templates by environment or language. Choose In browser to execute in this tab, including on a Docker machine. You can build directly from your own task without running a benchmark.'),
      diagram('Example · One project, two conversations',[
        {nodes:[['Project','Meeting cost calculator']]},
        {edge:'keeps',nodes:[['Files and revisions','One shared copy of the calculator'],['Sessions','Separate conversation histories']]}
      ]),
      demoSite?null:paragraph('In an empty temporary workspace, choose In browser, Docker (when available) or Edit only to pick a starter. Use Save to project to keep your files and conversations.'),
      heading('How do I start fresh with the same files?'),
      paragraph('Follow-up tasks use recent messages from this session. Choose New session to name a new conversation, or send /clear by itself to start one immediately. Your files and revisions stay in place. The model does not receive the command or the old conversation.'),
      heading('What changes when I switch sessions?'),
      paragraph('In “Build the calculator” you add an hourly rate. In “Check rounding” you fix a formula. Switch back to the first session and the fix is still in the file. The second conversation stays in its own history.'),
      paragraph('For two independent versions, start separate projects. For a new conversation without code, choose Session Project in ',link('projects','Projects'),'.'),
      heading('Where does a request go?'),
      definitions([
        ['Workspace','Send a task in the active session. A task can take several model turns and tool calls. Temporary work can be saved to a project.'],
        ['Jobs',demoSite?'The installed app can run a task in the background for a named project. The demo only runs in this tab.':'Send a task to the background from a named project. The job tracks progress and keeps the project busy until it finishes. Reopen the project to continue.'],
        ['Session viewer','Inspect what happened in a conversation or recorded attempt. Opening a recording leaves the active files alone.']
      ]),
      demoSite?null:paragraph('Click Change model or send /model to see recommendations and all available models. Select Use model to switch. A saved session choice takes priority over a project preference. Tabs share one running workspace. A benchmark has its own provider and model.'),
      demoSite?null:paragraph('Open the project name for Instructions, Models and Execution. Use ',link('settings/sampling','Model tuning'),' for sampling and ',link('settings/harness','Harness'),' for command tools, repairs and checks.'),
      paragraph('Workspace mode has a narrower meaning. It lets you edit files without running commands. You can also use the Workspace screen in sandbox mode.')
    ],
    execution:()=>[
      paragraph('The model proposes an action. SpudCode decides which tools are available, runs the requested tool and returns the result to the model.'),
      diagram('Installed app · One model turn',[
        {nodes:[['Model provider','Returns text or a tool request']]},
        {edge:'responds to',nodes:[['Agent loop','SpudCode reads the response and dispatches each tool call']]},
        {edge:'routes calls to',nodes:[['File tools','Read or patch the project draft'],['Sandbox','Run a command on a disposable copy']]}
      ]),
      paragraph('For example, a patch changes the calculator in the project. Running a sample in Docker uses a copy. Each command starts fresh, so a directory change or a file written by Bash disappears after the call. Tool results can feed the next turn.'),
      heading('Three independent choices'),
      definitions([
        ['Template','What are you building? The original Browser application starter uses HTML and JavaScript with Node checks in Docker. The new browser applets run directly in your tab.'],
        ['Provider and model','Who answers the prompt? A local server can serve a model such as Qwen. OpenRouter sends the supplied context to an external provider.'],
        ['Sandbox','Where does generated code run? Docker runs Linux tools. In browser runs applets in your browser. Draft has no project. Workspace mode offers file tools without execution.']
      ]),
      paragraph('A named browser project saves its files and conversation in the local project library after each turn. Keep the tab open during the task. The optional temporary browser studio needs a download before closing.'),
      diagram('Browser project',[
        {nodes:[['Workspace tab','Agent and editable file copy']]},
        {edge:'uses',nodes:[['Browser sandbox','Workers for functions and an isolated frame for websites'],['Local server','Model requests and saved checkpoints']]}
      ]),
      proposal('Windows AppContainer and a native Mac option are under study.'),
      paragraph('The public demo uses practice conversations and recordings. It does not execute generated programs.')
    ],
    benchmarks:()=>[
      paragraph('Start with a problem that resembles yours. Compare several attempts before deciding which model and settings to use.'),
      heading('What you can do today'),
      paragraph(demoSite?'Choose a recorded run in ':'Choose a built-in challenge in ',link(demoSite?'bench':'bench/new',demoSite?'Benchmarks':'New benchmark'),demoSite?'. Compare recordings of the same challenge.':'. Run it with different models, keeping the strategy, tools and budget alike. Each attempt uses a fresh project, separate from your open files.'),
      paragraph('Start in ',link('analytics','Analytics'),' and choose a dataset. The catalog shows coverage and recording counts. Conditions isolate a build and configuration. Choose a campaign to follow one experiment across reports.'),
      paragraph('Use ',link('analytics/compare','Compare runs'),' to inspect results. Look at repeated success, failures, time and cost. Open a recording to see whether a model struggled with the task or just kept losing its working directory.'),
      demoSite?null:paragraph('Choose Continue as project for an editable copy of a submission. Continue session restores a matching checkpoint. Continue from files uses available task and answer text from older recordings. Attach candidate saves separate evidence in an existing project. A recording without files can still be reviewed.'),
      demoSite?null:paragraph('Try the ',link('bench?app=meeting-page','meeting form comparison'),'. A recorded challenge groups grades with and without Bash. Open a score to inspect the attempt and download its browser project. Choose Continue as project to ask a follow-up question in Workspace.'),
      diagram('Proposed workflow · Build several solutions',[
        {nodes:[['Specification','Meeting calculator with examples and independent grading cases']]},
        {edge:'compare on the same cases',nodes:[['Qwen','Repeated trials'],['Granite','Repeated trials']]},
        {edge:'choose by grade and cost',nodes:[['Selected models','Keep the strongest configurations for this problem']]},
        {edge:'generate independent candidates',nodes:[['Artifact A','Simple form'],['Artifact B','Itemized report'],['Artifact C','Compact summary']]}
      ]),
      demoSite?null:paragraph('Under Analytics → Recordings, choose With final artifacts. Open artifact shows the submitted files, model and available grade. Try it and select Continue as project to keep working.'),
      proposal('Freeze your own acceptance cases. Try three candidates or start with an inexpensive model and escalate when checks fail. Keep each submission and compare total cost per accepted result.'),
      paragraph('A score belongs to one attempt under specific conditions. Changing the cases, sandbox or tool set can change the result.')
    ],
    checks:()=>[
      paragraph('A gate checks one property of a snapshot. Run checks asks for the complete project suite. Changing a file makes earlier results stale.'),
      demoSite?null:paragraph('For a custom function, open Task & examples to edit the project task, input/output pairs and workflow for new sessions. Run checks uses those same pairs. The Workflow picker in Workspace changes the current session. Guided checks can suggest repairs. Investigate keeps the files unchanged. Both unguided options let the model choose its steps. Bounded tools exclude shell commands. Tools and scripts adds sandboxed commands. Select the information button beside Workflow for details.'),
      heading('What counts as evidence?'),
      paragraph('For the calculator, six people meeting for half an hour at $80 per hour should cost $240. A successful command only tells you it exited cleanly. An example can catch the wrong formula. An independent grader can also try cases the agent never saw.'),
      diagram('Proposed DAG · Checks depend on other checks',[
        {nodes:[['Layout','Required files exist']]},
        {edge:'allows both branches',nodes:[['Examples','Try the calculator on known inputs'],['Tests','Run the project test suite']]},
        {edge:'both required here',nodes:[['Delivery decision','Use fresh evidence for this snapshot']]}
      ]),
      paragraph('DAG means directed acyclic graph. Each dependency points one way and no path loops back. Here a broken test file can block tests while the examples still run. A repair creates a new snapshot to check.'),
      proposal('At handoff, add a security review for the intended use. A program that passes its examples in Docker might overwrite a real spreadsheet when run on your computer. Show those findings separately from functional results.')
    ]
  };
  const glossary=[
    ['Agent','The model working with SpudCode’s instructions, tools and feedback loop to complete a task.'],
    ['Analytics','Reports across runs. Use them to compare outcomes, tool usage, time and cost.'],
    ['Artifact','The final files saved with a benchmark attempt or the latest completed task in a conversation. Later project edits leave that copy alone.'],
    ['Dataset','The collection of attempts selected for analysis. Sources and campaigns can overlap.'],
    ['Campaign','A named experiment that groups attempts across models, tasks or tool menus.'],
    ['Condition','One group of observations with a shared harness build, strategy, settings and run day.'],
    ['Benchmark','A repeatable evaluation of models or strategies on defined challenges. A benchmark can contain many runs.'],
    ['Budget','The time, model turns, tool calls or spend allowed for an attempt.'],
    ['Candidate','One proposed solution. A saved candidate keeps a separate recording and its retained files, even after the working project changes.'],
    ['Checkpoint','Saved conversation context and settings linked to a particular version of the working files.'],
    ['Challenge','One problem in a benchmark, with instructions and rules for scoring an attempt.'],
    ['Command','A program or snippet submitted to an interpreter. A tool call can invoke a command or do something else, such as reading a file.'],
    ['Context','The messages, instructions, file excerpts and tool results supplied to a model for a turn.'],
    ['Conversation','Another name for a session. A thread identifies its history within a project.'],
    ['DAG','Directed acyclic graph. A proposed way to describe prerequisites between checks without circular dependencies.'],
    ['Event','One recorded occurrence, such as a model reply, tool call, result or stop reason.'],
    ['Gate','A named check such as layout, syntax or tests. Passing one gate only covers that check.'],
    ['Grader','An evaluator that scores an attempt against expected behavior, often using cases hidden from the agent.'],
    ['Harness','The software around the model that supplies instructions, runs tools, manages retries and records evidence.'],
    ['Job','A task handed to a background worker for a named project. It has its own status and points back to the session.'],
    ['Model','The system that generates replies and proposes tool calls. One provider can serve several models.'],
    ['Profile','Saved choices for a model, such as sampling, command tools and harness settings.'],
    ['Project','A collection of related sessions and, for coding projects, shared files and revision history.'],
    ['Provider','The service that answers model requests, such as a local endpoint or OpenRouter.'],
    ['Preview','A separate run of an artifact. Opening the recording alone does not execute the files.'],
    ['Recording','Saved evidence of a run that you can inspect or replay without asking the model to repeat it.'],
    ['Revision','A recorded version of project files. Restoring a version changes which files you are working on.'],
    ['Run','One execution. In Benchmarks, one attempt on a challenge with a particular model and configuration.'],
    ['Sandbox','The isolated environment where generated code and commands run. Choose Docker or browser execution when starting the web app.'],
    ['Session','One conversation, potentially spanning many tasks. Sessions in a coding project share its files.'],
    ['Session Project','A conversation-only project without coding files, tools or automated checks.'],
    ['Shell','A command interpreter such as Bash or PowerShell. It runs inside the execution environment.'],
    ['Snapshot','A copy of the files at one point in time, used for a check, a comparison or an export.'],
    ['Specification','A description of desired behavior and acceptance cases. User-authored benchmark projects are proposed.'],
    ['Strategy','How SpudCode guides an attempt, for example with automatic checks or test-first development.'],
    ['Task','One request from you, such as “fix the rounding error”. It may take multiple model turns.'],
    ['TDD','Test-driven development. Write a failing test, make it pass, then improve the code while keeping tests green.'],
    ['Template','Starting files, guidance and checks for a kind of project, such as a Python CLI.'],
    ['Token','A unit of text the model reads or generates. A word may take several tokens.'],
    ['Tool call','A request from the model to use a named operation with arguments, such as read_file with a path.'],
    ['Tool result','The output or error returned to the agent after a tool call.'],
    ['Turn','One exchange with the model during a task. The reply may contain several tool calls.'],
    ['Worker','A process or execution context assigned work. A background job worker manages a task. A sandbox worker runs code.'],
    ['Workspace','The screen for the active project and session. Workspace mode specifically allows file editing without execution.'],
    ['X-ray','A detailed view of events, including prompts, arguments and results when recorded. Review private data before sharing.']
  ];
  return {chapters,glossary,definitions};
}
if(typeof module!=='undefined')module.exports=helpContent;
else pages.help=(()=>{
  const {chapters,glossary,definitions}=helpContent(h,link,demoSite);
  return {setup(){
    const topic=destination.value.topic,query=ref(''),full=ref(true);
    function terms(){
      const text=query.value.trim().toLowerCase();
      const common=['Artifact','Benchmark','DAG','Job','Model','Project','Run','Sandbox','Session','Task','Tool call','Turn','Workspace'];
      const matches=glossary.filter(row=>text?row.join(' ').toLowerCase().includes(text):full.value||common.includes(row[0]));
      return [
        h('label',{for:'helpFilter'},'Find a term or phrase'),
        formControl('input',{type:'search',id:'helpFilter',value:query.value,onInput:e=>query.value=e.target.value}),
        h('div',{class:'helpCount'},[
          h('span',{role:'status'},matches.length?matches.length+' of '+glossary.length+' terms':'No matching terms. Try a shorter phrase.'),
          text?null:density(full)
        ]),
        definitions(matches)
      ];
    }
    return ()=>h('main',{id:'main',tabindex:-1,class:'wrap helpGuide'},[
      h('nav',{'aria-label':'Help topics'},[
        h('strong','Quick help'),
        ...Object.entries(routes.help).map(([id,title])=>h('a',{href:'#/help/'+id,'aria-current':topic===id?'page':undefined},title)),
        h('strong','Handbook'),
        h('a',{href:'./docs/'},'Search all guides'),
        ...Object.entries(routes.handbook).map(([title,items])=>h('a',{href:'./docs/'+Object.keys(items)[0]+'.html'},title))
      ]),
      h('article',[
        h('h1',{tabindex:-1,onVnodeMounted:v=>v.el.focus({preventScroll:true})},routes.help[topic]),
        ...(topic==='glossary'?terms():chapters[topic]())
      ])
    ]);
  }};
})();
