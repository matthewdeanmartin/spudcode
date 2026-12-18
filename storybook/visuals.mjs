import fs from 'node:fs';
import pixelmatch from 'pixelmatch';
import {PNG} from 'pngjs';

export const samples=new Set(['toolbar','warning','starter-source','task-and-examples','table','files','provider']);
export async function compare(story,target){
  // Capture just the production example. Storybook's UI changes independently.
  const path='baselines/'+story+'.png';
  const image=await target.screenshot({animations:'disabled',caret:'hide'});
  if(process.argv.includes('--update-visuals')){
    fs.mkdirSync('baselines',{recursive:true});
    fs.writeFileSync(path,image);
    return;
  }
  const expected=PNG.sync.read(fs.readFileSync(path));
  const actual=PNG.sync.read(image);
  const {width,height}=expected;
  let reason='Dimensions changed';
  fs.mkdirSync('visual-diffs',{recursive:true});
  if(actual.width===width&&actual.height===height){
    const diff=new PNG({width,height});
    const pixels=pixelmatch(expected.data,actual.data,diff.data,width,height,{threshold:.2});
    // Allow minor text rasterization differences across Chrome hosts.
    if(pixels<=width*height*.01)return;
    reason=pixels+' pixels changed';
    fs.writeFileSync('visual-diffs/'+story+'.diff.png',PNG.sync.write(diff));
  }
  fs.writeFileSync('visual-diffs/'+story+'.actual.png',image);
  return [story,reason+' relative to '+path];
}
