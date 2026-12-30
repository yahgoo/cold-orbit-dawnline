import {board} from './board.js'
import assets from 'orbit:assets'
const types={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',svg:'image/svg+xml',webp:'image/webp',woff2:'font/woff2',txt:'text/plain'}
export default {
  async fetch(req,env){
    const url=new URL(req.url)
    if(url.pathname==='/api/board'){
      try{return await board(req,env.DB)}
      catch{return Response.json({error:'Leaderboard unavailable'},{status:503,headers:{'Cache-Control':'no-store'}})}
    }
    if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405})
    const path=url.pathname==='/'?'index.html':url.pathname.slice(1)
    if(!Object.hasOwn(assets,path))return new Response('Not found',{status:404})
    const ext=path.split('.').pop()
    const headers={'Content-Type':types[ext],'Cache-Control':['webp','woff2'].includes(ext)?'public, max-age=86400':'no-cache'}
    const raw=assets[path]
    let body
    if(ext==='html'){
      body=raw.replace('SERVER_TIME',String(Date.now()))
      headers['Cache-Control']='no-store'
    }else if(ext==='webp'||ext==='woff2'){
      const str=atob(raw)
      body=new Uint8Array(str.length)
      for(let i=0;i<str.length;i++)body[i]=str.charCodeAt(i)
    }else body=raw
    return new Response(req.method==='HEAD'?null:body,{headers})
  }
}
