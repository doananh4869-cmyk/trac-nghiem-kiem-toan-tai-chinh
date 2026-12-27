(function(){
  const c=document.getElementById("starfield");
  if(!c)return;
  const ctx=c.getContext("2d");
  let stars=[],rafId=null;
  function resize(){
    const dpr=Math.min(window.devicePixelRatio||1,2),w=window.innerWidth,h=window.innerHeight;
    c.width=Math.floor(w*dpr);c.height=Math.floor(h*dpr);
    c.style.width=w+"px";c.style.height=h+"px";
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const n=Math.min(90,Math.max(36,Math.floor((w*h)/18000)));
    stars=Array.from({length:n},()=>({x:Math.random()*w,y:Math.random()*h,r:0.9+Math.random()*1.9,vx:(Math.random()-0.5)*0.14,vy:(Math.random()-0.5)*0.14,p:Math.random()*Math.PI*2,s:0.012+Math.random()*0.02}));
  }
  function draw(){
    const w=window.innerWidth,h=window.innerHeight;
    ctx.clearRect(0,0,w,h);
    const st=window.KTTC&&window.KTTC.state;
    if(st&&st.starsOn&&st.theme==="dark"){
      for(let i=0;i<stars.length;i++){
        const s=stars[i];s.x+=s.vx;s.y+=s.vy;s.p+=s.s;
        if(s.x<-10)s.x=w+10;if(s.x>w+10)s.x=-10;
        if(s.y<-10)s.y=h+10;if(s.y>h+10)s.y=-10;
        const a=0.25+0.55*(0.5+0.5*Math.sin(s.p));
        ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);
        ctx.fillStyle="rgba(170,220,255,"+a.toFixed(3)+")";ctx.fill();
      }
      ctx.lineWidth=0.7;
      for(let i=0;i<stars.length;i++){
        for(let j=i+1;j<stars.length;j++){
          const d=Math.hypot(stars[i].x-stars[j].x,stars[i].y-stars[j].y);
          if(d<115){
            const a=(1-d/115)*0.14;
            ctx.beginPath();ctx.moveTo(stars[i].x,stars[i].y);ctx.lineTo(stars[j].x,stars[j].y);
            ctx.strokeStyle="rgba(110,190,255,"+a.toFixed(3)+")";ctx.stroke();
          }
        }
      }
    }
    rafId=requestAnimationFrame(draw);
  }
  window.addEventListener("resize",resize);
  resize();
  if(!rafId)draw();
})();
