'use strict';
// Measured Granite 4.1 3B Q3_K_S run. Effective request throughput includes
// prompt processing and transport, so never add those durations a second time.
const baseline=1892/373.320;
function rate(value=baseline){
  if(typeof value!=='number'||!Number.isFinite(value)||value<0.01||value>10000)throw Error('Enter a positive Granite rate between 0.01 and 10,000 tokens/s.');
  return value;
}
class Projection{
  constructor(tps,start=performance.now()){
    this.rate=rate(tps);
    this.start=start;
    this.tokens=0;
    this.modelMs=0;
    this.calls=0;
  }
  add(tokens,ms){
    if(!Number.isSafeInteger(tokens)||tokens<0)this.incomplete=true;
    else this.tokens+=tokens;
    this.modelMs+=ms;
    this.calls++;
  }
  snapshot(now=performance.now()){
    if(!this.calls||this.incomplete)return {rate:this.rate,missing:true};
    const elapsedMs=Math.round(now-this.start);
    const otherMs=Math.max(0,elapsedMs-this.modelMs);
    return {rate:this.rate,elapsedMs,otherMs,tokens:this.tokens,ms:otherMs+Math.round(1000*this.tokens/this.rate)};
  }
}
module.exports={Projection,baseline,rate};
