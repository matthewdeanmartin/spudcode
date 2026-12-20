'use strict';
const assert=require('node:assert/strict');
const {items,reference}=require('../bench/office/web/gallery');
const {find}=require('../bench/office/web/catalog');
async function check(){
  const browser=await require('../bench/applet-browser').open();
  try{
    for(const item of items){
      const grade=item.sample?require('../bench/office/web/data-grade').gradeData:require('../bench/office/web/dom').gradeSite;
      const checks=await grade(browser,find(item.id),reference(item.id).files);
      console.log(item.title,checks.filter(c=>c.passed).length,item.total);
      assert.equal(checks.length,item.total);
      assert.deepEqual(checks.filter(c=>!c.passed),[]);
    }
  }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
