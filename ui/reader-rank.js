'use strict';
// Shared by the offline row reader and examples/job-match. No model involved.
const RowText=(()=>{
  const common=new Set(('a about above across after all also an and any are as at be been being between both but by can could did do does each for from had has have having he her here his how i if in into is it its may more most must my new no nor not of on or other our out over own per she should so some such than that the their them then there these they this those through to under up us use used using very was we were what when where which while who will with within would you your '+
    'ability able applicants based benefits candidate candidates company degree employee employees employment equal etc experience following including job knowledge opportunity preferred provide qualifications related required requirements responsibilities role skills strong support team work working year years').split(' '));
  // Keep terms like c++, c# and .net that matter in a skills list.
  function words(text){
    return (String(text).toLowerCase().match(/\.?[a-z][a-z0-9]*(?:[+#]+)?/g)||[]).filter(w=>w.length>1&&!common.has(w));
  }
  // Rare shared words count for more. Dividing by length stops the longest row from always winning.
  function rank(rows,about){
    const mine=new Set(words(about)),sets=rows.map(row=>new Set(words(row))),seen=new Map();
    for(const set of sets)for(const w of set)seen.set(w,(seen.get(w)||0)+1);
    return sets.map(set=>{
      const shared=[...set].filter(w=>mine.has(w)).map(w=>[w,Math.log(1+rows.length/seen.get(w))]).sort((a,b)=>b[1]-a[1]);
      const score=shared.reduce((n,[,v])=>n+v,0)/Math.sqrt(set.size||1);
      return {score,words:shared.slice(0,12).map(([w])=>w)};
    });
  }
  const bullet=/^\s*(?:[•●▪◦‣·*–-]|o(?=\s{2,}|\t))\s*/;
  const heading=/^(?:[A-Z][^.!?:]{1,60}:|[A-Z][A-Z &/,'-]{3,60})$/;
  // Turn one pasted cell into headings, bullets and paragraphs. Wording never changes.
  function blocks(text){
    const lines=String(text).replace(/_x000D_/gi,'').replace(/\r\n?/g,'\n').replace(/\u00a0/g,' ')
      .replace(/[ \t]*([•●▪◦‣])/g,'\n$1')
      .replace(/([.!?;)]|\S {2,})\s*((?:The (?:Opportunity|Role)|You Have|Nice If You Have|Clearance|(?:Key |Job )?Responsibilities|(?:Basic |Minimum |Preferred |Required |Additional )?(?:Qualifications|Requirements|Skills)|Education|Compensation|Location|Benefits):)/g,'$1\n$2\n')
      .split('\n');
    const out=[];
    let gap=true;
    for(const raw of lines){
      const line=raw.trim();
      if(!line){gap=true;continue}
      const last=out.at(-1);
      if(heading.test(line))out.push({type:'heading',text:line});
      else if(bullet.test(raw)&&line.replace(bullet,''))out.push({type:'item',text:line.replace(bullet,'')});
      // A hard-wrapped line continues the paragraph or bullet above it.
      else if(!gap&&last&&last.type!=='heading'&&/^[a-z(,]/.test(line))last.text+=' '+line;
      else out.push({type:'text',text:line});
      gap=false;
    }
    return out;
  }
  return {words,rank,blocks};
})();
if(typeof module!=='undefined')module.exports=RowText;
