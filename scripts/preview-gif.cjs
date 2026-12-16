'use strict';
const result=require('node:child_process').spawnSync(process.env.FFMPEG||'ffmpeg',[
  '-loglevel','error','-y','-i','docs/public/media/tour.webm',
  '-filter_complex','fps=5,scale=896:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer',
  '-loop','0','docs/public/media/tour.gif'
],{stdio:'inherit'});
if(result.error)throw result.error;
process.exitCode=result.status;
