import Theme from 'vitepress/theme-without-fonts'
import Cast from './Cast.vue'
export default {...Theme,enhanceApp(ctx){
  Theme.enhanceApp?.(ctx)
  ctx.app.component('CliCast',Cast)
}}
