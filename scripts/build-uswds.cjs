// Developer-only refresh. Run from the repository root after npm ci --prefix storybook.
const fs=require('node:fs');
const path=require('node:path');
const packages='../uswds/packages';
const out='ui/vendor/uswds';
const fonts=['sourcesanspro-regular-webfont.woff2','sourcesanspro-bold-webfont.woff2','Latin-Merriweather-Bold.woff2'];
const material='storybook/node_modules/@material-design-icons/svg';
const result=require('../storybook/node_modules/sass').compile('ui/uswds.scss',{loadPaths:[packages],style:'compressed',quietDeps:true});
const css=result.css.replace(/@font-face[^}]+}/g,face=>{
  const file=fonts.find(name=>face.includes('/'+name+')'));
  if(!file)return '';
  const src=face.match(/url\(\/fonts\/([^)]+)\)/)[1];
  fs.copyFileSync(path.join(packages,'uswds-core/src/assets/fonts',src),path.join(out,file));
  return face.replace('/fonts/'+src,'/'+file);
}).replace(/url\([^)]*unfold_more.svg[^)]*\)/g,'none');
fs.copyFileSync(material+'/LICENSE',out+'/MATERIAL-LICENSE.txt');
fs.copyFileSync('../uswds/LICENSE.md',out+'/LICENSE.md');
fs.writeFileSync(out+'/components.css',css.replace(/url\("\.\.\/img\/(usa-icons(?:-bg)?)\/([\w-]+\.svg)"\)/g,(_,dir,file)=>{
  const from=dir==='usa-icons'?material+'/filled':packages+'/usa-icon/src/img/'+dir;
  fs.copyFileSync(path.join(from,file),path.join(out,file));
  return 'url(/'+file+')';
})+'\n');
