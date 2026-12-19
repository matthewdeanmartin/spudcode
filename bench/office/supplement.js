'use strict';
// Supplemental replay fixtures. Never included in model requests.
module.exports={
  raise:[[{payCents:15,raisePercent:10},17],[{payCents:99,raisePercent:100},198],[{payCents:125,raisePercent:2},128]],
  'pto-left':[[{availableHours:0,requestedDays:0.5},-4],[{availableHours:19,requestedDays:2},3],[{availableHours:7.5,requestedDays:0.5},3.5]],
  timecard:[[{start:60,end:120,breakMinutes:60},0],[{start:75,end:180,breakMinutes:15},90],[{start:1000,end:1350,breakMinutes:50},300]],
  paper:[[{copies:1,pages:501,sheetsPerPack:500},2],[{copies:17,pages:2,sheetsPerPack:3},12],[{copies:5,pages:1,sheetsPerPack:1},5]],
  mileage:[[{roundTripMiles:0,commuteMiles:0,centsPerMile:42},0],[{roundTripMiles:3,commuteMiles:1,centsPerMile:3},6],[{roundTripMiles:81,commuteMiles:6,centsPerMile:60},4500]],
  receipts:[[[0],0],[[800,-900,25],-75],[[1,2,3,4,5,6],21]],
  quota:[[{daily:[null,0,null],target:0},1],[{daily:[2,3,1],target:4},0],[{daily:[9,8,7,8],target:8},3]],
  'pto-accrual':[[{balance:1,perPeriod:0.5,periods:8,cap:4},4],[{balance:10,perPeriod:3,periods:2,cap:25},16],[{balance:0,perPeriod:2,periods:1,cap:0},0]],
  overtime:[[{hours:39,hourlyCents:100},3900],[{hours:60,hourlyCents:3000},210000],[{hours:43,hourlyCents:2},89]],
  'late-invoices':[[{today:1,invoices:[['A',1,false]]},[]],[{today:30,invoices:[['A',12,false],['B',25,true],['C',29,false]]},['A','C']],[{today:2,invoices:[['Z',1,false]]},['Z']]],
  'mailing-list':[[['A@B','B@A','a@b','C@X'],['a@b','b@a','c@x']],[[' bob@X ','','  BOB@X '],['bob@x']],[['x@y'],['x@y']]],
  badges:[[['Park,Jaime'],['Jaime Park']],[[' A , B ','C, D'],['B A','D C']],[['Jones-Smith, Bo'],['Bo Jones-Smith']]],
  survey:[[[0,null,0],0],[[3,4,4],3.7],[[null,1],1]],
  'paste-column':[['$9,999\n-$9,999',0],['  \n \r\n',0],['$123\n456\n-100',479]],
  inventory:[[[['A',1,1]],[]],[[['A',2,3],['B',8,5],['C',0,2]],[['A',1],['C',2]]],[[['tea',0,12]],[['tea',12]]]],
  'department-spend':[[[['A',-4],['A',3]],{A:-1}],[[['HR',0]],{HR:0}],[[['IT',15],['HR',25],['IT',5]],{IT:20,HR:25}]],
  'missing-timesheets':[[{roster:[],submitted:[]},[]],[{roster:['A','B'],submitted:['a','b']},['A','B']],[{roster:['Z','C','A'],submitted:['C','C']},['Z','A']]],
  'priority-inbox':[[[['X',1,5],['Y',1,15]],['Y','X']],[[['A',2,0],['B',1,1],['C',1,1]],['B','C','A']],[[['Y',2,9],['X',1,0],['B',2,9]],['X','Y','B']]],
  'pto-calendar':[[{startDay:6,days:2,holidays:[]},1],[{startDay:0,days:1,holidays:[0]},0],[{startDay:2,days:15,holidays:[1,3,13]},9]],
  'room-conflicts':[[{start:1,end:2,bookings:[['A',1,2]]},['A']],[{start:2,end:6,bookings:[['B',0,2],['A',5,6]]},['A']],[{start:8,end:10,bookings:[['X',1,7],['Y',11,12]]},[]]],
  'pto-ledger':[[{balance:8,cap:10,periods:[[2,2],[5,1]]},[8,9]],[{balance:0,cap:10,periods:[[0,3],[0,2]]},[-3,-5]],[{balance:5,cap:5,periods:[[0,0],[0,5]]},[5,0]]],
  'meal-cap':[[{dailyCap:25,receipts:[[3,10],[4,10],[3,30]]},35],[{dailyCap:10,receipts:[[4,10],[3,10]]},20],[{dailyCap:30,receipts:[[8,0],[8,5]]},5]],
  'invoice-match':[[{invoices:[['A',0]],payments:[]},[]],[{invoices:[['B',30],['C',50]],payments:[['B',40],['C',5]]},[['C',45]]],[{invoices:[['A',10]],payments:[['A',2],['A',2]]},[['A',6]]]],
  coverage:[[{open:7,close:8,minimum:1,shifts:[[6,7]]},[7]],[{open:8,close:12,minimum:2,shifts:[[8,12],[8,10],[10,12]]},[]],[{open:8,close:12,minimum:1,shifts:[[9,11]]},[8,11]]],
  'budget-review':[[{budgets:[['HR',0]],expenses:[['HR',1]]},[['HR',1]]],[{budgets:[['B',1],['C',2],['A',3]],expenses:[['C',6],['A',7],['B',11]]},[['B',10],['A',4],['C',4]]],[{budgets:[['IT',12]],expenses:[['IT',20],['IT',-10]]},[]]]
};
