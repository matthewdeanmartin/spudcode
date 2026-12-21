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
    titleTemplate:':title | SpudCode '+require('../../package.json').version,
    description:'Install, use and extend SpudCode.',
    base,appearance:false,
    markdown:{theme:'github-light-high-contrast',config(md){
      // The local search index reads Markdown directly, before Vite transforms.
      md.core.ruler.before('normalize','quick-help',state=>{
        const page=state.env.relativePath?.replace(/\.md$/,'')
        if(Object.hasOwn(articles,page))state.src=state.src.replace('<!-- quick-help -->',articles[page])
      })
    }},
    srcExclude:['next/**','node_modules/**'],
    vite:{plugins:[{
      name:'spud-handbook',enforce:'pre',
      transform(source,id){
        if(id.endsWith('/tour.md'))return source.replaceAll('href="./public/media/', 'href="'+base+'media/').replaceAll('./public/media/','/media/')
      }
    }]},
    themeConfig:{
      nav:installed?[{text:'Back to SpudCode',link:'/../#/help',target:'_self'}]:[
        {text:'SpudCode',link:'/../',target:'_self'},
        {text:'Interactive demo',link:'/../demo.html',target:'_self'}
      ],
      sidebar,search:{provider:'local',options:{translations:{button:{buttonText:'Search handbook',buttonAriaLabel:'Search handbook'}}}}
    }
  }
})
