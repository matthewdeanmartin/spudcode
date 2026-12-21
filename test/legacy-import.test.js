'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Library}=require('../src/spud/library');
const {Session}=require('../src/spud/session');
const {archive,conversion,copy}=require('../src/spud/legacy-import');
const types=require('../src/spud/project-types');
for(const template of ['browser','applet-docker','applet-wasm','flask','python-cli','bash','powershell','sqlite','sinatra','hono']){
  test('archive preserves '+template,async t=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-legacy-'));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
    const library=new Library(root),model={id:'fixture'};
    const runtime=template.startsWith('applet-')?{task:'meeting',target:template.slice(7),shell:'tools'}:undefined;
    const tools=await types.prepare('workspace',{template,runtime});
    const s=new Session({tools,model});
    s.environment=runtime?.target==='wasm'?'browser':'docker';
    library.attach(s,'Old');
    const p=library.read('Old'),before=fs.readFileSync(library.file('Old'));
    assert.ok(archive(p)&&archive(library.list()[0]));
    const input={name:'Old',token:p.token,destination:'New'};
    if(['browser','applet-docker'].includes(template)){
      await copy(library,input,model);
      const fresh=library.read('New');
      assert.equal(archive(fresh),false);
      for(const [k,v] of Object.entries(conversion(p).files))assert.equal(fresh.files[k],v);
      await assert.rejects(copy(library,input,model),/exists|changed/i);
    }else await assert.rejects(copy(library,input,model),/compatible/);
    assert.deepEqual(fs.readFileSync(library.file('Old')),before);
  });
}
