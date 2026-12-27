(function(){
  const STORAGE_KEY="kttc_quiz_state_v1";
  const LETTERS=["A","B","C","D"];
  const chapterCache={};
  let timerInterval=null;

  function loadState(){
    try{const r=localStorage.getItem(STORAGE_KEY);return r?JSON.parse(r):null;}catch(e){return null;}
  }
  const persisted=loadState();
  const state={
    theme:persisted&&persisted.theme==="light"?"light":"dark",
    starsOn:persisted&&typeof persisted.starsOn==="boolean"?persisted.starsOn:true,
    activeChapter:null,
    filter:"all",
    retryMode:false,
    retryNumbers:[],
    retryAnswers:{},
    retrySubmitted:false,
    chapters:{},
    manifest:null,
  };

  function saveState(){
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify({theme:state.theme,starsOn:state.starsOn,chapters:state.chapters}));}catch(e){}
  }
  function defaultDurationSec(n){return Math.round((n*40)/60)*60;}
  function createFreshChapterState(m){
    const len=m.count;
    return {answers:{},submitted:false,resultSummary:null,order:Array.from({length:len},(_,i)=>i+1),shuffled:false,remainingSec:defaultDurationSec(len),elapsedSec:0,timerPaused:false,timedOut:false};
  }
  function initChapterStates(md){
    state.manifest=md;
    for(const m of md.chapters){
      const sv=persisted&&persisted.chapters&&persisted.chapters[String(m.number)];
      const valid=new Set(Array.from({length:m.count},(_,i)=>i+1));
      if(sv&&Array.isArray(sv.order)&&sv.order.length===m.count&&sv.order.every(n=>valid.has(n))){
        const clean={};
        if(sv.answers&&typeof sv.answers==="object"){
          for(const [k,v] of Object.entries(sv.answers)){
            const qn=Number(k);
            if(valid.has(qn)&&[0,1,2,3].includes(v))clean[qn]=v;
          }
        }
        let summary=null;
        if(sv.submitted&&sv.resultSummary&&typeof sv.resultSummary==="object"){
          const rs=sv.resultSummary;
          if(typeof rs.correct==="number"&&typeof rs.wrong==="number"&&typeof rs.skipped==="number"){
            summary={correct:rs.correct,wrong:rs.wrong,skipped:rs.skipped,total:m.count};
          }
        }
        state.chapters[m.number]={
          answers:clean,submitted:Boolean(sv.submitted),resultSummary:summary,order:sv.order,shuffled:Boolean(sv.shuffled),
          remainingSec:typeof sv.remainingSec==="number"?Math.max(0,sv.remainingSec):defaultDurationSec(m.count),
          elapsedSec:typeof sv.elapsedSec==="number"?Math.max(0,sv.elapsedSec):0,
          timerPaused:Boolean(sv.timerPaused),timedOut:Boolean(sv.timedOut),
        };
      }else{
        state.chapters[m.number]=createFreshChapterState(m);
      }
    }
  }
  function escapeHtml(s){
    return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  }
  function formatTime(t){
    const s=Math.max(0,Math.floor(t));
    return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");
  }
  function formatScoreTen(c,t){
    if(!t)return "0";
    const v=(c/t)*10;
    return Number.isInteger(v)?String(v):v.toFixed(2).replace(/\.?0+$/,"");
  }
  function getChapterMeta(n){
    return state.manifest?(state.manifest.chapters.find(c=>c.number===n)||null):null;
  }
  function getQuestionByNum(ch,qn){return ch.questions.find(q=>q.number===qn);}
  function noteBadgeClass(t){return t==="Sửa đáp án"?"fix":t==="Tự giải"?"self":"warn";}
  function computeResultFromData(ch,ans){
    let answered=0,correct=0,wrong=0,skipped=0;
    for(const q of ch.questions){
      const p=ans[q.number];
      if(p===undefined)skipped++;
      else{answered++;if(p===q.answer)correct++;else wrong++;}
    }
    return {total:ch.questions.length,answered,correct,wrong,skipped};
  }
  function computeHubStats(m){
    const cs=state.chapters[m.number],answered=Object.keys(cs.answers).length;
    if(cs.submitted){
      if(chapterCache[m.number]){
        const st=computeResultFromData(chapterCache[m.number],cs.answers);
        cs.resultSummary={correct:st.correct,wrong:st.wrong,skipped:st.skipped,total:st.total};
        return {...st,submitted:true};
      }
      if(cs.resultSummary)return {total:m.count,answered,correct:cs.resultSummary.correct,wrong:cs.resultSummary.wrong,skipped:cs.resultSummary.skipped,submitted:true};
    }
    return {total:m.count,answered,correct:0,wrong:0,skipped:m.count-answered,submitted:cs.submitted};
  }
  function applyThemeAndStars(){
    const app=document.getElementById("app"),bt=document.getElementById("btn-theme"),bs=document.getElementById("btn-stars");
    app.setAttribute("data-theme",state.theme);
    app.setAttribute("data-stars",state.starsOn?"on":"off");
    bt.textContent=state.theme==="dark"?"Chế độ sáng":"Chế độ tối";
    bs.textContent=state.starsOn?"Hiệu ứng sao: Bật":"Hiệu ứng sao: Tắt";
    bs.setAttribute("aria-pressed",state.starsOn?"true":"false");
    bs.classList.toggle("pill-cyan",state.starsOn);
    bs.style.display=state.theme==="light"?"none":"inline-flex";
  }
  function closeModal(){document.getElementById("modal-root").classList.add("hidden");}
  function openModal(cfg){
    document.getElementById("modal-title").textContent=cfg.title;
    document.getElementById("modal-body").textContent=cfg.body;
    const act=document.getElementById("modal-actions");act.innerHTML="";
    for(const b of cfg.buttons){
      const el=document.createElement("button");
      el.type="button";el.className="pill-btn "+(b.className||"");el.textContent=b.label;
      el.addEventListener("click",()=>{closeModal();if(b.onClick)b.onClick();});
      act.appendChild(el);
    }
    document.getElementById("modal-root").classList.remove("hidden");
  }
  function updateTimerUI(){
    const pill=document.getElementById("timer-pill"),txt=document.getElementById("timer-text");
    if(!pill||!txt||state.activeChapter===null)return;
    const cs=state.chapters[state.activeChapter];
    if(cs.timerPaused){pill.classList.add("paused");pill.classList.remove("urgent");txt.textContent=formatTime(cs.remainingSec)+" (Tạm dừng)";}
    else{pill.classList.remove("paused");pill.classList.toggle("urgent",cs.remainingSec<=120&&!cs.submitted);txt.textContent=cs.remainingSec===0?"00:00 (Hết giờ)":formatTime(cs.remainingSec);}
  }
  function syncTimer(){
    if(timerInterval){clearInterval(timerInterval);timerInterval=null;}
    if(state.activeChapter===null||state.retryMode)return;
    const cs=state.chapters[state.activeChapter];
    if(!cs||cs.submitted||cs.timerPaused||!chapterCache[state.activeChapter])return;
    const chNum=state.activeChapter;
    timerInterval=setInterval(()=>{
      if(state.activeChapter!==chNum||state.retryMode){syncTimer();return;}
      const cur=state.chapters[chNum];
      if(cur.submitted||cur.timerPaused){syncTimer();return;}
      cur.elapsedSec+=1;
      if(cur.remainingSec>0){
        cur.remainingSec-=1;
        if(cur.remainingSec===0){
          cur.timedOut=true;saveState();updateTimerUI();
          const b=document.getElementById("timeout-banner");if(b)b.classList.remove("hidden");return;
        }
      }
      if(cur.elapsedSec%5===0)saveState();
      updateTimerUI();
    },1000);
  }
  function shuffleArray(a){
    const out=a.slice();
    for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=out[i];out[i]=out[j];out[j]=t;}
    return out;
  }

  document.getElementById("modal-root").addEventListener("click",e=>{if(e.target.id==="modal-root")closeModal();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!document.getElementById("modal-root").classList.contains("hidden"))closeModal();});

  window.KTTC={
    STORAGE_KEY,LETTERS,state,chapterCache,loadState,saveState,defaultDurationSec,createFreshChapterState,initChapterStates,
    escapeHtml,formatTime,formatScoreTen,getChapterMeta,getQuestionByNum,noteBadgeClass,computeResultFromData,computeHubStats,
    openModal,closeModal,syncTimer,updateTimerUI,applyThemeAndStars,shuffleArray,
  };
})();
