'use strict';
// Each task is one continuous user journey. A checkpoint consists of actions,
// visible result text, and optional DOM state. Only the first is public.
const tasks=[];
function label(id){
  const words=({prev:'Previous',qty:'Quantity',sku:'Product',sms:'SMS',id:'Invoice ID',raw:'Pasted data',
    giveBack:'Give back',nameSort:'Name',paySort:'Pay',importRows:'Import',role:'Job title'})[id]||id;
  return words[0].toUpperCase()+words.slice(1);
}
function entry(value){
  if(value.includes('\n'))return value.split('\n').map(v=>JSON.stringify(v)).join(' and ')+' on separate lines';
  return JSON.stringify(value);
}
function describeActions(controls,actions){
  return actions.map(({id,value})=>{
    const [field,key]=id.split(':');
    if(key)return 'press '+key+' in '+label(field);
    if(controls[id]==='button')return 'click '+label(id);
    if(controls[id]==='checkbox')return (value==='true'?'check ':'uncheck ')+label(id);
    if(controls[id]==='select')return 'select '+entry(value)+' in '+label(id);
    return value===''?'clear '+label(id):'enter '+entry(value)+' in '+label(id);
  }).join(', then ')||'load the page';
}
function example(controls,step,follow=false){
  const actions=describeActions(controls,step.actions);
  const extra=Object.entries(step.state).map(([key,v])=>{
    switch(key){
      case 'attr':return 'Set '+v[0]+' on #result to '+JSON.stringify(v[1])+'.';
      case 'type':case 'value':return 'The '+key+' of #'+v[0]+' should be '+JSON.stringify(v[1])+'.';
      case 'options':return 'The options in #'+v[0]+' should be '+v.slice(1).join(', ')+'.';
      case 'font':return 'Use '+v+'px text in #result.';
      case 'meter':return 'Set #meter to '+v+' out of 100.';
      case 'items':case 'rows':return 'Show '+v+' '+(key==='items'?'list item':'table row')+(v===1?'':'s')+' in #result.';
      case 'partial':return 'Set #'+v+'.indeterminate to true.';
      default:return '#'+v+' should be '+key+'.';
    }
  });
  const expected=step.state.items||step.state.rows?'Reading the result in order should give ':'The result should be ';
  return [follow?'On the same page, continue from that result.':'Try this example.',actions[0].toUpperCase()+actions.slice(1)+'.',expected+JSON.stringify(step.result)+'.',...extra].join(' ');
}
function add(id,fields,brief,steps,requiredOptions={}){
  const controls=Object.fromEntries(fields.split(' ').map(token=>{
    const [id,type='button']=token.split(':');return [id,type];
  }));
  const parseStep=([actions,result,state={}])=>({
    actions:actions?actions.split('|').map(token=>{
      const i=token.indexOf('=');
      return i<0?{id:token}:{id:token.slice(0,i),value:token.slice(i+1)};
    }):[],result:String(result),state
  });
  const journey=steps.map(parseStep);
  const followup=parseStep(require('./followups')[id]);
  const prompt=[brief,'',example(controls,journey[0]),example(controls,followup,true),'',
    'Use these HTML controls. The tests find them by their exact IDs.',
    ...Object.entries(controls).map(([id,type])=>'- '+label(id)+' ('+(['button','select','textarea'].includes(type)?type:type+' input')+', ID "'+id+'")'),
    'Give the result element the ID "result". Show only the requested output inside it.'].join('\n');
  tasks.push({id,level:1+Math.floor(tasks.length/10),controls,journey,followup,prompt,requiredOptions});
}

// 1. Direct interaction and immediately visible state.
add('desk-counter','arrive leave reset',
  "Build a counter for a room that starts empty. Click Arrive when someone comes in and Leave when someone goes out. Show the number of people in the room. If the count is already zero, Leave should do nothing. Reset should set the count back to zero.",[
 ['arrive',1],['arrive|arrive',3],['leave',2],['reset',0],['leave',0],['arrive|leave',0]]);
add('signature','person:text role:text',
  "I want to preview my email signature as I type my name and job title. Remove extra spaces from the ends of both fields. If I fill in both, show my name followed by a space, an em dash, a space and my title. If I fill in just one, show it on its own. Show \"Draft\" when both fields are blank.",[
 ['person=Jo','Jo'],['role=HR','Jo — HR'],['person=  Lee ','Lee — HR'],['person=','HR'],['role=','Draft'],['person=Sam|role=Ops','Sam — Ops']]);
add('subject-limit','subject:text',
  "Build an email subject counter. As I type, show how many of my 20 characters I have left. Let me keep typing past 20. When the count goes negative, add the class \"over\" to the result and use CSS to turn the text red. Remove the class when the count returns to zero or above.",[
 ['subject=Hello',15],['subject=12345678901234567890',0,{classOff:'over'}],['subject=123456789012345678901',-1,{classOn:'over',red:true}],['subject=ok',18,{classOff:'over'}],['subject=',20],['subject=Q4 plan',13]]);
add('privacy','code:password reveal:checkbox',
  "Give me a password field for an access code and a checkbox labeled Reveal. Start with the box unchecked, the code masked and the message \"Hidden\". Checking Reveal should change the field to plain text and show \"Visible\". Unchecking it should mask the code again and show \"Hidden\". Keep the code I typed when switching back and forth.",[
 ['code=4321|reveal=true','Visible',{type:['code','text']}],['reveal=false','Hidden',{type:['code','password']}],['reveal=true','Visible',{value:['code','4321']}],['code=17','Visible'],['reveal=false','Hidden',{value:['code','17']}],['reveal=true','Visible',{type:['code','text']}]]);
add('status-light','status:select',
  "Build a dropdown for my availability. When I choose a status, immediately display the corresponding message. Use \"here\" for \"Available\", \"busy\" for \"In meeting\" and \"away\" for \"Out\". Use the first string of each pair as the option value. Also put the selected value in the data-status attribute of the result.",[
 ['status=busy','In meeting',{attr:['data-status','busy']}],['status=away','Out',{attr:['data-status','away']}],['status=here','Available',{attr:['data-status','here']}],['status=away','Out'],['status=busy','In meeting'],['status=here','Available']],{status:['here','busy','away']});
add('font-preview','larger smaller normal',
  "Let me preview different font sizes. Start by displaying \"16px\" in 16-pixel text. Each click on Larger or Smaller should change both the displayed number and the actual font size by 2 pixels. Stop at 14 pixels on the low end and 20 on the high end. Normal should restore the starting size.",[
 ['larger','18px',{font:18}],['larger|larger','20px',{font:20}],['smaller','18px',{font:18}],['normal','16px',{font:16}],['smaller|smaller','14px',{font:14}],['larger','16px',{font:16}]]);
add('copy-cost','pages:number color:checkbox',
  "Show the cost of a print job as I change the page count or the Color checkbox. Start with Color unchecked. Black and white costs 5 cents per page and color costs 12 cents per page. Show the total in cents as a whole number without a currency symbol. Zero pages is fine. Show \"Invalid\" if the page count is blank or negative.",[
 ['pages=10',50],['color=true',120],['pages=0',0],['pages=-2','Invalid'],['pages=','Invalid'],['pages=3|color=false',15]]);
add('notify','email:checkbox chat:checkbox sms:checkbox',
  "Let me choose how to receive notifications. Start with all three boxes unchecked and show \"None\". Whenever I change a box, list the channels I selected. Always list Email first, then Chat, then SMS, regardless of the order I checked them. Separate names with a comma and a space. Return to \"None\" if I uncheck everything.",[
 ['chat=true','Chat'],['email=true','Email, Chat'],['sms=true','Email, Chat, SMS'],['chat=false','Email, SMS'],['email=false','SMS'],['sms=false','None']]);
add('meeting-length','start:time end:time',
  "Show how many minutes a meeting lasts. Recalculate whenever I change the start or end time. If the end time is earlier, the meeting finishes the next day. Equal times mean zero minutes. If either time is missing, show \"Pending\". Otherwise show just the number of minutes.",[
 ['start=09:00|end=10:15',75],['end=09:00',0],['start=23:50|end=00:15',25],['end=','Pending'],['end=23:49',1439],['start=','Pending']]);
add('policy','agree:checkbox submit reset',
  "Build a policy acknowledgment form. Start with the agreement box unchecked, Submit disabled and the message \"Pending\". Checking the box should enable Submit and show \"Ready\". Unchecking it should restore the starting state. When I click Submit, show \"Accepted\". Reset should put everything back to the starting state.",[
 ['agree=true','Ready',{enabled:'submit'}],['submit','Accepted'],['reset','Pending',{disabled:'submit',unchecked:'agree'}],['agree=true','Ready'],['agree=false','Pending',{disabled:'submit'}],['agree=true|submit','Accepted']]);

// 2. Forms, validation, and derived views.
add('travel-claim','miles:number rate:number calculate clear',
  "Help me calculate mileage reimbursement. When I click Calculate, multiply the miles traveled by the rate in cents per mile. Allow fractional miles. Round the total to the nearest cent, rounding half a cent up. Show just the number of cents. Show \"Invalid\" if either field is blank or negative. Clear should empty both fields and show \"Draft\".",[
 ['miles=12|rate=50|calculate',600],['miles=1.5|rate=3|calculate',5],['rate=-1|calculate','Invalid'],['clear','Draft',{value:['miles','']}],['rate=30|calculate','Invalid'],['miles=0|calculate',0]]);
add('badge-form','name:text issue',
  "Let me issue a name badge by clicking Issue or pressing Enter in the name field. Ignore spaces at the beginning and end of the name. If nothing remains, show \"Required\". Otherwise display the name in uppercase and empty the field so I can enter the next name. Keep me on the same page.",[
 ['name=Jo|issue','JO',{value:['name','']}],['name= Bo Li |name:Enter','BO LI'],['issue','Required'],['name=   |issue','Required'],['name=Zoë|issue','ZOË'],['name=abc|name:Enter','ABC',{value:['name','']}]]);
add('ticket-routing','team:select agent:select',
  "Help me assign a support ticket using two dropdowns. The team values are \"ops\" and \"hr\". For ops, offer Lee and Jo in that order. For hr, offer Ana and Bo in that order. Use each name as its option value. Whenever I switch teams, replace the agent list and select the first name. Show the team value and agent name separated by a slash whenever either selection changes.",[
 ['team=hr','hr/Ana',{options:['agent','Ana','Bo']}],['agent=Bo','hr/Bo'],['team=ops','ops/Lee',{options:['agent','Lee','Jo']}],['agent=Jo','ops/Jo'],['team=hr','hr/Ana'],['agent=Bo','hr/Bo']],{team:['ops','hr']});
add('expense-split','cents:number people:number split',
  "When I click Split, divide a bill in cents as evenly as possible among the people sharing it. Give one extra cent to each of the first few people until the remainder is gone. Show everyone's share in order, separated by commas without spaces. Show \"Invalid\" unless the amount is a whole number of cents at least zero and the number of people is a positive whole number.",[
 ['cents=10|people=3|split','4,3,3'],['people=0|split','Invalid'],['people=4|split','3,3,2,2'],['cents=1|split','1,0,0,0'],['cents=-3|split','Invalid'],['cents=0|people=2|split','0,0']]);
add('booking-dates','from:date to:date',
  "Count how many calendar days a booking covers, including both the first and last day. A same-day booking counts as one day. Count leap days and ignore daylight saving time changes. Update whenever either date changes. Show \"Pending\" if a date is missing and \"Reversed\" if the end date comes before the start. Otherwise show the day count.",[
 ['from=2024-02-28|to=2024-03-01',3],['to=2024-02-28',1],['to=2024-01-01','Reversed'],['from=2023-12-31',2],['from=','Pending'],['from=2024-01-01|to=2024-01-31',31]]);
add('directory','query:text clear',
  "Make a searchable staff directory with Ana Bell, Sam Lee and Jo Bell in that order. As I type, show names containing my search text anywhere. Ignore capitalization and spaces at the ends of my search. Keep the original order and put each match in its own list item. Show \"None\" if there are no matches. An empty search shows everyone. Clear should empty the field and restore the full list.",[
 ['query=bell','Ana Bell Jo Bell',{items:2}],['query= SAM ','Sam Lee',{items:1}],['query=z','None',{items:0}],['clear','Ana Bell Sam Lee Jo Bell',{items:3,value:['query','']}],['query=jo','Jo Bell'],['query=ana','Ana Bell']]);
add('room-vote','small large undo',
  "Help us vote on a meeting room. Start both vote counts at zero. Clicking Small or Large adds one vote for that room. Show the Small count, a colon and the Large count with no spaces. Undo should take back the most recent vote for either room. Allow repeated undos and do nothing if no votes remain.",[
 ['large','0:1'],['small|large','1:2'],['undo','1:1'],['undo','0:1'],['undo|undo','0:0'],['small|small','2:0']]);
add('mail-preview','names:textarea prefix:text render',
  "Help me preview personalized greetings. I'll enter one name per line and an optional greeting in the prefix field. When I click Render, trim spaces around the greeting and each name, skip blank lines and keep duplicates. Show one list item per name in the original order. If there is a greeting, put it before each name with one space between them. Display any HTML I type as literal text. Show \"None\" if there are no names.",[
 ['prefix=Hi|names=Jo\nBo|render','Hi Jo Hi Bo',{items:2}],['names= A \n\n B |render','Hi A Hi B',{items:2}],['names=<b>Sam</b>|render','Hi <b>Sam</b>',{items:1}],['prefix=|names=Pat|render','Pat'],['names=|render','None'],['names=X\nX|render','X X',{items:2}]]);
add('coffee-order','size:select milk:checkbox qty:number',
  "Calculate the price of a coffee order whenever I change the size, quantity or milk option. Small costs 200 cents, medium 300 and large 400. Use \"s\", \"m\" and \"l\" as the dropdown values. Start with Milk unchecked. Checking it adds 40 cents per cup. Show the total in cents as a number. Show \"Invalid\" if the quantity is blank, zero or negative.",[
 ['size=m|qty=2',600],['milk=true',680],['size=l',880],['qty=0','Invalid'],['size=s|qty=3',720],['milk=false',600]],{size:['s','m','l']});
add('goal-meter','done:number goal:number',
  "Show progress toward a goal as I edit the amount completed and the goal. Divide the amount completed by the goal, multiply by 100 and round to the nearest whole percent. Stop at 100%. Show the number with a percent sign and update a progress bar with ID \"meter\" and a maximum of 100. If either field is empty, the amount completed is negative or the goal is zero or less, show \"Invalid\" and set the bar to zero.",[
 ['done=1|goal=3','33%',{meter:33}],['done=2','67%',{meter:67}],['done=8','100%',{meter:100}],['goal=0','Invalid',{meter:0}],['goal=10','80%',{meter:80}],['done=-1','Invalid',{meter:0}]]);

// 3. Dynamic lists and multi-step editing.
add('agenda','topic:text add remove clear',
  "Build a meeting agenda. Add should put the topic at the end of the list and clear the input. Trim spaces around the topic and ignore blank topics. Let me add the same topic more than once. Show one list item per topic. Remove should delete the last topic. Clear should delete all topics. Show \"Empty\" when there are none.",[
 ['topic=Budget|add','Budget',{items:1,value:['topic','']}],['topic=Hiring|add','Budget Hiring',{items:2}],['topic= |add','Budget Hiring'],['topic=Budget|add','Budget Hiring Budget'],['remove','Budget Hiring'],['clear','Empty',{items:0}]]);
add('checklist','pack:checkbox sign:checkbox send:checkbox reset',
  "Make a checklist for packing, signing and sending a document. Start with all three tasks unchecked. Each time I check or uncheck a task, show how many are done out of three, starting at \"0/3\". Add the class \"complete\" to the result only while all three are checked. Reset should uncheck everything and update the count.",[
 ['pack=true','1/3'],['send=true','2/3'],['sign=true','3/3',{classOn:'complete'}],['pack=false','2/3',{classOff:'complete'}],['reset','0/3',{unchecked:'send'}],['sign=true','1/3',{unchecked:'pack'}]]);
add('roster','person:text add remove',
  "Build a staff roster. I'll type a name and click Add or Remove. Before either action, remove spaces from the ends and convert the name to lowercase. Ignore blank names and never add a person twice. Removing a name that isn't listed should do nothing. Show the lowercase names in alphabetical order, one list item per person. Show \"None\" when the roster is empty.",[
 ['person=ZoE|add','zoe'],['person= Ana |add','ana zoe',{items:2}],['person=ANA|add','ana zoe',{items:2}],['person=zoe|remove','ana'],['person=Bob|remove','ana'],['person=ANA|remove','None']]);
add('supply-table','item:text qty:number add clear',
  "Keep a table of office supplies. When I click Add, add the quantity to the total for that item. Ignore quantities of zero or less. Keep items in the order I first added them. Use the table body as the result. Give each item one row with two cells, the name and its total quantity. Keep headings outside the result. Clear should remove all the rows.",[
 ['item=Pen|qty=2|add','Pen 2',{rows:1}],['item=Pad|qty=3|add','Pen 2 Pad 3',{rows:2}],['item=Pen|qty=4|add','Pen 6 Pad 3',{rows:2}],['item=Ink|qty=0|add','Pen 6 Pad 3'],['clear','',{rows:0}],['item=Ink|qty=1|add','Ink 1',{rows:1}]]);
add('sort-pay','nameSort paySort',
  "Make a sortable pay table. Start with Ana earning 10, Cal earning 2 and Bo earning 30, in that order. Put the rows in the result table body with two cells per row, name followed by pay. Keep the headings outside it. Clicking Name sorts alphabetically and clicking Pay sorts numerically. Start each new column in ascending order. Clicking the same column again reverses the order.",[
 ['paySort','Cal 2 Ana 10 Bo 30',{rows:3}],['paySort','Bo 30 Ana 10 Cal 2'],['nameSort','Ana 10 Bo 30 Cal 2'],['nameSort','Cal 2 Bo 30 Ana 10'],['paySort','Cal 2 Ana 10 Bo 30'],['nameSort','Ana 10 Bo 30 Cal 2',{rows:3}]]);
add('page-files','prev next',
  "Let me browse five files named A, B, C, D and E, in that order. Show two files per page as separate list items, starting with the first page. Next moves forward one page and Previous moves back one. Disable Previous on the first page and Next on the last page. Enable them again when I can move in that direction.",[
 ['','A B',{disabled:'prev',items:2}],['next','C D',{enabled:'prev'}],['next','E',{disabled:'next',items:1}],['prev','C D',{enabled:'next'}],['prev','A B',{disabled:'prev'}],['next','C D']]);
add('ticket-queue','ticket:text enqueue serve urgent',
  "Build a waiting line for support tickets. Trim spaces around the ticket ID. Enqueue adds a ticket to the back and Urgent adds it to the front. Ignore blank IDs and IDs already in the line, even for urgent requests. Serve removes the first ticket if there is one. Show the IDs in line order with a space between them, or \"Idle\" when the line is empty.",[
 ['ticket=A|enqueue','A'],['ticket=B|enqueue','A B'],['ticket=X|urgent','X A B'],['ticket=A|urgent','X A B'],['serve','A B'],['serve|serve|serve','Idle']]);
add('snippets','note:textarea save restore erase',
  "Make a scratchpad with one saved note. Save should remember the current text, including line breaks, and show \"Saved\". Keep the note in memory while the page is open. Restore should replace my edits with the saved text and show \"Restored\". If I haven't saved anything, show \"Empty\". Erase should clear both the saved note and the editor and show \"Empty\".",[
 ['note=Call Jo|save','Saved'],['note=Scratch|restore','Restored',{value:['note','Call Jo']}],['note=One\nTwo|save','Saved'],['note=X|restore','Restored',{value:['note','One\nTwo']}],['erase','Empty',{value:['note','']}],['restore','Empty']]);
add('time-log','minutes:number log undo',
  "Help me track time spent on a project. When I click Log, record the minutes only if I entered a positive whole number. Undo removes the most recent recorded entry. Disable Undo when there are no entries. Show the total as hours and two digits for minutes, starting at \"0:00\".",[
 ['minutes=55|log','0:55',{enabled:'undo'}],['minutes=10|log','1:05'],['minutes=0|log','1:05'],['minutes=120|log','3:05'],['undo|undo','0:55'],['undo','0:00',{disabled:'undo'}]]);
add('filter-orders','team:select open:checkbox',
  "Show four orders in this order. A belongs to HR and is open. B belongs to Operations and is closed. C belongs to Operations and is open. D belongs to HR and is closed. Give me a team dropdown with values \"all\", \"hr\" and \"ops\", and an Open only checkbox. Start with all teams and the box unchecked. Apply both filters whenever either changes. Show just the matching order IDs in their original order, one list item per order.",[
 ['','A B C D',{items:4}],['open=true','A C'],['team=ops','C',{items:1}],['team=hr','A'],['open=false','A D'],['team=all','A B C D']],{team:['all','hr','ops']});

// 4. Coupled controls and workflow transitions.
add('approval','amount:number request approve reject revise',
  "Build a spending request form. Start in \"Draft\" with the amount editable. When I click Request, show \"Invalid\" if the amount is zero or less. For a positive amount, show \"Pending\", disable the amount field and enable Approve and Reject. Reject should show \"Rejected\". Revise should return to \"Draft\" and let me edit the amount again. Approve should show \"Approved\". Only allow Approve and Reject while a request is pending.",[
 ['amount=0|request','Invalid'],['amount=20|request','Pending',{disabled:'amount',enabled:'approve'}],['reject','Rejected'],['revise','Draft',{enabled:'amount'}],['amount=40|request','Pending',{enabled:'reject'}],['approve','Approved',{disabled:'approve'}]]);
add('dual-list','pool:select chosen:select move back',
  "Help me choose attendees using two dropdowns. Start with Ana, Bo and Jo in the available pool and nobody in the chosen list. Use each name as its option value and omit placeholders. Move transfers the selected person from the pool to the chosen list. Back transfers a selected person the other way. Keep both lists alphabetical. Show the chosen names in alphabetical order separated by commas without spaces, or \"None\" if nobody is chosen.",[
 ['pool=Bo|move','Bo',{options:['pool','Ana','Jo']}],['pool=Ana|move','Ana,Bo',{options:['chosen','Ana','Bo']}],['chosen=Bo|back','Ana'],['pool=Jo|move','Ana,Jo'],['chosen=Ana|back','Jo'],['chosen=Jo|back','None',{options:['pool','Ana','Bo','Jo']}]],{pool:['Ana','Bo','Jo']});
add('budget-bar','limit:number cost:number spend undo',
  "Help me track a spending budget. Start with no purchases. Each time I click Spend, record the cost if it is positive. Undo removes the most recent purchase. Show the budget limit minus all recorded purchases. If I change the limit, recalculate immediately and keep the purchases. Let the balance go negative. Give the result the CSS class \"over\" only while the balance is below zero.",[
 ['limit=100|cost=40|spend',60],['cost=60|spend',0,{classOff:'over'}],['cost=10|spend',-10,{classOn:'over'}],['limit=120',10,{classOff:'over'}],['undo',20],['undo|undo',120]]);
add('batch-invite','all:checkbox a:checkbox b:checkbox c:checkbox invite',
  "Let me select people A, B and C to invite. Start with nobody selected. Checking All selects everyone and unchecking it clears everyone. When I change an individual box, make All checked if everyone is selected, unchecked if nobody is selected and indeterminate if only some are selected. Show the selected letters in alphabetical order with no spaces. When nobody is selected, show \"None\" and disable Invite. Otherwise enable Invite.",[
 ['a=true','A',{partial:'all'}],['all=true','ABC',{checked:'b'}],['b=false','AC',{partial:'all'}],['b=true','ABC',{checked:'all'}],['all=false','None',{disabled:'invite'}],['c=true','C',{enabled:'invite'}]]);
add('smart-search','query:text next prev',
  "Let me browse search results one person at a time. Search Ana, Ben, Ann and Ali in that order. Match the search text anywhere in each name and ignore capitalization. An empty search matches everyone. Each time I edit the search, show the first match. Next and Previous should cycle through the matches, wrapping around at either end. Show \"None\" if there are no matches.",[
 ['query=AN','Ana'],['prev','Ann'],['next','Ana'],['query=zzz','None'],['query=a|next|next','Ali'],['query=|prev','Ali']]);
add('reorder','tasks:select up down',
  "Let me reorder a project plan. Start with Plan, Build and Test in a dropdown, in that order. Each option's value should match its name. Up and Down move the selected task one position. Keep that task selected after it moves. Disable Up at the top and Down at the bottom. Update the buttons when I change the selection or move a task. Show the full task order with spaces between names.",[
 ['tasks=Build|up','Build Plan Test',{disabled:'up',value:['tasks','Build']}],['down','Plan Build Test'],['down','Plan Test Build',{disabled:'down'}],['tasks=Plan|down','Test Plan Build'],['tasks=Build|up','Test Build Plan'],['up','Build Test Plan',{options:['tasks','Build','Test','Plan']}]],{tasks:['Plan','Build','Test']});
add('invoice-editor','id:text cents:number save remove',
  "Keep a running total of invoices. When I click Save, store the amount in cents under the invoice ID. Saving the same ID again replaces its amount. Ignore saves if the ID is blank or the amount is missing or not positive. Remove deletes the invoice with that ID if it exists. After either action, show the number of invoices followed by a slash and the total cents, without spaces.",[
 ['id=A|cents=50|save','1/50'],['id=B|cents=20|save','2/70'],['id=A|cents=15|save','2/35'],['id=A|cents=-1|save','2/35'],['id=C|remove','2/35'],['id=A|remove','1/20']]);
add('csv-table','raw:textarea importRows reverse',
  "Let me paste a list into a text area and click Import to replace the current table. Each line must contain exactly one name and one integer separated by a comma. Trim spaces around both fields, accept zero and negative integers, and skip blank or malformed lines. Use the result table body for the imported rows. Give each row two cells, name first and number second. Keep headings outside it. Reverse should flip the order of the current rows.",[
 ['raw=Ana,1\nBo,2|importRows','Ana 1 Bo 2',{rows:2}],['reverse','Bo 2 Ana 1'],['raw=bad\n Jo , 3 \nA,xx|importRows','Jo 3',{rows:1}],['raw=x,1,2|importRows','',{rows:0}],['raw=X,0\nY,-1|importRows','X 0 Y -1'],['reverse','Y -1 X 0']]);
add('timesheet','day:select hours:number save clear',
  "Build a timesheet for Monday through Wednesday. Use \"Mon\", \"Tue\" and \"Wed\" as the day values. Save should record the hours for the selected day, replacing any earlier entry. Ignore blank entries and values outside 0 through 24. When I switch days, fill in the saved hours or leave the field empty if I haven't saved that day. Clear should remove only the selected day's entry and empty its field. Always show the total hours saved across all days.",[
 ['day=Mon|hours=5|save',5],['day=Tue',5,{value:['hours','']}],['hours=8|save',13],['day=Mon',13,{value:['hours','5']}],['hours=25|save',13],['clear',8,{value:['hours','']}]],{day:['Mon','Tue','Wed']});
add('equipment','device:select borrow giveBack',
  "Track two laptops and one phone available to borrow. Use \"laptop\" and \"phone\" as the dropdown values. Borrow takes one of the selected devices and Give back returns one. Track the two inventories separately. Whenever I switch devices or click a button, show how many of that device are available. Disable Borrow when none are left and Give back when all are back. Otherwise enable the corresponding button.",[
 ['device=phone|borrow',0,{disabled:'borrow'}],['device=laptop',2,{disabled:'giveBack'}],['borrow|borrow',0,{disabled:'borrow'}],['giveBack',1,{enabled:'borrow'}],['device=phone',0],['giveBack',1,{disabled:'giveBack'}]],{device:['laptop','phone']});

// 5. History, reconciliation and interacting constraints.
add('undo-redo','text:textarea commit undo redo',
  "Build a text editor that lets me save versions while the page is open. Version 0 is empty. Commit saves the current text as the next version. Undo and Redo move one version at a time and restore its text. If I commit after undoing, discard the versions ahead of me. Disable Undo at the first version and Redo at the last. Show the current version number, a slash and the last version number, starting at \"0/0\".",[
 ['text=A|commit','1/1',{disabled:'redo'}],['text=B|commit','2/2'],['undo','1/2',{value:['text','A']}],['redo','2/2',{value:['text','B']}],['undo|text=C|commit','2/2',{disabled:'redo'}],['undo|undo','0/2',{disabled:'undo',value:['text','']}]]);
add('training-seats','name:text join cancel capacity:number',
  "Manage signups for a training session with two seats to start. Join adds a name to the end of the signup list unless it is already there. Cancel removes that name. Give seats to the first people in line and put everyone else on a waiting list. Reassign seats immediately when I change capacity, join or cancel, keeping the original signup order. Show seated names first, then a slash, then waiting names. Separate names with commas and no spaces. Use a dash for either empty list.",[
 ['name=Jo|join','Jo/-'],['name=Bo|join|name=Ana|join','Jo,Bo/Ana'],['capacity=1','Jo/Bo,Ana'],['name=Bo|cancel','Jo/Ana'],['capacity=3','Jo,Ana/-'],['name=Jo|join|name=Jo|cancel','Ana/-']]);
add('conflict-desk','start:number end:number book undo',
  "Let me book a shared desk by entering a start hour and an end hour and clicking Book. Both hours must be whole numbers and the start must be earlier. Otherwise show \"Invalid\". A booking can start when another ends. If any time overlaps an existing booking, show \"Conflict\". Keep existing bookings unchanged after either error. Undo removes the most recent successful booking. After a successful booking or undo, list the ranges by start time like \"1-3,5-7\", or show \"Empty\" if none remain.",[
 ['start=5|end=7|book','5-7'],['start=1|end=5|book','1-5,5-7'],['start=4|end=6|book','Conflict'],['start=2|end=2|book','Invalid'],['undo','5-7'],['undo','Empty']]);
add('tax-quote','units:number price:number discount:select taxable:checkbox add clear',
  "Calculate a running order total in cents. Start with a 0% discount and Taxable unchecked. Each click on Add records one line. First multiply the whole number of units by the unit price in cents. Apply the selected percentage discount using dropdown values \"0\", \"10\" and \"25\". Round the discounted price to the nearest cent. If Taxable is checked, calculate 5% tax on that rounded price, round the tax to the nearest cent and add it to the line. Round half cents up at both steps. Show the total of all recorded lines. Clear removes all lines and shows zero.",[
 ['units=2|price=50|add',100],['discount=10|taxable=true|add',195],['price=7|units=1|discount=25|add',200],['clear',0],['price=10|units=1|discount=0|taxable=true|add',11],['taxable=false|discount=25|price=2|units=1|add',13]],{discount:['0','10','25']});
add('leave-bank','earned:number used:number post undo',
  "Build a paid time off tracker. I start with 8 hours and can keep at most 10. When I click Post, first add the hours I earned. Discard any hours above 10, then subtract the hours I used. For example, if I earn 5 hours, I reach the cap of 10. Using 4 hours then leaves me with 6. If I try to use more hours than I have, show \"Denied\" and leave my balance and history alone. Otherwise save and show my new balance. Undo should restore and show the balance I had just before the last successful Post.",[
 ['earned=5|used=4|post',6],['earned=0|used=7|post','Denied'],['undo',8],['earned=1|used=0|post',9],['earned=3|used=10|post',0],['undo',9]]);
add('kanban','name:text add advance reset filter:select',
  "Help me track tasks through three stages. Add puts a new task in Todo. Ignore duplicate names. When I enter an existing task name and click Advance, move it from Todo to Doing or from Doing to Done. Leave finished tasks in Done. Use a dropdown with values \"All\", \"Todo\", \"Doing\" and \"Done\". Start with All and update the list whenever I change the filter or a task. Keep the order in which I added tasks. Each list item should show the task name, a space and its stage. Show \"Empty\" if nothing matches. Reset removes all tasks.",[
 ['name=Plan|add','Plan Todo',{items:1}],['name=Call|add|name=Plan|advance','Plan Doing Call Todo'],['filter=Todo','Call Todo'],['name=Call|advance','Empty'],['filter=Doing','Plan Doing Call Doing',{items:2}],['reset','Empty',{items:0}]],{filter:['All','Todo','Doing','Done']});
add('stock-cart','sku:select qty:number add remove checkout',
  "Build an order form for two products. Start with 3 units of A at 5 each and 2 units of B at 7 each. Use \"A\" and \"B\" as the dropdown values and select A first. Add puts the requested quantity in the cart. Count any units already in the cart when checking stock. If there isn't enough, show \"Unavailable\" and leave the cart unchanged. Remove takes all units of the selected product out of the cart. Checkout deducts the cart quantities from stock and empties the cart. After any successful action, show the total cost of the current cart.",[
 ['qty=2|add',10],['sku=B|qty=1|add',17],['qty=2|add','Unavailable'],['remove',10],['checkout',0],['sku=A|qty=2|add','Unavailable']],{sku:['A','B']});
add('reconcile','due:textarea paid:textarea compare sort',
  "Help me find unpaid balances. I'll paste amounts due in one box and payments in another. Each line contains an ID, a comma and a whole number. Each ID appears once in the amounts due but may have several payments. When I click Compare, replace the table with the current results. Subtract all payments for each ID from its amount due. Ignore payments for unknown IDs. Show only positive balances in the original order of the amounts due. Use the result table body with one row per ID and two cells, ID and balance. Sort should put the largest balance first and break ties by ID in alphabetical order.",[
 ['due=A,30\nB,50|paid=A,5\nA,5|compare','A 20 B 50',{rows:2}],['sort','B 50 A 20'],['paid=A,31\nZ,8|compare','B 50',{rows:1}],['paid=B,50\nA,30|compare','',{rows:0}],['due=Z,3\nB,3|paid=|compare','Z 3 B 3'],['sort','B 3 Z 3']]);
add('incident-board','code:text severity:number add close high:checkbox',
  "Build an incident list. Add records a ticket code and its severity. If the code is already listed, update its severity. Close removes the ticket with that code. Start with the High severity checkbox unchecked. When checked, show only tickets with severity 3 or higher. Refresh the list whenever I change the checkbox or a ticket. Put the highest severity first and sort ties alphabetically by code. Show just the ticket code in each list item, or \"None\" if there are no visible tickets.",[
 ['code=B|severity=2|add','B'],['code=A|severity=2|add','A B',{items:2}],['high=true','None'],['code=B|severity=4|add','B'],['high=false','B A'],['code=B|close','A',{items:1}]]);
add('shift-planner','start:number end:number add undo minimum:number',
  "Show which hours are short of staff from 9 a.m. to 1 p.m. Check the four hours starting at 9, 10, 11 and 12. I'll enter whole hours using a 24-hour clock. Add records one person's shift. Count the start hour and stop before the end hour. Two identical shifts count as two people. Undo removes the last shift I added. Start with a minimum of one person per hour. Whenever I edit the minimum or change the shifts, list the starting hours with too few people, earliest first, separated by commas without spaces. Show \"Covered\" if every hour has enough people.",[
 ['start=9|end=11|add','11,12'],['start=11|end=13|add','Covered'],['minimum=2','9,10,11,12'],['start=10|end=12|add','9,12'],['start=9|end=13|add','Covered'],['undo','9,12']]);
module.exports=tasks;
