'use strict';
// The installed app, Studio, Pages and Storybook serve the same offline assets.
const assets=new Map([
  ['/tokens.css',['tokens.css','text/css']],
  ['/components.js',['components.js','text/javascript']],
  ['/components.css',['vendor/uswds/components.css','text/css']]
]);
for(const name of ['sourcesanspro-regular-webfont','sourcesanspro-bold-webfont','Latin-Merriweather-Bold'])
  assets.set('/'+name+'.woff2',['vendor/uswds/'+name+'.woff2','font/woff2']);
for(const name of ['add','remove','error','warning','info','check_circle','error--white'])
  assets.set('/'+name+'.svg',['vendor/uswds/'+name+'.svg','image/svg+xml']);
module.exports=assets;
