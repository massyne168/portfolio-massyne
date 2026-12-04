/* MASSYNE — Archive uses the WORK orbital presentation language and measurements. */
(() => {
  "use strict";
  const section=document.getElementById("archive");
  const grid=section?.querySelector(".archive-grid");
  if(!section||!grid)return;
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const all=[...grid.querySelectorAll(":scope > .archive-item")];
  if(!all.length)return;
  grid.dataset.orbit="3d";
  grid.setAttribute("aria-roledescription","carousel");
  grid.setAttribute("aria-label","Archive artwork carousel. Drag horizontally or use arrow keys to explore.");

  const stage=document.createElement("div");
  stage.className="curated-stage carousel-active archive-stage";
  grid.before(stage);
  stage.append(grid);

  const controls=document.createElement("div");
  controls.className="carousel-controls archive-carousel-controls";
  controls.innerHTML='<div class="carousel-control-meta"><span class="carousel-kicker">CURATED WORKS</span><strong class="carousel-current-name"></strong></div><div class="carousel-control-actions"><span class="carousel-position" role="status" aria-live="polite"></span><button type="button" class="carousel-prev" aria-label="Previous artwork">←</button><button type="button" class="carousel-next" aria-label="Next artwork">→</button><button type="button" class="carousel-autoplay" aria-label="Pause automatic orbital transitions">Pause</button></div>';
  const scrubber=document.createElement("div");
  scrubber.className="orbital-scrubber";
  scrubber.setAttribute("role","slider");
  scrubber.setAttribute("tabindex","0");
  scrubber.setAttribute("aria-label","Browse archive artworks");
  scrubber.setAttribute("aria-valuemin","1");
  scrubber.setAttribute("aria-valuemax",String(all.length));
  scrubber.setAttribute("aria-valuenow","1");
  scrubber.innerHTML='<div class="orbital-scrubber-track"><div class="orbital-scrubber-progress"></div><div class="orbital-scrubber-thumb"><span class="thumb-core"></span></div></div>';
  stage.append(controls,grid,scrubber);

  const prev=controls.querySelector(".carousel-prev");
  const next=controls.querySelector(".carousel-next");
  const toggle=controls.querySelector(".carousel-autoplay");
  const positionLabel=controls.querySelector(".carousel-position");
  const currentName=controls.querySelector(".carousel-current-name");
  const progress=scrubber.querySelector(".orbital-scrubber-progress");
  const thumb=scrubber.querySelector(".orbital-scrubber-thumb");

  let cards=[],count=0,active=0,currentPos=0,targetPos=0,visible=false,hovering=false,userPaused=false;
  let drag=null,scrubberDragging=false,suppressClickUntil=0,animationId=0,playback=0,wheelAt=0,lastInteraction=-1e6;
  const states=new WeakMap();
  const isActive=()=>window.MASSYNE_SESSIONS?window.MASSYNE_SESSIONS.isActive("archive"):!document.hidden&&!section.hidden;
  const canRun=()=>visible&&!document.hidden&&count>0&&isActive();
  const nearest=(index,center)=>{let d=(index-center)%count;if(d>count/2)d-=count;if(d<-count/2)d+=count;return d};
  const label=card=>card.querySelector("figcaption")?.childNodes?.[0]?.textContent?.trim()||card.querySelector("img")?.alt||"Selected artwork";
  const userAction=()=>{lastInteraction=performance.now()};
  const updateLabels=(idx)=>{
    if(!count){positionLabel.textContent="00 / 00";currentName.textContent="No matching works";return}
    const safe=((idx%count)+count)%count;
    positionLabel.textContent=String(safe+1).padStart(2,"0")+" / "+String(count).padStart(2,"0");
    currentName.textContent=label(cards[safe]);
    progress.style.width=(count>1?safe/(count-1)*100:100)+"%";
    thumb.style.left=(count>1?safe/(count-1)*100:100)+"%";
    scrubber.setAttribute("aria-valuemax",String(count));
    scrubber.setAttribute("aria-valuenow",String(safe+1));
  };
  const decodedImages=new WeakSet();
  const preloadImage=card=>{
    const img=card?.querySelector("img");
    if(!img)return Promise.resolve(true);
    img.loading="eager";
    img.decoding="async";
    if(img.complete&&img.naturalWidth){decodedImages.add(img);return Promise.resolve(true)}
    if(img.dataset.orbitPreload==="pending")return img.decode?.().then(()=>true).catch(()=>false) || Promise.resolve(false);
    img.dataset.orbitPreload="pending";
    const ready=()=>{if(img.naturalWidth){decodedImages.add(img);card.style.setProperty("--item-aspect",img.naturalWidth+" / "+img.naturalHeight);img.dataset.orbitPreload="ready"}};
    img.addEventListener("load",ready,{once:true});
    return (img.decode?img.decode():new Promise(resolve=>img.addEventListener("load",resolve,{once:true}))).then(()=>{ready();return true}).catch(()=>false);
  };
  const initCard=card=>{
    const img=card.querySelector("img");
    if(img){
      img.decoding="async";
      const aspect=()=>{if(img.naturalWidth&&img.naturalHeight){card.style.setProperty("--item-aspect",img.naturalWidth+" / "+img.naturalHeight);decodedImages.add(img)}};
      if(img.complete)aspect();else img.addEventListener("load",aspect,{once:true});
    }
    if(!card.querySelector(".orbital-reticles")){
      const el=document.createElement("div");el.className="orbital-reticles";el.setAttribute("aria-hidden","true");
      el.innerHTML='<span class="reticle reticle-tl"></span><span class="reticle reticle-tr"></span><span class="reticle reticle-bl"></span><span class="reticle reticle-br"></span>';card.append(el);
    }
    if(!card.querySelector(".orbital-floor-reflection")){const el=document.createElement("div");el.className="orbital-floor-reflection";el.setAttribute("aria-hidden","true");card.append(el)}
    if(!card.querySelector(".orbital-card-sheen")){const el=document.createElement("div");el.className="orbital-card-sheen";el.setAttribute("aria-hidden","true");card.append(el)}
    states.set(card,{x:0,y:0,z:0,tx:0,ty:0,tz:0});
    card.addEventListener("pointermove",event=>{
      if(event.pointerType!=="mouse")return;
      const rect=card.getBoundingClientRect();if(!rect.width||!rect.height)return;
      const px=(event.clientX-rect.left)/rect.width-.5,py=(event.clientY-rect.top)/rect.height-.5,s=states.get(card);
      s.ty=px*24;s.tx=-py*24;s.tz=46;
      card.style.setProperty("--sheen-x",((px+.5)*100).toFixed(1)+"%");
      card.style.setProperty("--sheen-y",((py+.5)*100).toFixed(1)+"%");
    });
    card.addEventListener("pointerenter",event=>{if(event.pointerType==="mouse"){hovering=true;card.classList.add("is-hovered")}});
    card.addEventListener("pointerleave",()=>{hovering=false;const s=states.get(card);if(s){s.tx=0;s.ty=0;s.tz=0}card.classList.remove("is-hovered")});
  };
  all.forEach(initCard);
  const refresh=()=>{
    cards=all.filter(card=>!card.hidden&&!card.classList.contains("is-hidden"));
    count=cards.length;currentPos=targetPos=Math.min(currentPos,Math.max(0,count-1));active=Math.round(currentPos);
    all.forEach(card=>{if(!cards.includes(card)){card.removeAttribute("aria-hidden");card.style.transform="";card.style.opacity="";card.style.visibility="";card.style.pointerEvents="";card.tabIndex=0}});
    updateLabels(active);prev.disabled=next.disabled=count<2;
    cards.slice(0,5).forEach(card=>preloadImage(card));
    for(let i=0;i<Math.min(4,count);i++)preloadImage(cards[(Math.round(currentPos)+i+count)%count]);
    schedule();updatePlayback();
  };
  const render=time=>{
    animationId=0;if(!canRun()||!count)return;
    const t=time*.001;
    let diff=targetPos-currentPos;diff=((diff+count*1.5)%count)-count*.5;
    if(Math.abs(diff)>.0005)currentPos+=diff*.068;else currentPos=targetPos;
    currentPos=(currentPos%count+count)%count;
    const mobile=innerWidth<=850;
    const radius=mobile?Math.min(540,innerWidth*.82):Math.min(960,Math.max(500,innerWidth*.58));
    const step=mobile?32:29;
    let closest=0,min=Infinity;
    const center=Math.round(currentPos);
    const first=Math.max(0,center-5),last=Math.min(count-1,center+5);
    cards.forEach((card,index)=>{
      const s=states.get(card);if(!s)return;
      const offset=nearest(index,currentPos),abs=Math.abs(offset);
      if(abs<min){min=abs;closest=index}
      if(abs>3.35){
        if(card.dataset.orbitHidden!=="1"){
          card.style.opacity="0";card.style.visibility="hidden";card.style.pointerEvents="none";
          card.dataset.orbitHidden="1";card.style.willChange="auto";
        }
        return;
      }
      if(card.dataset.orbitHidden==="1"){
        card.dataset.orbitHidden="0";card.style.visibility="visible";card.style.willChange="transform,opacity";
        preloadImage(card);
      }
      s.x+=(s.tx-s.x)*.08;s.y+=(s.ty-s.y)*.08;s.z+=(s.tz-s.z)*.08;
      const angle=offset*step*Math.PI/180;
      const x=Math.sin(angle)*radius;
      const z=(Math.cos(angle)-1)*radius*1.24+Math.max(0,1-abs)*120;
      const float=motion.matches?0:Math.sin(t*2.2+index*1.15)*4.5;
      card.style.visibility="visible";card.style.pointerEvents=abs<2.5?"auto":"none";
      card.style.zIndex=String(100-Math.round(abs*15));
      card.style.opacity=(abs<=1.5?1:Math.max(0,1-(abs-1.5)/1.7)).toFixed(3);
      card.style.transform="translate3d(calc(-50% + "+x.toFixed(1)+"px),calc(-50% + "+float.toFixed(1)+"px),"+(z+s.z).toFixed(1)+"px) rotateX("+s.x.toFixed(2)+"deg) rotateY("+(-offset*step*1.28+s.y).toFixed(2)+"deg)";
      const centered=abs<.45;card.classList.toggle("is-carousel-active",centered);card.classList.toggle("is-carousel-near",abs<1.6);
      card.setAttribute("aria-hidden",String(!centered));card.tabIndex=centered?0:-1;
      if(abs<3.5&&Math.abs(offset-Math.round(offset))<.55)preloadImage(cards[(index+1)%count]);
    });
    if(closest!==active){active=closest;updateLabels(active)}
    if(Math.abs(diff)>.0005||(!motion.matches&&canRun())) schedule();
  };
  const schedule=()=>{if(!animationId&&canRun())animationId=requestAnimationFrame(render)};
  const stop=()=>{if(animationId)cancelAnimationFrame(animationId);animationId=0;if(playback){clearInterval(playback);playback=0}};
  const go=value=>{if(!count)return;userAction();targetPos=(value%count+count)%count;const upcoming=Math.round(targetPos);[-1,0,1,2,3].forEach(delta=>preloadImage(cards[(upcoming+delta+count)%count]));schedule()};
  const canPlay=()=>canRun()&&!motion.matches&&!userPaused&&!hovering&&!drag&&!scrubberDragging&&!document.hidden&&!document.querySelector(".lightbox[open]")&&!grid.contains(document.activeElement)&&performance.now()-lastInteraction>7000;
  const updatePlayback=()=>{if(playback){clearInterval(playback);playback=0}if(canRun()&&!motion.matches&&!userPaused&&count>1)playback=setInterval(()=>{if(canPlay())go(targetPos+1)},3900)};
  prev.addEventListener("click",()=>go(targetPos-1));next.addEventListener("click",()=>go(targetPos+1));
  toggle.addEventListener("click",()=>{userPaused=!userPaused;toggle.textContent=userPaused?"Play":"Pause";toggle.setAttribute("aria-pressed",String(userPaused));userAction();updatePlayback()});
  grid.addEventListener("keydown",event=>{if(event.key==="ArrowRight"||event.key==="ArrowLeft"){event.preventDefault();go(targetPos+(event.key==="ArrowRight"?1:-1))}else if(event.key==="Home"||event.key==="End"){event.preventDefault();go(event.key==="Home"?0:count-1)}});
  grid.addEventListener("click",event=>{if(performance.now()<suppressClickUntil){event.preventDefault();event.stopImmediatePropagation();return}const card=event.target.closest(".archive-item"),index=cards.indexOf(card);if(index>=0&&Math.abs(nearest(index,currentPos))>.45){event.preventDefault();event.stopImmediatePropagation();go(Math.round(currentPos+nearest(index,currentPos)))}},true);
  grid.addEventListener("pointerdown",event=>{if(event.button!==0||event.target.closest("button,a"))return;drag={id:event.pointerId,x:event.clientX,y:event.clientY,start:targetPos,moving:false,dx:0};userAction()});
  grid.addEventListener("pointermove",event=>{if(!drag||drag.id!==event.pointerId)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;if(!drag.moving&&Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)*1.15){drag.moving=true;grid.classList.add("is-dragging");try{grid.setPointerCapture(event.pointerId)}catch{}}if(drag.moving){drag.dx=dx;targetPos=drag.start-dx/(innerWidth<=850?210:320);schedule();if(event.cancelable)event.preventDefault()}});
  const finish=event=>{if(!drag||drag.id!==event.pointerId)return;const old=drag;drag=null;grid.classList.remove("is-dragging");if(old.moving){suppressClickUntil=performance.now()+350;targetPos=Math.round(targetPos)}try{if(grid.hasPointerCapture(event.pointerId))grid.releasePointerCapture(event.pointerId)}catch{}};
  grid.addEventListener("pointerup",finish);grid.addEventListener("pointercancel",finish);grid.addEventListener("lostpointercapture",finish);
  grid.addEventListener("wheel",event=>{if(Math.abs(event.deltaX)<=Math.abs(event.deltaY)*1.15)return;event.preventDefault();const now=performance.now();if(now-wheelAt<380)return;wheelAt=now;go(targetPos+Math.sign(event.deltaX))},{passive:false});
  const scrubTo=x=>{const r=scrubber.getBoundingClientRect();if(r.width)go(Math.round(Math.max(0,Math.min(1,(x-r.left)/r.width))*(count-1)))};
  scrubber.addEventListener("pointerdown",event=>{scrubberDragging=true;userAction();scrubTo(event.clientX);try{scrubber.setPointerCapture(event.pointerId)}catch{}});
  scrubber.addEventListener("pointermove",event=>{if(scrubberDragging)scrubTo(event.clientX)});
  const endScrub=()=>{scrubberDragging=false;updatePlayback()};
  scrubber.addEventListener("pointerup",endScrub);scrubber.addEventListener("pointercancel",endScrub);
  scrubber.addEventListener("keydown",event=>{if(event.key==="ArrowRight"||event.key==="ArrowLeft"){event.preventDefault();go(targetPos+(event.key==="ArrowRight"?1:-1))}});
  grid.addEventListener("archivefilterchange",refresh);
  document.addEventListener("massyne:sessionchange",event=>{if(event.detail.key==="archive"){schedule();updatePlayback()}else stop()});
  document.addEventListener("massyne:sessionvisibility",event=>{if(event.detail.hidden)stop();else if(isActive()){schedule();updatePlayback()}});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();else{schedule();updatePlayback()}});
  motion.addEventListener("change",()=>{toggle.hidden=motion.matches;if(motion.matches)stop();else{schedule();updatePlayback()}});
  window.addEventListener("resize",schedule,{passive:true});
  if("IntersectionObserver"in window)new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);if(visible){schedule();updatePlayback()}else stop()},{threshold:.15}).observe(stage);else visible=true;
  refresh();toggle.hidden=motion.matches;if(isActive()){schedule();updatePlayback()}
})();
