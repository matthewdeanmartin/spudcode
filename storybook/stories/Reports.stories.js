import {component} from './production.js';
export default {title:'Components/Reports'};
export const Table=component('ReportTable','Sortable results',"reportTable(caption, headers, rows)");
export const Playback=component('replay','Benchmark playback',"h(window.replay, {run})");
export const Tools=component('ToolReport','Tool outcomes',"h(ToolReport, {attempts})");
export const Waterfall=component('CapabilityCharts','Capability waterfall',"h(CapabilityCharts, {attempts}, slots)");
export const Finish=component('CapabilityCharts','Solution timing',"h(CapabilityCharts, {attempts, timing:true}, slots)",'&timing=1');
export const Milestones=component('MilestoneReport','Coding milestones',"h(MilestoneReport, {attempts})");
export const ToolMenus=component('ToolMenus','Browser benchmarks','appletResults(rows,app)');
