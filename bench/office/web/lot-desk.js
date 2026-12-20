'use strict';
// lot-desk-v1. Can the agent preserve exact lot ownership across failed edits and history branches?
const {gradeSite}=require('./dom');
const controls={order:'text',qty:'number',save:'button',cancel:'button',ship:'button',undo:'button',redo:'button'};
const prompt=`Build an offline warehouse reservation desk. Use visible labeled inputs order (text) and qty (number), buttons save, cancel, ship, undo, redo, and a visible output result. These are exact HTML IDs. Keep buttons enabled. Actions happen on clicks only.
Start with free stock in lots A,B,C,D respectively 4,3,2,5 units. Unit prices in cents are 105,85,155,95. Allocate in expiry order C,B,A,D, taking as many as possible before moving on. A trimmed uppercased order ID must be one ASCII letter followed by one digit. Save takes a positive whole quantity up to 14. Use the numeric value, not the spelling. It creates or replaces that order's entire reservation. First release that order's old units, then allocate afresh, even at unchanged quantity. Never move other orders. Reject insufficient stock atomically.
Cancel releases exactly that order's lots. Ship permanently consumes that order's reserved units and adds its invoice to revenue. Remove the order on either action. IDs can be reused. Cancel and ship ignore quantity. Unknown IDs, invalid input, insufficient stock and empty undo or redo all show only Error, changing nothing (including history).
Invoice each order separately. For 5 or more units give 10% off that order subtotal, rounding the discounted total once to the nearest integer cent with halves up. Otherwise use full prices. Every successful save (including identical), cancel or ship pushes one history entry and clears redo. Undo and redo move one action at a time and restore all inventory, reservations and money. Ignore both fields for undo and redo. Never clear or change the input fields.
Initially and after every success display only this exact format in result: free counts A,B,C,D then | then revenue in cents then | then active orders sorted by ID, comma separated as ID:quantity:invoiceCents, or - if none. No spaces. Initial: 4,3,2,5|0|-.
Example: set order to x1 and qty to 5 and click save => 4,0,0,5|0|X1:5:509. Then ship => 4,0,0,5|509|-.`;
function step(commands,result){
  const actions=[];
  for(const cmd of commands.split(' ')){
    const [action,order,qty]=cmd.split('/');
    if(order!==undefined)actions.push({id:'order',value:order.replaceAll('_',' ')});
    if(qty!==undefined)actions.push({id:'qty',value:qty});
    actions.push({id:action});
  }
  return {actions,result,state:{}};
}
// The first action and public continuation alone are used for agent feedback.
const publicFirst=step('save/x1/5','4,0,0,5|0|X1:5:509');
const lanes=[
  [publicFirst,
    step('save/A2/3','1,0,0,5|0|A2:3:315,X1:5:509'),
    step('save/_x1_/12','Error'),
    step('cancel/A2 save/x1/6','3,0,0,5|0|X1:6:603'),
    step('ship save/X1/5','0,0,0,3|603|X1:5:455'),
    step('undo undo redo','3,0,0,5|603|-')],
  [step('save/b2/2 save/A1/5','2,0,0,5|0|A1:5:419,B2:2:310'),
    step('cancel/B2 save/a1/5','4,0,0,5|0|A1:5:509'),
    step('save/C3/9 ship/A1','0,0,0,0|509|C3:9:806'),
    step('save/C3/10 undo','0,0,0,0|0|A1:5:509,C3:9:806'),
    step('cancel/Z9/0 redo','0,0,0,0|509|C3:9:806'),
    step('cancel/C3 save/A1/5','0,0,0,4|509|A1:5:464')],
  [step('save/AA/2','Error'),step('save/Z8/1.5','Error'),
    step('save/_z8_/14 save/Z8/14 undo','0,0,0,0|0|Z8:14:1314'),
    step('undo undo','Error'),
    step('redo save/Z8/0 redo','0,0,0,0|0|Z8:14:1314'),
    step('undo undo save/B1/1 redo undo redo ship/B1/-1','4,3,1,5|155|-')]
];
const task={id:'lot-desk',level:6,prompt,controls,journey:lanes[0],followup:step('ship','4,0,0,5|509|-')};
// The tie-breaker adds a reverse ledger without changing the original journeys.
const returns={...task,id:'lot-returns',controls:{...controls,refund:'button'},prompt:prompt+`
Also include an enabled button with ID refund. It takes order and qty, using save's validation. It returns that many shipped units to their original lots and subtracts their exact allocated cents from revenue. It does not touch active reservations. Keep a separate unreturned stack per ID across ID reuse. Return newest shipment first, last unit allocated first within a shipment. One refund can span shipments. Excess returns fail atomically. Every successful refund is a single undoable action, and all history rules include the return ledger.
At shipment, allocate the invoice cents across the order's individual units. Give each its full price for undiscounted orders. With discount give each the floor of its own 90% price, then distribute the remaining invoice cents one per unit starting at the first unit allocated (C,B,A,D order including repeats). Do not recalculate discounts when refunding. After the example above, refund 1 for X1. Revenue becomes 433 and one B is restored. Output 4,1,0,5|433|-.`};
const extra=[
  [step('save/x1/5 ship refund/X1/1','4,1,0,5|433|-'),
    step('refund','4,2,0,5|357|-'),step('refund','4,3,0,5|280|-'),
    step('save/X1/2 refund/x1/2','4,1,2,5|0|X1:2:170'),
    step('ship refund/X1/3','Error'),step('refund/X1/2','4,3,2,5|0|-')],
  [step('save/A1/6 ship save/B2/1 ship save/A1/3 ship','0,0,0,4|1013|-'),
    step('refund/A1/4','3,0,0,5|614|-'),
    step('refund/B2/1','4,0,0,5|509|-'),
    step('undo refund/A1/6','Error'),step('redo refund/A1/3','4,3,0,5|280|-'),
    step('undo undo redo redo refund/A1/2','4,3,2,5|0|-')],
  [step('save/D8/14 ship refund/_d8_/7','2,0,0,5|701|-'),
    step('save/C4/7 refund/D8/7','2,3,2,0|0|C4:7:617'),
    step('undo ship/C4/0 refund/C4/1','0,0,0,1|1233|-'),
    step('undo undo undo redo refund/D8/8','Error'),
    step('redo undo cancel/C4 redo','Error'),
    step('refund/D8/7','4,3,2,5|0|-')]
];
async function grade(browser,t,files,signal,publicOnly,route){
  if(publicOnly)return gradeSite(browser,t,files,signal,true,route);
  const checks=[];
  for(const [index,journey] of (t.id===returns.id?lanes.concat(extra):lanes).entries()){
    const row=await gradeSite(browser,{...t,journey},files,signal);
    checks.push(...row.slice(index?3:0).map(c=>({...c,name:'Lane '+(index+1)+' · '+c.name})));
  }
  return checks;
}
module.exports={task,returns,grade};
