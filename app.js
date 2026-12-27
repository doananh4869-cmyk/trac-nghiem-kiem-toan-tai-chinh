(function(){
  const K=window.KTTC;
  const {LETTERS,state,chapterCache,saveState,createFreshChapterState,initChapterStates,escapeHtml,formatTime,formatScoreTen,getChapterMeta,getQuestionByNum,noteBadgeClass,computeResultFromData,computeHubStats,openModal,syncTimer,updateTimerUI,applyThemeAndStars,shuffleArray}=K;
  const topbarLeftEl=document.getElementById("topbar-left");
  const viewRootEl=document.getElementById("view-root");
  let activeLoadToken=0;

  function goToHub(){
    activeLoadToken++;state.activeChapter=null;state.retryMode=false;state.filter="all";
    syncTimer();renderHub();window.scrollTo({top:0,behavior:"smooth"});
  }

  function openChapter(chNum){
    state.activeChapter=chNum;state.retryMode=false;state.retryNumbers=[];state.retryAnswers={};state.retrySubmitted=false;state.filter="all";
    syncTimer();
    if(chapterCache[chNum]){syncTimer();renderChapterView(chNum);window.scrollTo({top:0,behavior:"smooth"});return;}
    const token=++activeLoadToken;
    topbarLeftEl.innerHTML=`<button type="button" id="btn-back-hub" class="pill-btn">← Chọn chương</button>`;
    document.getElementById("btn-back-hub").addEventListener("click",goToHub);
    const meta=getChapterMeta(chNum);
    viewRootEl.innerHTML=`<section class="glass-card state-card"><div class="spinner" aria-hidden="true"></div><div style="font-weight:700;color:var(--text);margin-bottom:4px;">Đang tải Chương ${chNum}${meta?": "+escapeHtml(meta.title):""}...</div><div style="font-size:13px;">Đang nạp dữ liệu câu hỏi của riêng chương này.</div></section>`;
    fetch(`./data/ch${chNum}.json`).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}).then(chData=>{
      chapterCache[chNum]=chData;
      if(token!==activeLoadToken||state.activeChapter!==chNum)return;
      const cs=state.chapters[chNum];
      if(cs.submitted&&!cs.resultSummary){
        const st=computeResultFromData(chData,cs.answers);
        cs.resultSummary={correct:st.correct,wrong:st.wrong,skipped:st.skipped,total:st.total};saveState();
      }
      syncTimer();renderChapterView(chNum);window.scrollTo({top:0,behavior:"smooth"});
    }).catch(err=>{
      if(token!==activeLoadToken||state.activeChapter!==chNum)return;
      viewRootEl.innerHTML=`<section class="glass-card state-card"><div style="font-weight:700;color:var(--bad-text);margin-bottom:8px;">Không tải được dữ liệu Chương ${chNum} (${escapeHtml(err.message)})</div><div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;"><button type="button" id="btn-retry-load" class="pill-btn pill-primary">Thử tải lại</button><button type="button" id="btn-err-back" class="pill-btn">← Chọn chương</button></div></section>`;
      document.getElementById("btn-retry-load").addEventListener("click",()=>openChapter(chNum));
      document.getElementById("btn-err-back").addEventListener("click",goToHub);
    });
  }

  function renderHub(){
    const manifest=state.manifest;if(!manifest)return;
    topbarLeftEl.innerHTML=`<span class="chip info">PTIT • ${manifest.chapters.length} chương • ${manifest.totalQuestions} câu</span>`;
    let totalAnswered=0,totalSubmittedChapters=0,totalCorrectSubmitted=0,totalQuestionsSubmitted=0,anyProgress=false;
    for(const m of manifest.chapters){
      const st=computeHubStats(m);totalAnswered+=st.answered;
      if(st.answered>0||st.submitted)anyProgress=true;
      if(st.submitted){totalSubmittedChapters++;if(state.chapters[m.number].resultSummary||chapterCache[m.number]){totalCorrectSubmitted+=st.correct;totalQuestionsSubmitted+=st.total;}}
    }
    const pct=manifest.totalQuestions?Math.round((totalAnswered/manifest.totalQuestions)*100):0;
    const avgText=totalQuestionsSubmitted>0?formatScoreTen(totalCorrectSubmitted,totalQuestionsSubmitted)+" đ":"—";
    const cardsHtml=manifest.chapters.map(m=>{
      const st=computeHubStats(m),chPct=Math.round((st.answered/st.total)*100),nc=m.noteCounts||{fix:0,self:0,warn:0};
      const hasSum=Boolean(state.chapters[m.number].resultSummary||chapterCache[m.number]);
      let tags="";
      if(nc.self>0)tags+=`<span class="note-badge self">Tự giải (${nc.self} câu)</span>`;
      if(nc.fix>0)tags+=`<span class="note-badge fix">${nc.fix} sửa đáp án</span>`;
      if(nc.warn>0)tags+=`<span class="note-badge warn">${nc.warn} lưu ý</span>`;
      if(st.submitted&&hasSum)tags+=`<span class="chip ok">Đã nộp: ${st.correct}/${st.total} • ${formatScoreTen(st.correct,st.total)}đ</span>`;
      else if(st.submitted)tags+=`<span class="chip ok">Đã nộp</span>`;
      else if(st.answered>0)tags+=`<span class="chip info">Đang làm ${st.answered}/${st.total}</span>`;
      else tags+=`<span class="chip">Chưa làm</span>`;
      const cta=st.submitted?"Xem kết quả →":st.answered>0?"Tiếp tục làm →":"Bắt đầu làm →";
      const foot=st.submitted&&hasSum?`Đúng ${st.correct} • Sai ${st.wrong} • Bỏ qua ${st.skipped}`:`${st.answered}/${st.total} câu đã chọn`;
      return `<button type="button" class="chapter-card ${st.submitted?"is-submitted":""}" data-open-chapter="${m.number}"><div class="ch-card-top"><span class="ch-badge">Chương ${m.number}</span><span class="ch-count">${st.total} câu</span></div><h2 class="ch-title">${escapeHtml(m.title)}</h2><div class="ch-meta-tags">${tags}</div><div class="progress-bar sm"><div class="progress-fill" style="width:${st.submitted?100:chPct}%"></div></div><div class="ch-footer" style="margin-top:10px;"><span>${foot}</span><span class="ch-cta">${cta}</span></div></button>`;
    }).join("");
    viewRootEl.innerHTML=`<section class="glass-card hero-card"><div class="hero-grid"><div style="min-width:0;flex:1 1 auto;"><div class="hero-eyebrow">Ôn thi trắc nghiệm theo từng chương</div><h1 class="hero-title">${escapeHtml(manifest.title)}</h1><p class="hero-desc">Chọn một chương bên dưới để làm bài. Khi bấm <strong>Nộp bài</strong>, hệ thống chỉ chấm điểm và hiện đáp án của <strong>riêng chương đó</strong>.</p><p class="hero-source">${escapeHtml(manifest.source)}</p></div><div class="stat-panel"><div class="big-counter">${totalAnswered}<span class="denom">/${manifest.totalQuestions}</span></div><div class="counter-label">câu đã chọn (${pct}%)</div><div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div><div class="mini-stats-row"><span>Đã nộp: <strong>${totalSubmittedChapters}/${manifest.chapters.length}</strong> chương</span><span>Điểm TB: <strong>${avgText}</strong></span></div></div></div></section><div class="hub-legend"><div class="legend-tags"><span>Nhãn chỉ hiện <strong>sau khi nộp</strong> chương tương ứng:</span><span class="note-badge fix">Sửa đáp án</span><span class="note-badge self">Tự giải</span><span class="note-badge warn">Lưu ý</span></div>${anyProgress?`<button type="button" id="btn-reset-all" class="pill-btn sm pill-danger">Xóa toàn bộ tiến độ</button>`:""}</div><section class="chapter-grid" aria-label="Danh sách 10 chương">${cardsHtml}</section>`;
    viewRootEl.querySelectorAll("[data-open-chapter]").forEach(btn=>btn.addEventListener("click",()=>openChapter(Number(btn.getAttribute("data-open-chapter")))));
    const ra=document.getElementById("btn-reset-all");
    if(ra)ra.addEventListener("click",()=>openModal({title:"Xóa toàn bộ tiến độ 10 chương?",body:"Tất cả đáp án đã chọn và kết quả đã nộp của cả 10 chương sẽ được đặt lại về ban đầu.",buttons:[{label:"Hủy",className:""},{label:"Xóa toàn bộ",className:"pill-danger",onClick:()=>{for(const m of manifest.chapters)state.chapters[m.number]=createFreshChapterState(m);saveState();renderHub();}}]}));
  }

  function renderChapterView(chNum){
    const manifest=state.manifest,ch=chapterCache[chNum],cs=state.chapters[chNum];
    if(!ch||!cs||!manifest)return;
    topbarLeftEl.innerHTML=`<button type="button" id="btn-back-hub" class="pill-btn">← Chọn chương</button>`;
    document.getElementById("btn-back-hub").addEventListener("click",goToHub);
    const stripHtml=manifest.chapters.map(it=>{
      const done=state.chapters[it.number].submitted;
      return `<button type="button" class="strip-pill ${it.number===chNum?"active":""} ${done?"done-ok":""}" data-switch-ch="${it.number}">${done?`<span class="strip-dot"></span>`:""}Ch.${it.number}</button>`;
    }).join("");
    const isRetry=state.retryMode,activeOrder=isRetry?state.retryNumbers:cs.order,activeAnswers=isRetry?state.retryAnswers:cs.answers,isSubmitted=isRetry?state.retrySubmitted:cs.submitted;
    const totalActive=activeOrder.length;
    let answeredCount=0,correctCount=0,wrongCount=0,skippedCount=0,notedCount=0;
    for(const qn of activeOrder){
      const q=getQuestionByNum(ch,qn);if(q.note)notedCount++;
      const p=activeAnswers[qn];
      if(p===undefined)skippedCount++;else{answeredCount++;if(p===q.answer)correctCount++;else wrongCount++;}
    }
    const pct=totalActive?Math.round((answeredCount/totalActive)*100):0;
    const navCellsHtml=activeOrder.map((qn,i)=>{
      const q=getQuestionByNum(ch,qn),p=activeAnswers[qn];
      let cls="nav-cell";
      if(isSubmitted)cls+=p===undefined?" res-skip":p===q.answer?" res-ok":" res-bad";
      else if(p!==undefined)cls+=" answered";
      return `<button type="button" class="${cls}" data-jump-idx="${i+1}" title="Tới câu ${i+1}">${i+1}</button>`;
    }).join("");

    let resultCardHtml="";
    if(isSubmitted){
      const s10=totalActive?(correctCount/totalActive)*10:0,sc=s10>=8?"high":s10>=5?"mid":"low",acc=totalActive?Math.round((correctCount/totalActive)*100):0;
      const qkHtml=activeOrder.map((qn,i)=>{
        const q=getQuestionByNum(ch,qn),p=activeAnswers[qn];
        const cls="qk-cell "+(p===undefined?"skip":p===q.answer?"ok":"bad");
        return `<button type="button" class="${cls}" data-jump-idx="${i+1}" title="Câu ${i+1}: Đáp án ${LETTERS[q.answer]}"><span class="qk-num">${i+1}</span><span>${LETTERS[q.answer]}</span></button>`;
      }).join("");
      const hasNext=ch.number<manifest.chapters.length,needRetry=wrongCount+skippedCount;
      resultCardHtml=`<section class="glass-card result-card" id="result-card"><div class="result-top"><div style="min-width:0;"><div class="hero-eyebrow">${isRetry?`Kết quả ôn lại • Chương ${ch.number}`:`Kết quả Chương ${ch.number}`}</div><div class="score-ring"><span class="score-ten ${sc}">${formatScoreTen(correctCount,totalActive)} / 10</span><span style="font-size:16px;color:var(--text-soft);font-weight:700;">(${correctCount}/${totalActive} câu • ${acc}%)</span></div><div class="result-metrics"><span class="chip ok">Đúng: ${correctCount}</span><span class="chip bad">Sai: ${wrongCount}</span><span class="chip warn">Chưa làm: ${skippedCount}</span>${!isRetry?`<span class="chip info">Thời gian: ${formatTime(cs.elapsedSec)}</span>`:""}</div></div><div style="display:flex;flex-wrap:wrap;gap:8px;">${needRetry>0?`<button type="button" id="btn-retry-wrong" class="pill-btn pill-primary">Ôn lại ${needRetry} câu sai/bỏ qua</button>`:""}<button type="button" id="btn-reset-ch-result" class="pill-btn">Làm lại Chương ${ch.number}</button>${hasNext?`<button type="button" id="btn-next-ch" class="pill-btn">Chương ${ch.number+1} →</button>`:""}</div></div><div class="filter-row" role="tablist" aria-label="Lọc câu hỏi sau khi nộp"><button type="button" class="pill-btn sm ${state.filter==="all"?"pill-active":""}" data-filter="all">Tất cả (${totalActive})</button><button type="button" class="pill-btn sm ${state.filter==="wrong"?"pill-active":""}" data-filter="wrong">Câu sai (${wrongCount})</button><button type="button" class="pill-btn sm ${state.filter==="unanswered"?"pill-active":""}" data-filter="unanswered">Chưa làm (${skippedCount})</button><button type="button" class="pill-btn sm ${state.filter==="correct"?"pill-active":""}" data-filter="correct">Câu đúng (${correctCount})</button>${notedCount>0?`<button type="button" class="pill-btn sm ${state.filter==="noted"?"pill-active":""}" data-filter="noted">Có giải thích / lưu ý (${notedCount})</button>`:""}</div><div class="quick-key-wrap"><div class="quick-key-title">Bảng đáp án nhanh — chỉ riêng ${isRetry?"các câu ôn lại của ":""}Chương ${ch.number} (bấm vào ô để nhảy tới câu)</div><div class="quick-key-grid">${qkHtml}</div></div></section>`;
    }

    let visibleCount=0;
    const qCardsHtml=activeOrder.map((qn,i)=>{
      const di=i+1,q=getQuestionByNum(ch,qn),p=activeAnswers[qn];
      if(isSubmitted){
        if(state.filter==="wrong"&&(p===undefined||p===q.answer))return "";
        if(state.filter==="unanswered"&&p!==undefined)return "";
        if(state.filter==="correct"&&p!==q.answer)return "";
        if(state.filter==="noted"&&!q.note)return "";
      }
      visibleCount++;
      let cardCls="",stChip="";
      if(isSubmitted){
        if(p===undefined){cardCls="res-skip";stChip=`<span class="chip warn">Chưa trả lời</span>`;}
        else if(p===q.answer){cardCls="res-ok";stChip=`<span class="chip ok">✓ Đúng</span>`;}
        else{cardCls="res-bad";stChip=`<span class="chip bad">✗ Sai</span>`;}
      }
      const optsHtml=q.options.map((ot,oi)=>{
        let oc="opt-btn",os="";
        if(isSubmitted){
          if(oi===q.answer){oc+=" correct";os=`<span class="opt-status ok">✓ Đáp án đúng</span>`;}
          else if(p===oi&&p!==q.answer){oc+=" wrong";os=`<span class="opt-status bad">✗ Bạn chọn</span>`;}
        }else if(p===oi)oc+=" selected";
        return `<button type="button" class="${oc}" data-qnum="${q.number}" data-opt="${oi}" aria-pressed="${p===oi?"true":"false"}" ${isSubmitted?"disabled":""}><span class="opt-letter">${LETTERS[oi]}</span><span class="opt-body">${escapeHtml(ot)}</span>${os}</button>`;
      }).join("");
      let noteHtml="";
      if(isSubmitted&&q.note){
        const nc=noteBadgeClass(q.note.type);
        noteHtml=`<div class="note-box ${nc}"><span class="note-badge ${nc}">${escapeHtml(q.note.type)}</span>${escapeHtml(q.note.text)}</div>`;
      }
      const orig=(cs.shuffled||isRetry)&&di!==q.number?`<span style="color:var(--text-muted);font-size:12px;">(Câu gốc #${q.number})</span>`:"";
      return `<article class="q-card ${cardCls}" id="q-card-${di}" data-qcard-num="${q.number}"><div class="q-header"><div class="q-header-left"><span class="q-num-badge">${di}</span><span class="q-counter">Câu ${di}/${totalActive}</span>${orig}</div>${stChip}</div><p class="q-stem">${escapeHtml(q.question)}</p><div class="opt-list">${optsHtml}</div>${noteHtml}</article>`;
    }).join("");

    const listInner=visibleCount>0?qCardsHtml:`<div class="glass-card empty-filter">Không có câu hỏi nào khớp với bộ lọc hiện tại.</div>`;
    const submitBarHtml=!isSubmitted?`<div class="glass-card submit-bar"><div class="submit-bar-info" id="submit-bar-info">Đã chọn <strong>${answeredCount}/${totalActive}</strong> câu${answeredCount<totalActive?` • còn ${totalActive-answeredCount} câu chưa làm`:" • sẵn sàng nộp bài"}</div><div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" id="btn-submit-quiz" class="pill-btn pill-primary">Nộp bài Chương ${ch.number}</button></div></div>`:"";
    const chNoteInfo=ch.number===2?`<div class="timeout-banner" style="margin-bottom:14px;">Lưu ý nguồn sách: Bảng đáp án in ở Chương 2 (tr. 42) bị nhầm sang bảng Chương 3, nên đáp án đối chiếu sau khi nộp bài của chương này là phần giải lại theo lý thuyết sách.</div>`:"";
    const retryBannerHtml=isRetry?`<div class="retry-banner"><span>Đang ôn lại ${totalActive} câu sai / chưa làm của Chương ${ch.number}</span><button type="button" id="btn-exit-retry" class="pill-btn sm">Quay lại toàn bộ Chương ${ch.number}</button></div>`:"";
    const timeoutBannerHtml=(!isRetry&&!isSubmitted)?`<div id="timeout-banner" class="timeout-banner ${cs.timedOut?"":"hidden"}"><span>Đã hết thời gian gợi ý cho Chương ${ch.number}. Bạn vẫn có thể tiếp tục chọn đáp án rồi bấm Nộp bài.</span></div>`:"";

    viewRootEl.innerHTML=`<nav class="chapter-strip" aria-label="Chuyển nhanh giữa 10 chương">${stripHtml}</nav><section class="glass-card quiz-overview"><div class="overview-top"><div style="min-width:0;flex:1 1 auto;"><div class="hero-eyebrow">Chương ${ch.number} / ${manifest.chapters.length}</div><h1 class="overview-title">${escapeHtml(ch.title)}</h1><p class="overview-sub">${escapeHtml(ch.subtitle)}</p></div><div class="stat-panel"><div class="big-counter" id="overview-counter">${answeredCount}<span class="denom">/${totalActive}</span></div><div class="counter-label">${isSubmitted?"câu đã trả lời (đã nộp)":"câu đã làm"}</div><div class="progress-bar"><div class="progress-fill" id="overview-progress" style="width:${pct}%"></div></div></div></div><div class="overview-actions">${!isRetry?`<button type="button" id="btn-shuffle" class="pill-btn sm ${cs.shuffled?"pill-active":""}">${cs.shuffled?"Đã xáo trộn • Đưa về thứ tự gốc":"Xáo trộn câu hỏi"}</button><button type="button" id="btn-reset-ch" class="pill-btn sm">Làm lại Chương ${ch.number}</button>`:""}${!isSubmitted?`<button type="button" id="btn-submit-top" class="pill-btn sm pill-primary" style="margin-left:auto;">Nộp bài Chương ${ch.number} (${answeredCount}/${totalActive})</button>`:""}</div></section>${chNoteInfo}${retryBannerHtml}${timeoutBannerHtml}<div class="nav-sticky" aria-label="Điều hướng câu hỏi"><div class="nav-sticky-inner"><div class="nav-grid" id="nav-grid">${navCellsHtml}</div>${(!isRetry&&!isSubmitted)?`<button type="button" id="timer-pill" class="timer-pill ${cs.timerPaused?"paused":""}" title="Bấm để tạm dừng hoặc tiếp tục đồng hồ"><span class="timer-dot"></span><span id="timer-text">${formatTime(cs.remainingSec)}</span></button>`:""}</div></div>${resultCardHtml}<section class="q-list" id="q-list">${listInner}</section>${submitBarHtml}`;

    viewRootEl.querySelectorAll("[data-switch-ch]").forEach(btn=>btn.addEventListener("click",()=>{const t=Number(btn.getAttribute("data-switch-ch"));if(t!==chNum)openChapter(t);}));
    const tp=document.getElementById("timer-pill");
    if(tp){tp.addEventListener("click",()=>{cs.timerPaused=!cs.timerPaused;saveState();updateTimerUI();syncTimer();});updateTimerUI();}
    viewRootEl.querySelectorAll("[data-jump-idx]").forEach(btn=>btn.addEventListener("click",()=>{
      const idx=Number(btn.getAttribute("data-jump-idx"));let card=document.getElementById("q-card-"+idx);
      if(!card&&isSubmitted&&state.filter!=="all"){state.filter="all";renderChapterView(chNum);card=document.getElementById("q-card-"+idx);}
      if(card)card.scrollIntoView({behavior:"smooth",block:"start"});
    }));
    if(!isSubmitted){
      viewRootEl.querySelectorAll(".opt-btn").forEach(btn=>btn.addEventListener("click",()=>{
        const qn=Number(btn.getAttribute("data-qnum")),oi=Number(btn.getAttribute("data-opt"));
        if(isRetry)state.retryAnswers[qn]=oi;else{cs.answers[qn]=oi;saveState();}
        updateOptionSelectionDOM(ch,qn,oi,activeOrder,activeAnswers);
      }));
    }
    const handleSubmit=()=>{
      const un=activeOrder.filter(qn=>activeAnswers[qn]===undefined).length;
      if(un>0)openModal({title:`Nộp bài ${isRetry?"ôn lại ":""}Chương ${ch.number}?`,body:`Bạn còn ${un} câu chưa trả lời. Hệ thống sẽ chỉ chấm điểm và hiện đáp án của riêng Chương ${ch.number}.`,buttons:[{label:"Làm tiếp",className:""},{label:"Nộp bài ngay",className:"pill-primary",onClick:()=>finalizeSubmit(chNum)}]});
      else finalizeSubmit(chNum);
    };
    const stTop=document.getElementById("btn-submit-top");if(stTop)stTop.addEventListener("click",handleSubmit);
    const stBot=document.getElementById("btn-submit-quiz");if(stBot)stBot.addEventListener("click",handleSubmit);
    const sh=document.getElementById("btn-shuffle");
    if(sh)sh.addEventListener("click",()=>{cs.order=cs.shuffled?ch.questions.map(q=>q.number):shuffleArray(ch.questions.map(q=>q.number));cs.shuffled=!cs.shuffled;saveState();renderChapterView(chNum);});
    const confirmReset=()=>openModal({title:`Làm lại Chương ${ch.number}?`,body:`Chỉ đáp án và kết quả của Chương ${ch.number} bị xóa. Các chương khác giữ nguyên trạng thái.`,buttons:[{label:"Hủy",className:""},{label:"Làm lại",className:"pill-danger",onClick:()=>{state.chapters[chNum]=createFreshChapterState(getChapterMeta(chNum));state.retryMode=false;state.retryNumbers=[];state.retryAnswers={};state.retrySubmitted=false;state.filter="all";saveState();syncTimer();renderChapterView(chNum);window.scrollTo({top:0,behavior:"smooth"});}}]});
    const rb=document.getElementById("btn-reset-ch");if(rb)rb.addEventListener("click",confirmReset);
    const rrb=document.getElementById("btn-reset-ch-result");if(rrb)rrb.addEventListener("click",confirmReset);
    const rw=document.getElementById("btn-retry-wrong");
    if(rw)rw.addEventListener("click",()=>{state.retryMode=true;state.retryNumbers=activeOrder.filter(qn=>activeAnswers[qn]!==getQuestionByNum(ch,qn).answer);state.retryAnswers={};state.retrySubmitted=false;state.filter="all";syncTimer();renderChapterView(chNum);window.scrollTo({top:0,behavior:"smooth"});});
    const er=document.getElementById("btn-exit-retry");
    if(er)er.addEventListener("click",()=>{state.retryMode=false;state.filter="all";syncTimer();renderChapterView(chNum);window.scrollTo({top:0,behavior:"smooth"});});
    const nx=document.getElementById("btn-next-ch");if(nx)nx.addEventListener("click",()=>openChapter(ch.number+1));
    viewRootEl.querySelectorAll("[data-filter]").forEach(btn=>btn.addEventListener("click",()=>{state.filter=btn.getAttribute("data-filter");renderChapterView(chNum);}));
  }

  function updateOptionSelectionDOM(ch,qn,oi,activeOrder,activeAnswers){
    const card=viewRootEl.querySelector(`[data-qcard-num="${qn}"]`);
    if(card)card.querySelectorAll(".opt-btn").forEach(btn=>{const sel=Number(btn.getAttribute("data-opt"))===oi;btn.classList.toggle("selected",sel);btn.setAttribute("aria-pressed",sel?"true":"false");});
    const total=activeOrder.length,answered=activeOrder.filter(x=>activeAnswers[x]!==undefined).length,pct=total?Math.round((answered/total)*100):0;
    const ce=document.getElementById("overview-counter");if(ce)ce.innerHTML=`${answered}<span class="denom">/${total}</span>`;
    const pe=document.getElementById("overview-progress");if(pe)pe.style.width=pct+"%";
    const st=document.getElementById("btn-submit-top");if(st)st.textContent=`Nộp bài Chương ${ch.number} (${answered}/${total})`;
    const bi=document.getElementById("submit-bar-info");if(bi){const rem=total-answered;bi.innerHTML=`Đã chọn <strong>${answered}/${total}</strong> câu${rem>0?` • còn ${rem} câu chưa làm`:" • sẵn sàng nộp bài"}`;}
    const nb=viewRootEl.querySelector(`#nav-grid [data-jump-idx="${activeOrder.indexOf(qn)+1}"]`);if(nb)nb.classList.add("answered");
  }

  function finalizeSubmit(chNum){
    const ch=chapterCache[chNum];
    if(state.retryMode)state.retrySubmitted=true;
    else{const cs=state.chapters[chNum];cs.submitted=true;const st=computeResultFromData(ch,cs.answers);cs.resultSummary={correct:st.correct,wrong:st.wrong,skipped:st.skipped,total:st.total};saveState();}
    state.filter="all";syncTimer();renderChapterView(chNum);
    const res=document.getElementById("result-card");if(res)res.scrollIntoView({behavior:"smooth",block:"start"});else window.scrollTo({top:0,behavior:"smooth"});
  }

  function bootstrap(){
    applyThemeAndStars();
    fetch("./data/manifest.json").then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}).then(data=>{initChapterStates(data);renderHub();}).catch(err=>{
      viewRootEl.innerHTML=`<section class="glass-card state-card"><div style="font-weight:700;color:var(--bad-text);margin-bottom:8px;">Không tải được danh sách chương (${escapeHtml(err.message)})</div><button type="button" id="btn-reload-manifest" class="pill-btn pill-primary">Thử tải lại</button></section>`;
      document.getElementById("btn-reload-manifest").addEventListener("click",bootstrap);
    });
  }

  document.getElementById("btn-theme").addEventListener("click",()=>{state.theme=state.theme==="dark"?"light":"dark";saveState();applyThemeAndStars();});
  document.getElementById("btn-stars").addEventListener("click",()=>{state.starsOn=!state.starsOn;saveState();applyThemeAndStars();});
  bootstrap();
})();
