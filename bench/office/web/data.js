'use strict';
// Only the brief and public CSV go to the agent. Other workbooks stay server-side.
const Papa=require('papaparse');
const tasks=[];
function add(id,title,brief,columns,control,change,fixtures){
  const sample=Papa.unparse(fixtures[0].input);
  const prompt=brief+'\n\nEdit app.js. SpudCode already imports CSV and Excel files, previews them and handles both downloads. Return an array of objects from calculate, with keys in this order: '+columns.join(', ')+'. Use numbers for numeric results. Create the controls inside #controls and update results when they change. Put any warnings in #issues. Reject missing required columns with a clear error and no results. Reset controls in onLoad when a new file arrives. Call refresh() when the user changes a control.\n\nTry this CSV\n'+sample+'\n\nExpected rows on first upload\n'+JSON.stringify(fixtures[0].expected);
  tasks.push({id,title,level:tasks.length+1,data:true,columns,control,change,fixtures,prompt,sample});
}
const expenses=['ID','Date','Department','Amount'];
add('expense-cleaner','Expense report cleaner',
  'Clean expenses for reimbursement. Keep the first valid row for each trimmed ID. Reject missing IDs or departments, dates outside the YYYY-MM-DD calendar format, and amounts that are blank, nonnumeric or negative. Strip dollar signs, commas and outer spaces from amounts. Trim department names. Preserve input order. Show the number of rejected rows in #issues, including duplicates. Add a checkbox with ID refunds to include valid negative amounts when checked. Start unchecked.',
  expenses,'refunds',true,[
    {input:[expenses,[' R1 ','2026-02-01',' Ops ','$1,234.50'],['R1','2026-02-02','Sales','5'],['R2','2026-02-30','Sales','9'],['R3','2026-02-03','Ops','-4']],
      expected:[['R1','2026-02-01','Ops',1234.5]],rejected:3,changed:[['R1','2026-02-01','Ops',1234.5],['R3','2026-02-03','Ops',-4]]},
    {input:[expenses,['K','2024-02-29',' IT ',7],['B','2024-03-01','HR',0],['C','2024-04-01','IT','bad']],
      expected:[['K','2024-02-29','IT',7],['B','2024-03-01','HR',0]],rejected:1},
    {input:[expenses,['Z','2023-02-29','IT','2'],['Z','2025-03-11','IT','$2.99'],['','2025-03-09','Ops','5'],['Y','2025-02-01',' ','6'],['K','2025-02-01','Sales','']],
      expected:[['Z','2025-03-11','IT',2.99]],rejected:4},
    {input:[['ID','Amount'],['Q',7]]}
  ]);
const purchases=['Year','Month','Department','Amount'];
add('spending-pivot','Quarterly spending cross-tab',
  'Summarize first-quarter spending by department. Add a year dropdown with ID year, defaulting to the latest year in the file. Month is a number from 1 through 3. Sum purchases for each month and department in that year. Use zero for missing months. Sort departments alphabetically. Show a Total column and a final Total row. Ignore rows with blank or nonnumeric amounts.',
  ['Department','Jan','Feb','Mar','Total'],'year','2024',[
    {input:[purchases,[2025,1,'Ops',10],[2024,2,'Sales',9],[2025,1,'Ops',5],[2025,3,'HR',12]],
      expected:[['HR',0,0,12,12],['Ops',15,0,0,15],['Total',15,0,12,27]],changed:[['Sales',0,9,0,9],['Total',0,9,0,9]]},
    {input:[purchases,[2022,1,'IT',4],[2023,3,'IT',6],[2023,2,'IT',3],[2023,1,'Ops',10]],
      expected:[['IT',0,3,6,9],['Ops',10,0,0,10],['Total',10,3,6,19]]},
    {input:[purchases,[2026,2,'Legal',12],[2026,2,'Legal',-3],[2026,1,'Legal','oops'],[2026,3,'Sales',0]],
      expected:[['Legal',0,9,0,9],['Sales',0,0,0,0],['Total',0,9,0,9]]},
    {input:[['Department','Year'],['Ops',2024]]}
  ]);
const sales=['Ads','People','Discount','Sales'];
function sampleFit(coeff,extra=false){
  const xs=[[1,2,0],[2,2,1],[4,3,2],[6,2,0],[4,5,1],[2,4,0],[5,6,2],[7,3,1]];
  const [b,a,p,d]=coeff,forecast=(x,y,z)=>b+a*x+p*y+d*z;
  const input=[sales,...xs.map(v=>[...v,forecast(...v)])];
  if(extra){
    const [x,y,z,v]=input[1];
    input.push([x,y,z,v-2],[x,y,z,v+2]);
  }
  const values=input.slice(1).map(row=>row[3]),mean=values.reduce((a,b)=>a+b)/values.length;
  const r2=1-(extra?8:0)/values.reduce((s,y)=>s+(y-mean)**2,0);
  if(extra)input.push(['',4,2,10],[9,'bad',1,7]);
  return {input,expected:[[...coeff,r2,forecast(5,3,1)]],changed:[[...coeff,r2,forecast(9,3,1)]]};
}
add('sales-regression','Sales forecast',
  'Fit ordinary least squares with an intercept. Predict Sales from Ads, People and Discount, in that order. Skip rows with blank or nonnumeric values. Require at least five complete rows, otherwise show an error. Show one row with the coefficients, R2 on the training data and a prediction. Add three number inputs with IDs ads, people and discount starting at 5, 3 and 1. Changing an input updates the prediction. Give at least three decimal places of accuracy. You can use new D.Regression(X, Y, {statistics:false}) with Y as a column of one-element arrays. The last weight is the intercept.',
  ['Intercept','Ads','People','Discount','R2','Prediction'],'ads','9',[
    sampleFit([100,2,15,-3]),sampleFit([36,4,8,-6]),sampleFit([8,0.5,2,-1],true),
    {input:[sales,[1,2,3,4],[4,5,6,7]]}
  ]);
const orders=['Month','Region','Product','Sales'];
add('sales-dashboard','Regional sales dashboard',
  'Show monthly sales in chronological order. Month is YYYY-MM. Ignore rows with invalid or blank sales. Add a region dropdown with ID region. Start with All and list each region by name. Draw three Chart.js charts inside #charts. Use a line chart on canvas #trend for monthly totals, a bar chart on #regions for regional totals and a bar chart on #products for product totals. Sort region and product names alphabetically. Use one dataset per chart. Filter all charts and the monthly table together. Add a button #png to download the trend chart as a PNG. D.Chart is Chart.js.',
  ['Month','Sales'],'region','West',[
    {input:[orders,['2025-02','East','Pen',7],['2025-01','West','Pad',9],['2025-01','East','Pen',3],['2025-02','West','Pad',2]],
      expected:[['2025-01',12],['2025-02',9]],changed:[['2025-01',9],['2025-02',2]]},
    {input:[orders,['2024-07','North','Ink',4],['2024-05','South','Box',7],['2024-07','South','Ink',3]],
      expected:[['2024-05',7],['2024-07',7]]},
    {input:[orders,['2025-10','East','Z',0],['2025-02','West','A',10],['2025-02','West','A',-1],['2025-10','East','Z','bad']],
      expected:[['2025-02',9],['2025-10',0]]},
    {input:[['Month','Product'],['2025-01','Tape']]}
  ]);
module.exports=tasks;
