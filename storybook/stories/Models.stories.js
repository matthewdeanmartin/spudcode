import {component} from './production.js';
export default {title:'Components/Models'};
export const Provider=component('ProviderPicker','Connect a model',"h(ProviderPicker, {state, mode:'settings'})");
export const Unavailable=component('ProviderPicker','Provider unavailable',"h(ProviderPicker, {state, mode:'settings'})",'&unavailable=1');
export const LocalDownload=component('ModelDownload','Download a local model',"h(ModelDownload)");
export const Profiles=component('ProfilePicker','Model tuning',"h(ProfilePicker, {scope:'sampling'})");
