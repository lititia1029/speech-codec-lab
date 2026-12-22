(()=>{
const el=id=>document.getElementById(id),a=el('previewSound'),lab=el('player'),pick=el('take'),seek=el('scrub'),buttons=[el('orig'),el('coded')],plots=[...document.querySelectorAll('.lane canvas')]
let sources,total,active=0,frame
function reset(){
 a.pause()
 sources=['Original','CELP'].map(k=>excerpts[pick.value+'-'+k])
 const pcm=sources.map(v=>new Int16Array(Uint8Array.from(atob(v),c=>c.charCodeAt(0)).buffer,44))
 total=pcm[0].length/8000
 const peak=Math.max(...pcm.map(d=>d.reduce((m,v)=>Math.max(m,Math.abs(v)),1)))
 plots.forEach((c,i)=>{
  const g=c.getContext('2d'),h=c.height/2,d=pcm[i],step=d.length/c.width
  g.clearRect(0,0,c.width,c.height)
  g.fillStyle=getComputedStyle(c.parentNode).getPropertyValue('--ink').trim()
  for(let x=0;x<c.width;x++){
   let lo=0,hi=0
   for(let j=Math.floor(x*step);j<Math.floor((x+1)*step);j++){lo=Math.min(lo,d[j]);hi=Math.max(hi,d[j])}
   g.fillRect(x,h-hi*h*.93/peak,1,1+(hi-lo)*h*.93/peak)
  }
 })
 active=0;a.src='data:audio/wav;base64,'+sources[0];a.currentTime=0;render()
}
function render(){
 cancelAnimationFrame(frame)
 const t=a.currentTime||0
 seek.value=t/total
 el('clock').textContent=t.toFixed(2)+' / '+total.toFixed(2)+' s'
 buttons.forEach((b,i)=>{
  const on=active===i&&!a.paused
  b.classList.toggle('playing',on)
  b.setAttribute('aria-label',(on?'Pause ':'Play ')+b.textContent)
  plots[i].style.background='linear-gradient(to right,#097c7110 '+seek.value*100+'%,#be591f '+seek.value*100+'%,#be591f calc('+seek.value*100+'% + 2px),transparent 0)'
 })
 if(!a.paused)frame=requestAnimationFrame(render)
}
function play(i,t){
 lab.pause()
 if(active!==i){a.src='data:audio/wav;base64,'+sources[i];active=i}
 a.currentTime=t
 a.play().catch(e=>{if(e.name!=='AbortError')el('hint').textContent='Playback unavailable. Try reloading this page.'})
}
buttons.forEach((b,i)=>{
 b.onclick=()=>active===i&&!a.paused?a.pause():play(i,a.ended?0:a.currentTime)
 plots[i].onclick=e=>play(i,e.offsetX/plots[i].clientWidth*total)
})
lab.addEventListener('play',()=>a.pause())
a.onplay=a.onpause=a.onseeked=a.onended=render
seek.oninput=()=>{a.currentTime=seek.value*total;render()}
el('again').onclick=()=>play(active,0)
pick.onchange=reset
reset()
})()
