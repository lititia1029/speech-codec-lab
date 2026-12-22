const get=id=>document.getElementById(id)
const player=get('player'),chart=get('chart'),ctx=chart.getContext('2d')
const mode=()=>get('mode').selectedIndex
const lang=()=>get('language').value
const version=()=>get('version').value
const rate=()=>get('rate').value
let sample,tracks=[],labels=[],current=0,spectrum=false,revealed=false,script

function populate(){
    const list=get('clip')
    list.replaceChildren()
    names.forEach((name,index)=>{
        if((index<44)===(lang()==='EN')){
            const full=[3,23,25].includes(index)
            list.add(new Option((full?'★ ':'')+name,index+1))
        }
    })
    list.value=lang()==='EN'?'26':'45'
    loadClip()
}
function loadClip(){
    player.pause()
    player.removeAttribute('src')
    player.load()
    sample=null
    get('choices').replaceChildren()
    get('status').textContent='Loading recording…'
    ctx.clearRect(0,0,900,150)
    script?.remove()
    script=document.createElement('script')
    script.src='audio/'+get('clip').value+'.js'
    script.onerror=()=>get('status').textContent='Recording unavailable. Keep the audio directory next to index.html.'
    document.body.append(script)
}
function acceptClip(id,data){
    if(id!==Number(get('clip').value))return
    sample=data
    configure()
}
function configure(){
    if(!sample)return
    revealed=false
    const blind=mode()===2,loss=mode()===1
    get('reveal').hidden=get('shuffle').hidden=!blind
    get('reveal').disabled=false
    get('loss').hidden=!loss
    tracks=Object.keys(sample.tracks).filter(name=>!name.includes('-'))
    labels=tracks.map(name=>name==='Original'?'PCM16':['Baseline','Improved'].includes(name)?'MLow · '+name:name)
    if(loss){
        tracks=[version(),version()+'-'+rate()+'-0',version()+'-'+rate()+'-1']
        labels=['No loss','Silence','Fading replay']
    }
    if(blind){
        tracks.shift()
        for(let end=tracks.length-1;end>0;end--){
            const swap=Math.floor(Math.random()*(end+1))
            ;[tracks[end],tracks[swap]]=[tracks[swap],tracks[end]]
        }
        labels=tracks.map((name,index)=>'Sample '+String.fromCharCode(65+index))
    }
    get('choices').replaceChildren(...labels.map((label,index)=>{
        const button=document.createElement('button')
        button.textContent=label
        button.onclick=()=>switchTo(index,true)
        return button
    }))
    get('tip').textContent=blind?'Choose a favorite, then reveal the names.':loss?'Orange marks show the simulated losses.':'Switch tracks at the same position. ★ marks the three clips with CELP audio.'
    results()
    switchTo(0,false)
}
function switchTo(index,play){
    const offset=player.ended?0:player.currentTime
    current=index
    const encoded=sample.tracks[tracks[index]]
    player.src='data:audio/wav;base64,'+encoded
    player.currentTime=offset
    if(play)player.play().catch(()=>{})
    Array.from(get('choices').children).forEach((button,pos)=>button.setAttribute('aria-pressed',pos===index))
    draw()
}
function draw(){
    if(!sample)return
    const bytes=Uint8Array.from(atob(sample.tracks[tracks[current]]),letter=>letter.charCodeAt(0))
    const audio=new Int16Array(bytes.buffer,44)
    const stride=audio.length/900
    ctx.fillStyle='#f3f6f5'
    ctx.fillRect(0,0,900,150)
    if(spectrum){
        const real=new Float64Array(256),imag=new Float64Array(256)
        for(let col=0;col<900;col+=2){
            imag.fill(0)
            for(let pos=0;pos<256;pos++){
                let reversed=0
                for(let bit=0;bit<8;bit++)reversed=2*reversed+((pos>>bit)&1)
                real[reversed]=(audio[Math.floor(stride*col)+pos-128]||0)*(.5-.5*Math.cos(2*Math.PI*pos/255))
            }
            for(let span=2;span<=256;span*=2){
                for(let tap=0;tap<span/2;tap++){
                    const phase=-2*Math.PI*tap/span,cos=Math.cos(phase),sin=Math.sin(phase)
                    for(let left=tap;left<256;left+=span){
                        const right=left+span/2,first=cos*real[right]-sin*imag[right],second=sin*real[right]+cos*imag[right]
                        real[right]=real[left]-first;imag[right]=imag[left]-second
                        real[left]+=first;imag[left]+=second
                    }
                }
            }
            for(let bin=0;bin<128;bin++){
                const intensity=Math.max(0,Math.min(1,(Math.log10(1+Math.hypot(real[bin],imag[bin]))-2)/4))
                ctx.fillStyle='hsl(183 40% '+(97-84*intensity)+'%)'
                ctx.fillRect(col,137-bin,2,1)
            }
        }
    }else{
        ctx.fillStyle='#155959'
        for(let col=0;col<900;col++){
            let peak=0
            for(let pos=Math.floor(stride*col);pos<stride*(col+1);pos++)peak=Math.max(peak,Math.abs(audio[pos]))
            const height=Math.max(.5,peak/500)
            ctx.fillRect(col,75-height,1,2*height)
        }
    }
    let status=spectrum?'Spectrogram · 0 to 4 kHz, bottom to top':'Waveform · '+(audio.length/8000).toFixed(2)+' s'
    if(mode()===1&&current>0){
        const mask=sample.masks[rate()]
        mask.forEach((lost,index)=>{
            ctx.fillStyle=lost?'#c35821':'#d4dfdd'
            ctx.fillRect(900*index/mask.length,141,900/mask.length,9)
        })
        status+=' · '+mask.filter(Boolean).length+' / '+mask.length+' packets lost'
    }
    get('status').textContent=status
}
function metric(value, digits=2){
    return value!=null && value!=='' && Number.isFinite(Number(value)) ? Number(value).toFixed(digits) : '—'
}
function results(){
    const loss=mode()===1,english=lang()==='EN'
    const rows=scores.filter(row=>row.group===lang()&&(loss?row.codec===version().toLowerCase():row.target_pct==='0'))
    get('heading').textContent=(english?'English test':'Mandarin validation')+(loss?' · '+version():' · No loss')
    const line=(cells,tag='td')=>'<tr>'+cells.map(value=>'<'+tag+'>'+value+'</'+tag+'>').join('')+'</tr>'
    get('columns').innerHTML=line(loss?['Handling','Target','Actual','SNR (dB)','STOI']:['Codec','kb/s','SNR (dB)','STOI','PESQ-NB'],'th')
    get('body').innerHTML=rows.map(row=>line(loss?[row.target_pct==='0'?'No loss':row.plc==='1'?'Replay':'Silence',metric(row.target_pct,1)+'%',metric(row.actual_pct,1)+'%',metric(row.snr),metric(row.stoi)]:[{'CELP-high':'CELP high','Opus-local':'Opus (local)','Opus-team':'Opus (team)',baseline:'MLow baseline',improved:'MLow improved'}[row.codec],metric(row.kbps,1),metric(row.snr),metric(row.stoi),metric(row.pesq_clean)])).join('')
    get('note').textContent=loss?'MLow-inspired only. A higher STOI can accompany a lower SNR.':english?'PESQ: 18 clips. CELP uses a higher bitrate. English Opus was rerun locally with libopus 1.6.1.':'PESQ: only 2 clips. CELP used a different Mandarin list and is excluded.'
}
get('reveal').onclick=()=>{
    revealed=true
    Array.from(get('choices').children).forEach((button,index)=>button.textContent=labels[index]+' · '+tracks[index])
    get('reveal').disabled=true
}
get('view').onclick=()=>{spectrum=!spectrum;get('view').textContent=spectrum?'Show waveform':'Show spectrogram';draw()}
get('language').onchange=populate
get('clip').onchange=loadClip
get('mode').onchange=get('version').onchange=get('rate').onchange=get('shuffle').onclick=configure
chart.onclick=event=>{if(player.duration)player.currentTime=event.offsetX/chart.clientWidth*player.duration}
player.ontimeupdate=()=>get('marker').style.left=((player.currentTime/player.duration||0)*100)+'%'
populate()
