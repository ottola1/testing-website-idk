const sky=document.querySelector('#sky'),c=sky.getContext('2d'),toggle=document.querySelector('#motion')
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,stars=[],base,frame
function paint(){
 const W=sky.width=Math.ceil(innerWidth/2.5), H=sky.height=150, mx=Math.round(W*.764),my=W<300?40:48,r=W<300?14:20
 let seed=812
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),w,h)}
 const g=c.createLinearGradient(0,0,0,128)
 ;['#100c20','#291947','#5f3b86','#d397d5','#4a3675'].forEach((v,i)=>g.addColorStop(i/4,v))
 box(0,0,W,H,g)
 let glow=c.createRadialGradient(mx,my,5,mx,my,84)
 glow.addColorStop(0,'#ffecff80');glow.addColorStop(1,'#edc0ff00');box(0,0,W,H,glow)
 stars=[]
 for(let i=0;i<W*.6;i++){
  const x=rand()*W,y=rand()*82
  if(i%11===0)stars.push([x,y,rand()*6]);else box(x,y,1,1,'#fff6ff65')
 }
 for(let y=-r;y<=r;y++){
  const dx=Math.round(Math.sqrt(r*r-y*y))
  box(mx-dx,my+y,2*dx+1,1,'#fff0ff')
  if(y%5===1)box(mx-dx+2,my+y,Math.floor(dx*rand()),1,'#f8e6ff')
 }
 for(let i=0;i<32;i++){
  const x=rand()*W,y=55+rand()*36
  for(let n=0;n<6;n++)box(x+rand()*30,y+rand()*4,Math.floor(4+rand()*25),1,'#f5cfff28')
 }
 function pine(x,y,h,color){
  box(x,y-h,1,h,color)
  for(let j=2;j<h*.85;j++){
   const dx=Math.floor(j*.18+(j%5)*.49)
   box(x-dx,y-h+j,dx*2+1,1,color)
  }
 }
 ;['#63457f','#402d60','#241b41','#151027'].forEach((color,i)=>{
  let jitter=0
  for(let x=0;x<W;x+=2){
   jitter=jitter*.82+(rand()-.5)*3
   const gap=Math.min(1,Math.abs(x-mx)/(W*.2))
   let y=96+i*10-gap*(16+14*Math.sin(x*.038+i*3)+8*Math.sin(x*.097+i))+jitter
   if(i>=2)y=100+i*9-gap*22+5*Math.sin(x*.05+i*3)+jitter
   box(x,y,2,150,color)
   if(i>=2&&rand()<.4)pine(x,y+3,Math.floor(4+rand()*12),color)
  }
 })
 for(let y=116;y<H;y++){
  let w=Math.floor((y-111)*2.1+15+rand()*9)
  box(mx-w,y,w*2,1,'#352954')
  for(let j=0;j<6;j++)box(mx+(rand()-.5)*w*1.6,y,Math.ceil(rand()*12),1,'#795a9844')
  box(mx+(rand()-.55)*26,y,Math.ceil(rand()*20),1,'#e2aef789')
 }
 for(let x=0;x<W;x+=2){
  let d=Math.abs(mx-x)/W
  if(d<.096)continue
  let y=147-Math.min(1,d*3)*31+Math.sin(x*.048)*5
  box(x,y,2,80,'#0e0a1a')
  if(rand()<.18)pine(x,y+3,Math.floor(9+rand()*Math.min(1,(d-.09)*8)*46),'#0e0a1a')
 }
 base=c.getImageData(0,0,W,H);draw(0)
}
function draw(t){
 cancelAnimationFrame(frame);c.putImageData(base,0,0)
 stars.forEach(([x,y,a])=>{
  c.globalAlpha=.6+.35*Math.sin(a+t*.0015)
  c.fillStyle='#ffefff';x=Math.floor(x);y=Math.floor(y)
  c.fillRect(x-1,y,3,1);c.fillRect(x,y-1,1,3)
 })
 c.globalAlpha=1
 if(!paused)frame=requestAnimationFrame(draw)
}
function label(){toggle.textContent=paused?'▷':'Ⅱ';toggle.title=paused?'Resume motion':'Pause motion';toggle.setAttribute('aria-label',toggle.title)}
toggle.onclick=()=>{paused=!paused;label();draw(0)}
addEventListener('resize',paint);label();paint()
