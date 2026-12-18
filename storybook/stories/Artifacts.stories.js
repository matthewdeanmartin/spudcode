import {component} from './production.js';
export default {title:'Components/Artifacts'};
export const Files=component('Source','File browser',"fileTree(names, active, select) + sourceView(path, text, search)");
export const Website=component('ArtifactPanel','Artifact and export',"h(ArtifactPanel, {artifact})");
export const SessionViewer=component('Viewer','Recorded session',"renderViewer(root, record, sessionTrace)");
export const Portable=component('Offline','Offline replay',"sessionSite(record)");
