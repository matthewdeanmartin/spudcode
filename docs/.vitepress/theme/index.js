import Theme from 'vitepress/theme-without-fonts'
import Cast from './Cast.vue'
import TourList from './TourList.vue'
import './handbook.css'
export default {...Theme,enhanceApp(ctx){
  Theme.enhanceApp?.(ctx)
  ctx.app.component('CliCast',Cast)
  ctx.app.component('TourList',TourList)
}}
