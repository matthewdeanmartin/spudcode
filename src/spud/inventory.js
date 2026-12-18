'use strict';
// Explicit historical memberships. The PowerShell retries complete the original suite.
// Never infer a revision from today's checkout or change a private recording.
const legacy=new Map();
for(const [campaign,dirs] of [
  ['Double Potato',['spud-suite-NfCDJg','spud-hunt-SeMiAZ','spud-shells-nFEUSm','spud-shell-powershell-mcjdyv']],
  ['Browser applet trials',['spud-applets-docker-n2copj','spud-applets-page-Dzpc01','spud-applets-web-1RRHEe','spud-applets-python-WhMbTB','spud-applets-wasm-LaAJaO']]
])for(const dir of dirs)legacy.set(dir,campaign);
const {personal,dispatchFailed}=require('./metrics');
function campaignOf(dir,row){
  return row.campaign||legacy.get(dir);
}
function inventory(archive,published,installed,imports){
  const captures=archive.list();
  const joined=archive.link([...published,...personal([...installed,...imports])]);
  const linked=new Set(joined.map(r=>r.recording).filter(Boolean));
  const remaining=captures.filter(r=>!linked.has(r.id)&&!dispatchFailed(r));
  const rows=[...joined,...personal(remaining).map(r=>({...r,recording:r.id}))];
  // Count failed imports once when they also have a private recording.
  const failures=archive.link([...installed,...imports].filter(r=>r.status!=='finished'||dispatchFailed(r)));
  const seen=new Set(failures.map(r=>r.recording||r.id));
  for(const r of captures)if(dispatchFailed(r)&&!seen.has(r.id))failures.push(r);
  const reasons={};
  for(const r of failures){
    const reason=dispatchFailed(r)?'Provider or dispatch failure':r.status||'Incomplete';
    reasons[reason]=(reasons[reason]||0)+1;
  }
  return {rows,excluded:failures.length,reasons,captures:captures.length};
}
module.exports={campaignOf,inventory};
