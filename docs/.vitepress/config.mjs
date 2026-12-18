import {defineConfig} from 'vitepress'
export default defineConfig({
  title:'SpudCode',
  description:'Build a small app with a small local coding model.',
  base:'/spudcode/docs/',
  srcExclude:['next/**','node_modules/**'],
  // Preserve repository-relative media links in the Markdown on GitHub.
  vite:{plugins:[{
    name:'spud-tour-paths',enforce:'pre',
    transform(source,id){
      if(id.endsWith('/tour.md'))return source.replaceAll('href="./public/media/', 'href="/spudcode/docs/media/').replaceAll('./public/media/','/media/')
    }
  }]},
  themeConfig:{
    nav:[{text:'Interactive demo',link:'https://matthewdeanmartin.github.io/spudcode/'},
      {text:'GitHub',link:'https://github.com/matthewdeanmartin/spudcode'}],
    sidebar:[{text:'Getting started',link:'/'},{text:'Installation',link:'/install'},{text:'Walkthroughs',link:'/tour'},
      {text:'Browser projects',link:'/browser-projects'},
      {text:'OpenRouter and jobs',link:'/fast-feedback'},{text:'Session viewer',link:'/sessions'},{text:'Projects and checks',link:'/projects'},{text:'Terminal commands',link:'/cli'},
      {text:'Benchmarks',link:'/benchmarks'},{text:'Kiosk investigation',link:'/kiosk-review'},{text:'Offline installation',link:'/offline'}],
    search:{provider:'local'}
  }
})
