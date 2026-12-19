import {defineConfig} from 'vitepress'
import {createRequire} from 'node:module'
import {h} from 'vue'
import {renderToString} from 'vue/server-renderer'
const require=createRequire(import.meta.url)
const {handbook,help}=require('../../ui/routes')
const {chapters,glossary,definitions}=require('../../ui/help')(h,(_,label)=>h('strong',label),false)
const installed=process.env.SPUD_HANDBOOK==='installed'
const base=installed?'/docs/':'/spudcode/docs/'
const sidebar=Object.entries(handbook).map(([text,pages])=>({
  text,items:Object.entries(pages).map(([id,text])=>({text,link:'/'+id}))
}))

// Render the production quick help at build time so local search sees the text.
export default defineConfig(async()=>{
  const articles={}
  for(const id of Object.keys(help)){
    const body=id==='glossary'?definitions(glossary):chapters[id]()
    articles['help-'+id]=await renderToString(h('div',{class:'quick-help'},body))
  }
  return {
    title:'SpudCode handbook',
    description:'Install, use and extend SpudCode.',
    base,appearance:false,
    srcExclude:['next/**','node_modules/**'],
    vite:{plugins:[{
      name:'spud-handbook',enforce:'pre',
      transform(source,id){
        if(id.endsWith('/tour.md'))return source.replaceAll('href="./public/media/', 'href="'+base+'media/').replaceAll('./public/media/','/media/')
        const page=id.split('/').pop().replace(/\.md$/,'')
        if(Object.hasOwn(articles,page))return source.replace('<!-- quick-help -->',articles[page])
      }
    }]},
    themeConfig:{
      nav:[{text:installed?'Back to SpudCode':'Interactive demo',link:installed?'/../#/help':'/../',target:'_self'}],
      sidebar,search:{provider:'local'}
    }
  }
})
