<script setup>
import {ref,onUnmounted} from 'vue'
import {withBase} from 'vitepress'
const output=ref(''), playing=ref(false)
let timers=[],request
function stop(){
  request?.abort()
  timers.forEach(clearTimeout)
  timers=[]
  playing.value=false
}
async function play(){
  stop()
  output.value=''
  playing.value=true
  request=new AbortController()
  try{
    const res=await fetch(withBase('/media/cli.cast'),{signal:request.signal})
    const events=(await res.text()).trim().split('\n').slice(1).map(row=>JSON.parse(row))
    events.forEach(([seconds,type,text],i)=>{
      timers.push(setTimeout(()=>{
        if(type==='o')output.value+=text
        if(i===events.length-1)playing.value=false
      },seconds*1000))
    })
  }catch(error){
    if(error.name!=='AbortError'){output.value='Recording unavailable.';stop()}
  }
}
onUnmounted(stop)
</script>
<template>
  <button @click="playing?stop():play()">{{playing?'Stop playback':'▶ Play CLI session'}}</button>
  <pre v-if="output">{{output}}</pre>
</template>
<style scoped>
button{background:#005ea2;color:white;padding:.55rem 1rem;border-radius:.2rem;font-weight:bold}
pre{overflow:auto;background:#162e51;color:white;padding:1rem;font-size:.86rem;line-height:1.45}
</style>
