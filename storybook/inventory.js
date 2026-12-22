// The identifier is a production source and a named function or Vue setup.
// Each entry names the story that must exercise it, plus the design foundation.
export const inventory=[];
function group(foundation,entries){
  for(const [story,components] of Object.entries(entries)){
    for(const component of components.split(' '))inventory.push({component,story,foundation});
  }
}
group('USWDS button, input and alert',{
  toolbar:'components.button components.toolPanel',
  'error-alert':'components.feedback',
  'task-and-examples':'components.formControl new-project.functionFields',
  analytics:'components.actionButton components.choice shell.panel',
  'benchmark-setup':'bench.dropdown'
});
group('USWDS modal with native dialog',{
  'session-title':'components.sessionTitle',
  'discard-draft':'components.decide',
  'export-options':'components.modal components.dialogFrame',
  'save-candidate':'app.SaveRecording',
  'event-inspector':'app.Inspector',
  'save-temporary':'projects.SaveWork'
});
group('USWDS accordion and SpudCode detail selector',{
  'starter-source':'components.Disclosure components.disclosure',
  transcript:'components.density viewer.detailSelector'
});
group('USWDS form controls and application toolbar',{
  provider:'providers.ProviderPicker',
  'open-router':'providers.accountForm',
  'local-download':'providers.ModelDownload',
  profiles:'projects.ProfilePicker projects.editor projects.numeric',
  'template-picker':'new-project.NewProject new-project.detail',
  summary:'projects.ProjectSummary',
  'session-tools':'app.SessionActions app.exportDialog',
  website:'artifacts.ArtifactPanel',
  files:'files.fileTree files.sourceView',
  'info-tip':'replay.infoTip shell.infoTip',
  timing:'app.timingStrip',
  progress:'app.progressStrip app.attemptStrip',
  'task-log':'app.transcriptRows app.taskSummary app.evidenceBlock',
  workspace:'app.conversations'
});
group('Portable session and table controls',{
  table:'shell.reportTable shell.ReportTable viewer.sortControl viewer.makeTableSort',
  'session-viewer':'viewer.renderViewer',
  portable:'viewer.sessionSite',
  playback:'replay.replay'
});
group('Data visualization and accessible report tables',{
  waterfall:'milestone-report.CapabilityCharts milestone-report.waterfall',
  finish:'milestone-report.timing',
  milestones:'milestone-report.MilestoneReport',
  tools:'tool-report.ToolReport',
  analytics:'analytics.pages.analytics analytics.catalogView',
  trends:'analytics.trends analytics.chart',
  frontier:'analytics.scatter',
  combined:'analytics.combinedFrontier',
  hardware:'analytics.hardware',
  reliability:'analytics.reliability',
  comparison:'analytics.comparison',
  gains:'analytics.gains',
  matrix:'analytics.matrix',
  scores:'analytics.challenges',
  recordings:'analytics.recordings'
});
group('Application navigation, layout and composition',{
  workspace:'shell.mount shell.mainNav shell.section shell.link app.pages.workspace new-project.WorkflowPicker',
  settings:'shell.pages.models providers.pages.models',
  projects:'projects.pages.projects',
  jobs:'app.pages.jobs',
  'project-files':'files.pages.files',
  recent:'app.pages.viewer app.recentList',
  saved:'app.pages.session',
  gallery:'gallery.pages.gallery gallery.galleryCard',
  'gallery-applet':'gallery.galleryResult',
  'bench-studio':'bench-studio.pages.benchStudio bench-studio.evaluationPanel bench-studio.starter',
  history:'bench.pages.bench bench.runLink',
  'benchmark-setup':'bench.setupPage bench.planFields',
  licenses:'shell.pages.licenses',
  help:'help.pages.help help.diagram',
  glossary:'help.terms help.definitions',
  home:'front.pages.home',
  'installed-home':'app.pages.home',
  practice:'eliza.demoModels',
  launch:'start.html',
  product:'product.html',
  studio:'studio.html',
  environment:'choose.html'
});
group('Application states and nested controls',{
  credits:'shell.pages.credits',
  missing:'shell.pages.missing',
  reconnect:'shell.reconnect',
  execution:'help.heading help.paragraph help.proposal',
  'task-settings':'projects.settings',
  harness:'projects.toggle projects.ModelSearch',
  'tool-menus':'bench.appletResults bench.cell',
  files:'files.item',
  'empty-workspace':'app.examples app.chooser',
  'no-pairs':'analytics.empty',
  gains:'analytics.gainCell',
  matrix:'analytics.matrixCell',
  website:'artifacts.field artifacts.pick',
  tools:'tool-report.note',
  capabilities:'analytics.evidenceCharts',
  shells:'analytics.commandReport analytics.commandCell',
  comparison:'analytics.summary analytics.delta',
  trends:'analytics.tools analytics.note',
  frontier:'analytics.frontier',
  combined:'analytics.toggle analytics.sortable',
  hardware:'analytics.scale analytics.metricCell analytics.modelCell',
  reliability:'analytics.box'
});
