'use strict';

const clip=(s,n=240)=>String(s??'').slice(0,n);
const lines=s=>s===''?[]:s.split('\n');

// Align a bounded window after the first mismatch. Use the matching
// suffix as a control, rather than telling the model to change it.
function difference(expected,actual,compare=false) {
  const a=lines(expected),b=lines(actual);
  let i=0;
  while (i<a.length && a[i]===b[i]) i++;
  if (i===a.length && i===b.length) return null;
  const x=a.slice(i,i+64),y=b.slice(i,i+64);
  const d=Array.from({length:x.length+1},()=>new Uint8Array(y.length+1));
  for(let j=x.length-1;j>=0;j--) for(let k=y.length-1;k>=0;k--)
    d[j][k]=x[j]===y[k]?1+d[j+1][k+1]:Math.max(d[j+1][k],d[j][k+1]);
  const missing=!y.length || (x.length && d[1][0]>d[0][1]);
  const extra=!x.length || (y.length && d[0][1]>d[1][0]);
  const kind=missing?'missing_line':extra?'extra_line':'wrong_value';
  const result={kind,line:i+1,expected:extra?undefined:clip(x[0]),actual:missing?undefined:clip(y[0]),
    preserved:missing && y.length && x[1]===y[0] ? clip(y[0]) : extra && x.length && y[1]===x[0] ? clip(x[0]) : undefined};
  if(compare){
    result.expectedLines=a.length;
    result.actualLines=b.length;
    if(a.length+b.length<=12&&Buffer.byteLength(expected)+Buffer.byteLength(actual)<=512&&!/[\0\ufffd]/.test(expected+actual)){
      const out=a.slice(0,i).map(s=>' '+s);
      let j=0,k=0;
      while(j<x.length||k<y.length){
        if(j<x.length&&k<y.length&&x[j]===y[k]){out.push(' '+x[j++]);k++}
        else if(k===y.length||j<x.length&&d[j+1][k]>=d[j][k+1])out.push('-'+x[j++]);
        else out.push('+'+y[k++]);
      }
      result.diff=out.join('\n');
    }
  }
  return result;
}

function assertion(profile,r) {
  const text=(r.stdout+'\n'+r.stderr).replace(/\x1b\[[0-9;]*m/g,'');
  const match=re=>re.exec(text)?.[1]?.trim();
  const e=r.events?.find(e=>e.outcome==='failed');
  if (profile==='python' && e)
    return {test:e.test,file:e.file,at:e.line,exception:e.exception,expected:e.expected,actual:e.actual};
  const parsers={
    javascript:()=>({test:match(/not ok \d+ - (.+)/),expected:match(/^\s*expected: (.+)/m),
      actual:match(/^\s*actual: (.+)/m),location:match(/^\s*location: (.+)/m)}),
    ruby:()=>({test:match(/(\w+#test_\w+)/),
      expected:match(/Expected:\s*(.+)/i)||match(/^-(?!-|#)(.+)$/m),
      actual:match(/Actual:\s*(.+)/i)||match(/^\+(?!\+|#)(.+)$/m)}),
    bash:()=>({test:match(/not ok \d+ (.+)/),location:match(/\(.*line (\d+)\)/),command:match(/#\s+(.+) failed/)}),
    powershell:()=>({test:match(/^\s*\[-\]\s*(.+)/m),
      expected:match(/^Expected:\s*(.+)/im)||match(/Expected (.+?), but got/i),
      actual:match(/^But was:\s*(.+)/im)||match(/but got (.+?)\.?$/im)}),
    python:()=>({exception:match(/^(?:E\s+)?(\w*Error: .+)/m)}),
  };
  return Object.fromEntries(Object.entries(parsers[profile]?.()||{}).filter(([,v])=>v).map(([k,v])=>[k,clip(v)]));
}
function feedback(profile,id,run,example={},compare=false) {
  const base={id};
  if (!run || run.unrun) return {...base,kind:'unrun'};
  if (run.diagnostic) return {...base,kind:'syntax',detail:clip(run.diagnostic,400)};
  if (['EACCES','ENOTDIR','ENOENT','Missing or skipped test'].includes(run.error))
    throw new Error('blocked_environment');
  if (run.error==='ETIMEDOUT') return {...base,kind:'timeout',detail:'Check termination, EOF and exception handling.'};
  if (run.error || run.status!==0 || run.stderr) {
    const data=assertion(profile,run);
    const msg=String(run.error || run.stderr || run.stdout || 'abnormal exit').trim();
    return {...base,kind:data.expected!==undefined?'assertion':'exception',...data,
      detail: data.expected===undefined?msg.slice(-300):undefined};
  }
  if (example.expected!==undefined) {
    const actual=run.stdout.replace(/\r\n/g,'\n').replace(/\n$/,'');
    const diff=difference(example.expected,actual,compare&&!run.truncated);
    if (diff) return {...base,...diff,unit:profile==='sqlite'?'row':'line'};
  }
  return {...base,kind:'pass'};
}

function diagnose(cases,examples) {
  const order=['syntax','timeout','exception'];
  const failed=cases.map((c,i)=>({...c,index:i})).filter(c=>!['pass','unrun'].includes(c.kind));
  const count=kind=>failed.filter(c=>c.kind===kind).length;
  const priority=c=>order.includes(c.kind)?order.indexOf(c.kind):3;
  const size=c=>String(examples[c.index]?.input??examples[c.index]?.unit??'').length;
  return failed.sort((a,b)=>priority(a)-priority(b)||count(b.kind)-count(a.kind)||size(a)-size(b))[0];
}
module.exports={difference,feedback,diagnose,assertion};
