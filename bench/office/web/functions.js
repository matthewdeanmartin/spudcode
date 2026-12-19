'use strict';
// Reference functions run only on trusted fixtures. Only the prompt and the
// first pair leave the grader. Every case receives a fresh input.
const tasks=[];
function add(id,prompt,inputs,solve){
  const cases=inputs.map(input=>[input,solve(structuredClone(input))]);
  tasks.push({id,level:1+Math.floor(tasks.length/10),prompt,cases,solve});
}

// 1. Normalize messy office exports.
const amounts=[[5,9,-2,0,9],[],[-8],[0,0],[12,1,8,2],[-2,-5,7,-4],[-1,-1,-1],[90,-80,3,-9,10],[2,10,10,1,100,2]];
add('cash-low','From opening balance zero apply each signed transaction. Return [lowestBalance,firstStep] including opening step 0.',amounts,
 a=>{let s=0,m=0,k=0;a.forEach((v,i)=>{s+=v;if(s<m){m=s;k=i+1}});return [m,k]});
add('median','Return the numeric median of daily changes excluding zero days. Average the middle two for even counts. No values means null.',amounts,
 a=>{a=a.filter(Boolean).sort((x,y)=>x-y);const n=a.length;return n?(a[Math.floor(n/2)]+a[Math.floor((n-1)/2)])/2:null});
add('streak','Daily sales deltas. Return [startIndex,length] of the longest strictly positive run, earliest tie. No run means [-1,0].',amounts,
 a=>{let n=0,b=[-1,0];a.forEach((v,i)=>{n=v>0?n+1:0;if(n>b[1])b=[i-n+1,n]});return b});
add('rolling','Return trailing three-day totals for every complete window. A zero is a closed day that breaks windows. Negative values count.',amounts,
 a=>a.slice(2).flatMap((_,i)=>{const w=a.slice(i,i+3);return w.includes(0)?[]:[w.reduce((s,v)=>s+v,0)]}));
add('outliers','Return zero-based indices of changes whose absolute value exceeds twice the mean absolute value. Preserve order.',amounts,
 a=>{const mean=a.reduce((s,v)=>s+Math.abs(v),0)/a.length;return a.flatMap((v,i)=>Math.abs(v)>2*mean?[i]:[])});
const lines=[' Ana |5\nBob|3\nana|2','', 'A|0','bad\nA|3\nB|2x','X|-5\nx|8\n |4','bob| 2 \r\nAL|2','A|2|3\nA|\nB|+5','Z|10\na|2\nz|-10','Bo|1\nbo|2\nBO|3'];
const policy='Input is newline-separated name|integer text. Trim both fields. Lowercase names. Skip rows unless exactly two fields, nonblank name and signed whole number (optional + or -). ';
function parse(s){
 return s.split('\n').flatMap(row=>{
   const a=row.split('|').map(x=>x.trim());
   return a.length===2&&a[0]&&/^[+-]?\d+$/.test(a[1])?[[a[0].toLowerCase(),Number(a[1])]]:[];
 });
}
add('net-hours',policy+'Return [name,netHours] pairs in first valid appearance order.',lines,
 s=>{const m=new Map();for(const [k,v] of parse(s))m.set(k,(m.get(k)||0)+v);return [...m]});
add('rent-roll',policy+'Last valid value per name wins. Return names with a positive final value, largest value first then alphabetical.',lines,
 s=>[...new Map(parse(s))].filter(x=>x[1]>0).sort(([a,x],[b,y])=>y-x||a.localeCompare(b)).map(x=>x[0]));
add('row-audit',policy+'Return [invalidRowCount,numberOfRepeatedValidRowsByName]. Ignore blank lines. Each valid occurrence after the first is repeated.',lines,
 s=>{const a=parse(s);return [s.split('\n').filter(x=>x.trim()).length-a.length,a.length-new Set(a.map(x=>x[0])).size]});
add('employee-codes','Array of strings. Trim, uppercase and accept only two letters A-Z followed by an optional hyphen and 1 to 4 digits. Return unique AA-0000 codes in ascending order, padding with zeros.',
 [['it2','IT-002','hr9'],[],['AA0'],['abc2','xy-1','!'],[' eF04 ','ef4'],['hr-11111','hr1234'],['xx-','ab-0'],['ZZ1','aa10','AA2'],['12aa','xx--2','ab 3']],
 a=>[...new Set(a.flatMap(s=>{const m=/^([A-Z]{2})-?(\d{1,4})$/.exec(s.trim().toUpperCase());return m?[m[1]+'-'+m[2].padStart(4,'0')]:[]}))].sort());
add('accounting','Convert accounting strings to integer cents preserving order. Trim, ignore commas and optional initial dollar sign. Parentheses mean negative. Blank and dash mean null. Other amounts have zero to two decimal places.',
 [['$1,234.50','(20)','-'],[],['0.09'],['  $7.1 '],['($2,000.05)'],['','0','  '],['1.10','(0.99)'],['99,999','0.29'],['(1.2)',' - ','$0']],
 a=>a.map(x=>{x=x.trim();return !x||x==='-'?null:(x.startsWith('(')?-1:1)*Math.round(100*Number(x.replace(/[,$()]/g,'')))}));

// 2. Reconcile tables and rank groups.
const logs=[[['B',2],['A',4],['B',-1]],[],[['D',0]],[['X',-3],['X',3]],[['A',10],['C',3],['B',10]],[['T',1],['T',1],['T',1],['T',-1]],[['C',-2],['A',-5]],[['X',1],['A',2],['X',2],['A',1]],[['Z',9],['Y',10],['Z',9],['Y',-10],['Z',-9]]];
const log='Input ordered [code,delta] rows. ';
function groups(a){
 const m=new Map();for(const [k,v] of a){if(!m.has(k))m.set(k,[]);m.get(k).push(v)}return [...m];
}
const sum=a=>a.reduce((s,x)=>s+x,0);
add('dense-rank',log+'Sum by code. Return [code,total,rank] by total descending then code ascending. Rank starts at 1, ties share rank with no gaps.',logs,
 a=>{let rank=0,prev;return groups(a).map(([k,v])=>[k,sum(v)]).sort(([a,x],[b,y])=>y-x||a.localeCompare(b)).map(([k,n])=>{if(n!==prev)rank++;prev=n;return [k,n,rank]})});
add('running-audit',log+'Return [code,newBalance] for each row, with separate running balances initially zero.',logs,
 a=>{const m={};return a.map(([k,v])=>[k,m[k]=(m[k]||0)+v])});
add('peak-stock',log+'For each code compute its highest running balance including the opening zero. Return [code,peak,final] in alphabetic order.',logs,
 a=>groups(a).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>{let n=0,p=0;for(const x of v)p=Math.max(p,n+=x);return [k,p,n]}));
add('posting-changes',log+'Return [code,firstValue,lastValue,count] in first appearance order for codes with at least two postings. Values are raw deltas.',logs,
 a=>groups(a).filter(x=>x[1].length>1).map(([k,v])=>[k,v[0],v.at(-1),v.length]));
add('chargebacks',log+'For each negative entry cancel the earliest unmatched equal positive amount previously posted to the same code. Return the original rows still unmatched, including unmatched negatives, in input order.',logs,
 a=>{const left=[];for(const [k,n] of a){const i=left.findIndex(([c,v])=>c===k&&v===-n);if(n<0&&i>=0)left.splice(i,1);else left.push([k,n])}return left});
const pairs=[
 [[['A',5],['B',2]],[['A',3],['C',1]]],[[],[]],[[['B',0]],[['B',1]]],[[],[['A',2]]],
 [[['A',2]],[['A',2]]],[[['Z',8],['A',5]],[['A',7],['Z',1]]],
 [[['A',10]],[['A',0],['B',0]]],[[['A',1],['B',2],['C',3]],[['C',4],['B',2]]],
 [[['X',7],['Y',4]],[['X',9],['Z',12]]]];
const join='Input [left,right], each an array of [code,quantity] with unique codes per list. ';
function merge([a,b]){
 const x=new Map(a),y=new Map(b);
 return [...new Set([...x.keys(),...y.keys()])].sort().map(k=>[k,x.get(k),y.get(k)]);
}
add('snapshot-diff',join+'Compare old left to new right. Return [code,old,new] for changed or missing rows sorted by code. Use null for absent.',pairs,
 p=>merge(p).filter(([,x,y])=>x!==y).map(([k,x,y])=>[k,x??null,y??null]));
add('pick-list',join+'Left is orders, right is stock. In order list order return [code,shipped,backordered]. Unknown stock is zero. Ship up to ordered quantity.',pairs,
 ([a,b])=>a.map(([k,v])=>{const n=Math.min(v,new Map(b).get(k)||0);return [k,n,v-n]}));
add('pricing',join+'Left is units ordered, right is unit prices. Return [knownSubtotal,missingPriceCodes] with missing codes sorted. Zero price is known.',pairs,
 p=>{const a=merge(p).filter(x=>x[1]!=null);return [sum(a.map(([,n,v])=>n*(v||0))),a.filter(x=>x[2]==null).map(x=>x[0])]});
add('stock-transfer',join+'Equalize stock per code across two offices, missing means zero. Transfer half the difference rounded toward zero. Return nonzero [code,signedTransfer] in code order. Positive goes left to right.',pairs,
 p=>merge(p).map(([k,x,y])=>[k,Math.trunc(((x||0)-(y||0))/2)]).filter(x=>x[1]));
add('change-percent',join+'For shared codes return [code,percentChange] from left to right in code order. Use Math.round on the percentage and null for zero baseline.',pairs,
 p=>merge(p).filter(([,x,y])=>x!=null&&y!=null).map(([k,x,y])=>[k,x?Math.round(100*(y-x)/x):null]));

// 3. Time ranges, capacity and calendars.
const spans=[[[1,4],[2,6],[8,9]],[],[[0,12]],[[1,2],[2,5]],[[6,8],[1,4],[2,3]],[[4,7],[4,7]],[[0,3],[5,12],[3,5]],[[8,12],[0,2],[1,10],[2,5]],[[3,9],[4,6],[5,7],[10,11]]];
const hours='Bookings are [start,end] pairs on a 12-hour day, whole hours 0 to 12, end excluded. ';
const counts=a=>Array.from({length:12},(_,i)=>a.filter(([s,e])=>s<=i&&i<e).length);
function runs(a){
 const out=[];for(let i=0;i<a.length;i++)if(a[i]){
   if(out.at(-1)?.[1]===i)out.at(-1)[1]++;else out.push([i,i+1]);
 }return out;
}
add('merge-bookings',hours+'Merge overlapping or touching intervals. Return sorted disjoint pairs.',spans,a=>runs(counts(a)));
add('free-slots',hours+'Return maximal free intervals at least two hours long, sorted.',spans,a=>runs(counts(a).map(n=>!n)).filter(([x,y])=>y-x>=2));
add('peak-desks',hours+'Return [maxConcurrent,earliestHourAtPeak,totalHoursAtPeak]. No bookings means [0,null,0].',spans,
 a=>{const c=counts(a),m=Math.max(...c);return m?[m,c.indexOf(m),c.filter(n=>n===m).length]:[0,null,0]});
add('double-booked',hours+'Return maximal stretches with at least two concurrent bookings as [start,end] in time order. Merge adjacent stretches even if counts differ.',spans,
 a=>runs(counts(a).map(n=>n>=2)));
add('room-assignment',hours+'Assign rooms in start order, ties by original order. Always use the lowest available room number starting at 1. Return room numbers in ORIGINAL input order.',spans,
 a=>{const ends=[],out=[];a.map(([s,e],i)=>[s,e,i]).sort((a,b)=>a[0]-b[0]).forEach(([s,e,i])=>{let k=0;while(ends[k]>s)k++;ends[k]=e;out[i]=k+1});return out});
const weeks=[[4,5,[3]],[0,1,[]],[6,8,[2]],[5,2,[]],[0,14,[0,2,5]],[3,12,[6,7,9]],[0,21,[0,7,14]],[2,4,[0,1,2,3]],[6,15,[1,3,12]]];
const week='Input [start,n,closed]. Weekdays Mon=0 through Sun=6. Start is a weekday index. Closed lists one-time day offsets from start, with offset 0 today. Weekends also close. ';
const working=([s,,c],i)=>(s+i)%7<5&&!c.includes(i);
const days=p=>Array.from({length:p[1]},(_,i)=>i);
add('due-day',week+'Return the offset of the nth open business day counting from today inclusive. n is positive.',weeks,
 p=>{let left=p[1];for(let i=0;;i++)if(working(p,i)&&!--left)return i});
add('weekly-hours',week+'For the first n calendar days return open hours per Monday-Sunday week including partial and empty weeks. Fridays count 6, other open days 8.',weeks,
 p=>{const out=[];for(const i of days(p)){const k=Math.floor((p[0]+i)/7);out[k]=(out[k]||0)+(working(p,i)?(p[0]+i)%7===4?6:8:0)}return out});
add('payday',week+'In the first n calendar days shift each Friday payday back to the latest open day on or before it. Drop if before start. Return offsets in order.',weeks,
 p=>days(p).filter(i=>(p[0]+i)%7===4).flatMap(i=>{while(i>=0&&!working(p,i))i--;return i<0?[]:[i]}));
add('leave-window',week+'Within the first n calendar days return [startOffset,length] of the longest closed stretch. Earliest tie. No closures means null.',weeks,
 p=>runs(days(p).map(i=>!working(p,i))).map(([a,b])=>[a,b-a]).sort((a,b)=>b[1]-a[1])[0]??null);
add('rota',week+'For the first n calendar days assign open days cyclically to A,B,C. Skip closures without advancing the rotation. Return three arrays of assigned offsets in A,B,C order.',weeks,
 p=>{const a=[[],[],[]];days(p).filter(i=>working(p,i)).forEach((i,k)=>a[k%3].push(i));return a});

// 4. Stateful operations and allocation.
const ops=['+A +B -A +C','', '-Z +Z','+A +A -A','+X +Y +Z +W -Y','+A -A +A -A','+Z +B +C +A -Z -A','+A +B -A -B -B','+C +A +B -A +C +D'];
const commands='Space-separated actions or empty string. +A adds code A and -A removes it. ';
const actions=s=>s?s.split(' '):[];
add('waitlist',commands+'Two active seats, rest FIFO waiting. Ignore duplicate adds and unknown removals. Promote immediately. Return [active,waiting] as arrays in sign-up order.',ops,
 s=>{const set=new Set();for(const [op,k] of actions(s))op==='+'?set.add(k):set.delete(k);return [[...set].slice(0,2),[...set].slice(2)]});
add('recent-files',commands+'Maintain three most recent codes newest first. Adding moves a code to front. Removal forgets it. Evicted codes never return automatically. Return final list.',ops,
 s=>{let a=[];for(const [op,k] of actions(s)){a=a.filter(x=>x!==k);if(op==='+')a.unshift(k);a=a.slice(0,3)}return a});
add('badge-audit',commands+'Track active badges. Repeated add while active or remove while absent is invalid. Ignore invalid actions and return their zero-based action indices.',ops,
 s=>{const a=new Set(),out=[];actions(s).forEach(([op,k],i)=>{if(a.has(k)===(op==='+'))out.push(i);else if(op==='+')a.add(k);else a.delete(k)});return out});
add('loan-duration',commands+'Track one loan per code. Ignore duplicate adds and absent removes. Return [code,duration] for completed loans in removal order. Duration is removal index minus add index.',ops,
 s=>{const m=new Map(),out=[];actions(s).forEach(([op,k],i)=>{if(op==='+'&&!m.has(k))m.set(k,i);if(op==='-'&&m.has(k)){out.push([k,i-m.get(k)]);m.delete(k)}});return out});
add('supply-cart',commands+'Every add increments quantity. Removes decrement to a minimum of zero. Return [code,quantity] for positive quantities sorted by code, including repeated adds.',ops,
 s=>{const m={};for(const [op,k] of actions(s))m[k]=Math.max(0,(m[k]||0)+(op==='+'?1:-1));return Object.entries(m).filter(x=>x[1]).sort()});
const costs=[[2,4,3,5],[],[9],[8,1,1],[3,3,3,3],[2,5,4,7,1,3,8],[6,6,4,4],[1,9,1,2,8],[7,4,3,6,5,2,1]];
add('parcel-packing','Positive item weights. Place each in input order into the earliest existing box with room, or open a new one. Capacity 10. Return array of boxes, each a list of weights in placement order.',costs,
 a=>{const b=[];for(const x of a){const fit=b.find(y=>sum(y)+x<=10);if(fit)fit.push(x);else b.push([x])}return b});
add('two-desks','Job durations arrive in order at time zero. Assign each to the desk with the smaller current load, ties to desk 0. Return [desk,start,finish] per job.',costs,
 a=>{const t=[0,0];return a.map(n=>{const i=+(t[0]>t[1]);return [i,t[i],t[i]+=n]})});
add('proportional','Divide 100 cents proportionally to the positive weights. Floor shares then give leftover cents to largest fractional remainders, ties by earlier index. Return shares in input order. Empty returns [].',costs,
 a=>{const n=sum(a),b=a.map(x=>Math.floor(100*x/n));a.map((x,i)=>[100*x%n,i]).sort((a,b)=>b[0]-a[0]).slice(0,100-sum(b)).forEach(([,i])=>b[i]++);return b});
add('split-shifts','Positive work durations in fixed order. Split into two nonempty consecutive shifts to minimize the larger total. Return [firstShiftJobCount,largerTotal] with earliest split on ties. Fewer than two jobs returns null.',costs,
 a=>a.slice(1).map((_,i)=>[i+1,Math.max(sum(a.slice(0,i+1)),sum(a.slice(i+1)))]).sort((a,b)=>a[1]-b[1])[0]??null);
add('round-robin','All tickets arrive together with positive work units. Serve up to two units per ticket, moving unfinished tickets to the back. Return completion times in work units by original index.',costs,
 a=>{let t=0;const q=a.map((_,i)=>i),out=[];while(q.length){const i=q.shift();t+=Math.min(2,a[i]);a[i]-=2;if(a[i]>0)q.push(i);else out[i]=t}return out});

// 5. Small exact searches and dependency graphs.
function subsets(a){
 return Array.from({length:2**a.length},(_,mask)=>a.map((_,i)=>i).filter(i=>mask&(1<<i)));
}
add('training-budget','Each positive cost is one workshop. Choose a subset spending as much as possible up to 12. Break ties by fewer workshops then lexicographically smallest ascending index list. Return that index list. At most 8 items.',costs,
 a=>subsets(a).map(ids=>[sum(ids.map(i=>a[i])),ids]).filter(([s])=>s<=12).sort(([x,i],[y,j])=>y-x||i.length-j.length||String(i).localeCompare(String(j)))[0][1]);
add('nonadjacent','Daily potential savings. No two selected days may be adjacent. Return [maximumSum,numberOfDifferentIndexSubsetsAchievingIt]. The empty subset counts. At most 8 days.',costs,
 a=>{const sums=subsets(a).filter(ids=>ids.every((v,i)=>!i||v>ids[i-1]+1)).map(ids=>sum(ids.map(i=>a[i])));const max=Math.max(...sums);return [max,sums.filter(n=>n===max).length]});
add('equal-load','Partition all job hours between two teams. Return the minimum absolute difference in team totals. Empty teams allowed. At most 8 jobs.',costs,
 a=>Math.min(...subsets(a).map(ids=>Math.abs(sum(a)-2*sum(ids.map(i=>a[i]))))));
add('optimal-boxes','Return the minimum number of capacity 10 boxes needed for the positive weights. Items may be reordered but never split. At most 8 items.',costs,
 a=>{const dp=[0];for(let m=1;m<2**a.length;m++){dp[m]=a.length;for(let s=m;s;s=(s-1)&m)if(sum(a.filter((_,i)=>s&(1<<i)))<=10)dp[m]=Math.min(dp[m],1+dp[m^s])}return dp.at(-1)});
add('batch-discount','Group consecutive orders into batches of 1 to 3. Each batch costs 2 plus its largest order. Return minimum total cost covering all orders in order.',costs,
 a=>{const dp=[0];for(let i=1;i<=a.length;i++)dp[i]=Math.min(...[1,2,3].filter(n=>n<=i).map(n=>dp[i-n]+2+Math.max(...a.slice(i-n,i))));return dp.at(-1)});
const graphs=[['AB','BC','AD','AC'],[],['AA'],['BA','CA'],['AB','BA','CD'],['AC','BC','CD','EF'],['AC','AB','BC','CD','AD'],['AB','BC','CA','DE','EA'],['AC','BC','BD','CE','DE','EF','AF','BE']];
const deps='Input array of unique two-letter strings. AB means A must finish before B. Only letters present are jobs. ';
const nodes=g=>[...new Set(g.join(''))].sort();
function waves(g){
 let left=nodes(g);const result=[];
 while(left.length){
   const ready=left.filter(k=>!g.some(([a,b])=>b===k&&left.includes(a)));
   if(!ready.length)break;
   result.push(ready);left=left.filter(k=>!ready.includes(k));
 }
 return {result,left};
}
add('project-waves',deps+'Each day run all ready jobs simultaneously. Return an array of days, each an alphabetic array of job letters. Return null if any cycle exists.',graphs,
 g=>{const {result,left}=waves(g);return left.length?null:result});
add('blocked-jobs',deps+'Run everything possible. Return a sorted array of jobs that cannot finish due to cycles, including jobs downstream of cycles.',graphs,g=>waves(g).left);
function reachable(g,k){
 const seen=new Set(),todo=[k];
 while(todo.length){const v=todo.pop();for(const [a,b] of g)if(a===v&&!seen.has(b)){seen.add(b);todo.push(b)}}
 return seen;
}
add('impact',deps+'For each job count distinct other jobs reachable downstream, even with cycles. Return [job,count] pairs in job order A-Z.',graphs,
 g=>nodes(g).map(k=>{const s=reachable(g,k);s.delete(k);return [k,s.size]}));
add('redundant-links',deps+'Return the original strings in input order for edges whose destination is still reachable from the source by one or more steps after removing just that edge.',graphs,
 g=>g.filter(e=>reachable(g.filter(x=>x!==e),e[0]).has(e[1])));
add('project-orders',deps+'Count all valid serial schedules doing each job once. Return a number. Empty graph has one schedule. Cycles have none. At most six jobs.',graphs,
 g=>{function count(left){if(!left.length)return 1;return sum(left.filter(k=>!g.some(([a,b])=>b===k&&left.includes(a))).map(k=>count(left.filter(x=>x!==k))))}return count(nodes(g))});
module.exports=tasks;
