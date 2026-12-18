// Classic scripts depend on the production document, location and Vue globals.
// Isolate them from Storybook and from each other in a fresh document per story.
function production(name,url,usage){
  return {parameters:{layout:'fullscreen'},render:()=>{
    const main=document.createElement('main');
    const caption=document.createElement('p');
    caption.style.cssText='margin:.5rem 1rem;font-size:1rem;overflow-wrap:anywhere';
    const code=document.createElement('code');
    code.textContent=usage;
    caption.append(code,' · Sample data only');
    const frame=document.createElement('iframe');
    frame.title=name;
    frame.src=url;
    frame.dataset.production=name;
    frame.style.cssText='display:block;border:none;width:100%;height:calc(100vh - 4rem);min-height:26rem';
    main.append(caption,frame);
    return main;
  }};
}
export const component=(name,title,usage,params='')=>production(title,'./component.html?component='+name+'&title='+encodeURIComponent(title)+params,usage);
export const page=(name,route,entry='index',query='')=>production(name,'./'+entry+'-fixture.html'+query+(route?'#/'+route:''),'ui/'+entry+'.html'+(route?'#/'+route:''));
