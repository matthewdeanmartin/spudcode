'use strict';
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const {preview}=require('./pages.cjs');
fs.mkdirSync('docs/public/media',{recursive:true});
const server=preview(4193);
server.once('listening',()=>{
  const capture=spawn('shot-scraper',['video','scripts/tour.yml','-o','docs/public/media/tour.webm'],{stdio:'inherit'});
  capture.on('error',e=>{console.error(e.message);process.exitCode=1});
  capture.on('close',code=>{server.close();process.exitCode=code||process.exitCode||0});
});
