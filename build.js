import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
const assets={}
function add(file,path){
  assets[file]=readFileSync(path,/\.(woff2|webp)$/.test(file)?'base64':'utf8')
}
const client=await build({entryPoints:['src/game.js'],bundle:true,minify:true,format:'esm',target:'es2020',write:false})
assets['game.js']=client.outputFiles[0].text
for(const f of ['index.html','style.css','orbit.svg','maps/credits.txt','maps/earth.webp','maps/clouds.webp','maps/lights.webp'])add(f,'src/'+f)
const grotesk='@fontsource-variable/space-grotesk',mono='@fontsource/ibm-plex-mono'
add('grotesk.woff2','node_modules/'+grotesk+'/files/space-grotesk-latin-wght-normal.woff2')
add('mono.woff2','node_modules/'+mono+'/files/ibm-plex-mono-latin-500-normal.woff2')
for(const pkg of ['three',grotesk,mono])add(pkg.split('/').pop()+'-license.txt','node_modules/'+pkg+'/LICENSE')
await build({entryPoints:['worker/index.js'],outfile:'dist/server/index.js',format:'esm',target:'es2022',bundle:true,plugins:[{
  name:'assets',setup(api){
    api.onResolve({filter:/^orbit:assets$/},()=>({path:'assets',namespace:'files'}))
    api.onLoad({filter:/.*/,namespace:'files'},()=>({contents:JSON.stringify(assets),loader:'json'}))
  }
}]})

const worker=await import('./dist/server/index.js')
if(typeof worker.default?.fetch!=='function')throw new Error('Expected a Worker fetch handler')
