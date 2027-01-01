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
  $('empty').textContent=top.length?'Top 10 runs · Ties share a rank':'No scores yet'
}
export function openingBoard(start){
  const modal=$('modal'),controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),8000)
  $('card').hidden=$('back').hidden=true
  $('board').hidden=$('play').hidden=$('intro-brand').hidden=$('target').hidden=false
  $('target').textContent='Loading scores…'
  modal.classList.add('opening')
  modal.setAttribute('aria-labelledby','board-title')
  $('play').onclick=()=>{
    clearTimeout(timer)
    controller.abort()
    modal.close()
    modal.classList.remove('opening')
    modal.setAttribute('aria-labelledby','title')
    $('board').hidden=$('play').hidden=$('intro-brand').hidden=$('target').hidden=true
    $('card').hidden=$('back').hidden=false
    start()
  }
  modal.showModal()
  fetch('/api/board',{signal:controller.signal,cache:'no-store'})
    .then(response=>{
      if(!response.ok)throw Error('Leaderboard unavailable')
      return response.json()
    }).then(data=>{
      if(controller.signal.aborted)return
      renderBoard(data)
      $('target').textContent=data.top.length?'Score to beat: '+cash(data.top[0].score):'No scores yet'
      if(!data.top.length)$('empty').textContent=''
    }).catch(()=>{
      if(modal.classList.contains('opening'))$('target').textContent='Leaderboard unavailable'
    }).finally(()=>clearTimeout(timer))
}
function share(rank){
  const g=current
  const position=rank&&saved?' · #'+rank+' all-time':''
  const text='Cold Orbit · '+cash(g.cash)+' · '+g.peak.toFixed(1)+'°C peak'+position+' · '+Math.floor(g.t)+'s in orbit'
  $('share').href='https://twitter.com/intent/tweet?'+new URLSearchParams({text,url:site})
}
async function refresh(post=false){
  const token=++request,g=current
  const endpoint='/api/board?'+new URLSearchParams({score:g.cash})
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),10000)
  if(post){
    $('post').disabled=true
    initials.disabled=true
    $('message').textContent='Verifying run…'
  }
  try{
    const response=await fetch(endpoint,{signal:abort.signal,...post?{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({score:g.cash,finish:g.finish,frames:g.frame,moves:g.moves,initials:initials.value})
    }:{}})
    const data=await response.json()
    if(token!==request)return
    if(!response.ok)throw Error(data.error||'Leaderboard unavailable')
    if(post&&!data.saved)throw Error('Score was not saved')
    saved=saved||data.saved
    renderBoard(data)
    $('place').textContent=data.rank?'#'+data.rank:'—'
    $('rank-label').textContent=saved?'All-time rank':'Would rank'
    if(saved){
      $('submit-score').hidden=true
      $('message').textContent=initials.value+' · Score posted'
      try{localStorage.setItem('orbit-initials',initials.value)}catch{}
    }
    share(data.rank)
  }catch(e){
    if(token!==request)return
    const error=e.message==='Run failed verification'?e.message:'Leaderboard unavailable'
    $('empty').textContent=error
    $('message').textContent=error
    if(!saved)$('place').textContent='—'
  }finally{
    clearTimeout(timer)
    if(token===request){$('post').disabled=false;initials.disabled=false}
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
  $('result').hidden=!over
  $('summary').hidden=over
  $('share').hidden=!over
  $('post').disabled=false
  initials.disabled=false
  if(!over)return
  $('survived').textContent=Math.floor(g.t)+' / 180 s'
  $('score').textContent=cash(g.cash)
  $('peak').textContent=g.peak.toFixed(1)+'°C'
  $('place').textContent=g.cash?'…':'—'
  $('rank-label').textContent=g.cash?'Would rank':'All-time rank'
  $('submit-score').hidden=!g.cash
  $('message').textContent=g.cash?'Enter 3 initials to post publicly':'Finish a job to qualify'
  initials.setCustomValidity('')
  initials.value=''
  try{initials.value=localStorage.getItem('orbit-initials')||''}catch{}
  share()
  if(g.cash)refresh()
}
