'use strict';
async function main(){
  require('./web-deps.cjs').ensure();
  const launch=process.argv.includes('--no-browser')||process.env.CI?undefined:require('../src/spud/browser').openBrowser;
  const app=await require('../src/spud/start').start({launch});
  console.log('Open '+app.url+'\nKeep this terminal open. Press Ctrl+C to stop SpudCode and any model server it started.');
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.close());
  if(launch)await launch(app.url).catch(()=>console.warn('Automatic launch failed. Use the private link above within two minutes.'));
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
