const $=id=>document.getElementById(id)
const cash=v=>'$'+v.toLocaleString('en-US')
const site=new URL('/',location.origin).href
document.querySelector('.site').textContent=location.host
const initials=$('initials')
let current,request=0,saved=false

function renderBoard({top}){
  $('leaders').replaceChildren()
  let rank=0
  top.forEach(({initials,score},i)=>{
    if(!i||score!==top[i-1].score)rank=i+1
    const row=document.createElement('li')
    for(const text of ['#'+rank,initials,cash(score)]){
      const cell=document.createElement('span')
      cell.textContent=text
      row.append(cell)
    }
    $('leaders').append(row)
  })
  $('empty').textContent=top.length?'Top 10 runs · Ties share a rank':'No scores yet today'
}
function share(rank){
  const g=current
  const position=rank&&saved?' · #'+rank+' today':''
  const text='Cold Orbit · '+cash(g.cash)+' · '+g.peak.toFixed(1)+'°C peak'+position+' · '+Math.floor(g.t)+'s in orbit'
  $('share').href='https://twitter.com/intent/tweet?'+new URLSearchParams({text,url:site})
}
async function refresh(post=false){
  const requestId=++request,g=current
  const endpoint='/api/board?'+new URLSearchParams({day:g.day,score:g.cash})
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),10000)
  if(post){
    $('post').disabled=true
    initials.disabled=true
    $('message').textContent='Verifying run…'
  }
  try{
    const response=await fetch(endpoint,{signal:abort.signal,...post?{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({day:g.day,score:g.cash,finish:g.finish,frames:g.frame,moves:g.moves,initials:initials.value})
    }:{}})
    const data=await response.json()
    if(requestId!==request)return
    if(!response.ok)throw Error(data.error||'Leaderboard unavailable')
    if(post&&!data.saved)throw Error('Score was not saved')
    saved=saved||data.saved
    renderBoard(data)
    $('place').textContent=data.rank?'#'+data.rank:'—'
    $('rank-label').textContent=saved?'Daily rank':'Would rank'
    if(saved){
      $('submit-score').hidden=true
      $('message').textContent=initials.value+' · Score posted'
      try{localStorage.setItem('orbit-initials',initials.value)}catch{}
    }
    share(data.rank)
  }catch(e){
    if(requestId!==request)return
    const error=['New UTC day · restart for today','Run failed verification'].includes(e.message)?e.message:'Leaderboard unavailable'
    $('empty').textContent=error
    $('message').textContent=error
    if(!saved)$('place').textContent='—'
  }finally{
    clearTimeout(timer)
    if(requestId===request){$('post').disabled=false;initials.disabled=false}
  }
}
initials.oninvalid=()=>initials.setCustomValidity('Enter 3 letters')
initials.oninput=()=>{
  initials.setCustomValidity('')
  initials.value=initials.value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,3)
}
$('submit-score').onsubmit=e=>{
  e.preventDefault()
  if(!saved&&/^[A-Z]{3}$/.test(initials.value)){initials.blur();refresh(true)}
}
$('board-button').onclick=()=>{
  $('card').hidden=true
  $('board').hidden=false
  $('back').focus()
  if(!$('post').disabled)refresh()
}
$('back').onclick=()=>{
  $('card').hidden=false
  $('board').hidden=true
  $('board-button').focus()
}
export function results(g){
  request++
  current=g
  saved=false
  const over=!!g.finish
  $('card').hidden=false
  $('board').hidden=true
  $('modal').classList.toggle('finished',over)
  $('empty').textContent='Loading scores…'
  $('leaders').replaceChildren()
  $('board-day').textContent=g.day+' UTC'
  $('result').hidden=!over
  $('summary').hidden=over
  $('share').hidden=!over
  $('post').disabled=false
  initials.disabled=false
  if(!over){$('date').textContent=g.day+' UTC';return}
  $('date').textContent=g.day+' UTC'
  $('survived').textContent=Math.floor(g.t)+' / 180 s'
  $('score').textContent=cash(g.cash)
  $('peak').textContent=g.peak.toFixed(1)+'°C'
  $('place').textContent=g.cash?'…':'—'
  $('rank-label').textContent=g.cash?'Would rank':'Daily rank'
  $('submit-score').hidden=!g.cash
  $('message').textContent=g.cash?'Enter 3 initials to post publicly':'Finish a job to qualify'
  initials.setCustomValidity('')
  initials.value=''
  try{initials.value=localStorage.getItem('orbit-initials')||''}catch{}
  share()
  if(g.cash)refresh()
}
