/* MASSYNE — Archive Deep 3D Orbital Ring (shares WORK motion language) */
(() => {
  "use strict";
  const stage=document.querySelector("#archive .archive-orbital-stage");
  const grid=document.querySelector("#archive .archive-grid");
  if(!stage||!grid)return;
  const boot=()=>{
  const all=[...grid.querySelectorAll(":scope > .archive-item")];
  if(!all.length)return false;
  /* The 3D layout is intentionally opt-in: activate it before the first frame. */
  grid.classList.add("carousel-ready");
  const $=s=>stage.querySelector(s);
  const prev=$(".archive-orbital-prev"),next=$(".archive-orbital-next"),play=$(".archive-orbital-play");
  const position=$(".archive-orbital-position"),name=$(".archive-orbital-current");
  const scrub=$(".archive-orbital-scrubber"),progress=$(".archive-orbital-progress"),thumb=$(".archive-orbital-thumb");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const dialog=document.querySelector(".lightbox");
  let cards=all.filter(x=>!x.hidden),count=cards.length,active=0,current=0,target=0,visible=false,hover=false,paused=reduced.matches,drag=null,scrubbing=false,raf=0,timer=0,lastInput=0,wheelAt=0;
  const states=new WeakMap();
  // Track hover against the original hit area; transformed cards must not trigger their own pointerleave.
  const hoverBounds=new WeakMap();
  let hoveredCard=null;
  const clearCardHover=()=>{if(!hoveredCard)return;const state=states.get(hoveredCard);if(state){state.targetTiltX=0;state.targetTiltY=0;state.targetLiftZ=0}hoveredCard.classList.remove("is-hovered");hoverBounds.delete(hoveredCard);hoveredCard=null;hover=false;};
  document.addEventListener("pointermove",e=>{if(e.pointerType!=="mouse"||!hoveredCard)return;const r=hoverBounds.get(hoveredCard);if(!r)return;if(e.clientX<r.left-3||e.clientX>r.right+3||e.clientY<r.top-3||e.clientY>r.bottom+3)clearCardHover();else{const px=(e.clientX-r.left)/r.width-.5,py=(e.clientY-r.top)/r.height-.5,state=states.get(hoveredCard);if(state){state.targetTiltY=px*24;state.targetTiltX=-py*24;state.targetLiftZ=46}hoveredCard.style.setProperty("--sheen-x",((px+.5)*100)+"%");hoveredCard.style.setProperty("--sheen-y",((py+.5)*100)+"%")}});
  window.addEventListener("blur",clearCardHover);
  const label=card=>card.querySelector("figcaption")?.childNodes?.[0]?.textContent?.trim()||"Archive artwork";
  const nearest=(i,center)=>{let d=(i-center)%count;if(d>count/2)d-=count;if(d< -count/2)d+=count;return d};
  const act=()=>{lastInput=performance.now()};
  const update=()=>{
    if(position)position.textContent=count?String(active+1).padStart(2,"0")+" / "+String(count).padStart(2,"0"):"00 / 00";
    if(name)name.textContent=count?label(cards[active]):"No matching artwork";
    if(scrub){scrub.setAttribute("aria-valuemax",String(Math.max(1,count)));scrub.setAttribute("aria-valuenow",String(count?active+1:1))}
    const pct=count>1?active/(count-1)*100:100;
    if(progress)progress.style.width=pct+"%";if(thumb)thumb.style.left=pct+"%";
  };
  const imageReady=new WeakMap();
  const preloadCard=card=>{
    const img=card?.querySelector("img");
    if(!img)return Promise.resolve();
    img.loading="eager";img.decoding="async";img.fetchPriority="high";
    if(img.complete&&img.naturalWidth)return Promise.resolve();
    if(!imageReady.has(img)){
      const ready=(typeof img.decode==="function"?img.decode():new Promise(resolve=>{img.addEventListener("load",resolve,{once:true});img.addEventListener("error",resolve,{once:true})})).catch(()=>{});
      imageReady.set(img,ready);
    }
    return imageReady.get(img);
  };
  const init=card=>{
    const img=card.querySelector("img");
    if(img){img.decoding="async";if(card===all[0])preloadCard(card);}
    const ratio=()=>{if(img?.naturalWidth&&img?.naturalHeight){card.style.setProperty("--item-aspect",img.naturalWidth+" / "+img.naturalHeight);card.style.setProperty("--item-ratio",(img.naturalWidth/img.naturalHeight).toFixed(4))}};
    if(img?.complete)ratio();else img?.addEventListener("load",ratio,{once:true});
    if(!card.querySelector(".orbital-reticles")){const r=document.createElement("span");r.className="orbital-reticles";r.setAttribute("aria-hidden","true");r.innerHTML="<span class=\"reticle reticle-tl\"></span><span class=\"reticle reticle-tr\"></span><span class=\"reticle reticle-bl\"></span><span class=\"reticle reticle-br\"></span>";card.append(r)}
    if(!card.querySelector(".orbital-floor-reflection")){const r=document.createElement("span");r.className="orbital-floor-reflection";r.setAttribute("aria-hidden","true");card.append(r)}
    if(!card.querySelector(".orbital-card-sheen")){const r=document.createElement("span");r.className="orbital-card-sheen";r.setAttribute("aria-hidden","true");card.append(r)}
    states.set(card,{tiltX:0,tiltY:0,liftZ:0,targetTiltX:0,targetTiltY:0,targetLiftZ:0});
    card.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse"&&!(drag&&drag.moving)){clearCardHover();hoveredCard=card;hoverBounds.set(card,card.getBoundingClientRect());card.classList.add("is-hovered");hover=true}});
    /* Intentionally no card pointerleave handler: its 3D transform changes the hit-test box and used to cause hover oscillation. */
  };
  all.forEach(init);
  const setCards=()=>{cards=all.filter(c=>!c.hidden&&!c.classList.contains("is-hidden"));count=cards.length;active=0;current=0;target=0;cards.forEach(c=>{c.style.visibility="";c.style.opacity="";c.style.pointerEvents="";c.removeAttribute("aria-hidden");c.tabIndex=0});grid.classList.add("carousel-ready");update();if(count){cards.forEach((card,i)=>{const s=states.get(card);if(s){s.tiltX=s.tiltY=s.liftZ=s.targetTiltX=s.targetTiltY=s.targetLiftZ=0}if(i<7)preloadCard(card)})}};
  const paint=(t)=>{
    if(visible&&!document.hidden&&count){
      const time=t*.001;let diff=target-current;diff=((diff+count*1.5)%count)-count*.5;
      current=Math.abs(diff)>.0005?current+diff*.068:target;current=((current%count)+count)%count;
      const mobile=innerWidth<=850,radius=mobile?Math.min(540,innerWidth*.82):Math.min(960,Math.max(500,innerWidth*.58));
      const root=getComputedStyle(document.documentElement),depth=Math.max(.6,Math.min(1.5,Number(root.getPropertyValue("--visual-3d-depth"))||1)),rotation=Math.max(.6,Math.min(1.5,Number(root.getPropertyValue("--visual-3d-rotation"))||1));
      let closest=0,min=Infinity;
      cards.forEach((card,i)=>{const s=states.get(card);if(!s)return;s.tiltX+=(s.targetTiltX-s.tiltX)*.08;s.tiltY+=(s.targetTiltY-s.tiltY)*.08;s.liftZ+=(s.targetLiftZ-s.liftZ)*.08;const off=nearest(i,current),abs=Math.abs(off);if(abs<4.6)preloadCard(card);if(abs<min){min=abs;closest=i}const angle=off*(mobile?32:29)*Math.PI/180,boost=Math.max(0,1-abs)*120*depth,x=Math.sin(angle)*radius,z=(Math.cos(angle)-1)*radius*1.24*depth+boost,rot=-angle*180/Math.PI*1.28*rotation,lev=reduced.matches?0:Math.sin(time*2.2+i*1.15)*4.5;
        /* Keep the outgoing and incoming cards rendered throughout the hand-off. */
        if(abs>3.35){card.style.opacity="0";card.style.visibility="hidden";card.style.pointerEvents="none";return}
        card.style.visibility="visible";card.style.pointerEvents=abs<2.5?"auto":"none";card.style.zIndex=String(100-Math.round(abs*15));card.style.willChange=abs<2.6?"transform, opacity":"auto";card.style.opacity=(abs<=1.5?1:Math.max(0,1-(abs-1.5)/1.7)).toFixed(3);
        card.style.transform="translate3d(calc(-50% + "+x.toFixed(1)+"px),calc(-50% + "+lev.toFixed(1)+"px),"+(z+s.liftZ).toFixed(1)+"px) rotateX("+s.tiltX.toFixed(2)+"deg) rotateY("+(rot+s.tiltY).toFixed(2)+"deg)";
        card.classList.toggle("is-carousel-active",abs<.45);card.classList.toggle("is-carousel-near",abs<1.6);card.setAttribute("aria-hidden",String(abs>=.45));card.tabIndex=abs<.45?0:-1;
      });
      if(closest!==active){active=closest;update()}
      const pct=count>1?current/(count-1)*100:100;if(progress)progress.style.width=pct+"%";if(thumb)thumb.style.left=pct+"%";
    }
    if(visible&&!document.hidden)raf=requestAnimationFrame(paint);else raf=0;
  };
  const go=n=>{if(!count)return;clearCardHover();act();target=((Math.round(n)%count)+count)%count;for(let d=-4;d<=4;d++){const i=((target+d)%count+count)%count;preloadCard(cards[i]);}};
  prev?.addEventListener("click",()=>go(target-1));next?.addEventListener("click",()=>go(target+1));
  grid.addEventListener("click",e=>{const card=e.target.closest(".archive-item");if(!card)return;const i=cards.indexOf(card);if(i<0)return;const off=nearest(i,current);if(Math.abs(off)>.45){e.preventDefault();e.stopPropagation();go(current+off)}},true);
  const canPlay=()=>visible&&!document.hidden&&!reduced.matches&&!paused&&!hover&&!scrubbing&&performance.now()-lastInput>6500&&!dialog?.open;
  const syncTimer=()=>{clearInterval(timer);if(!paused&&!reduced.matches)timer=setInterval(()=>{if(canPlay())go(target+1)},3900);if(play){play.hidden=reduced.matches;play.textContent=paused?"PLAY":"PAUSE";play.setAttribute("aria-pressed",String(paused))}};
  play?.addEventListener("click",()=>{paused=!paused;act();syncTimer()});
  grid.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:target,moving:false};act()});
  grid.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moving&&Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)*1.15){drag.moving=true;grid.classList.add("is-dragging");try{grid.setPointerCapture(e.pointerId)}catch(_){}}if(drag.moving){target=drag.start-dx/(innerWidth<=850?210:320);e.preventDefault()}});
  const end=e=>{if(!drag||drag.id!==e.pointerId)return;if(drag.moving)go(Math.round(target));drag=null;grid.classList.remove("is-dragging")};grid.addEventListener("pointerup",end);grid.addEventListener("pointercancel",end);grid.addEventListener("lostpointercapture",end);
  grid.addEventListener("wheel",e=>{if(Math.abs(e.deltaX)<=Math.abs(e.deltaY)*1.15)return;e.preventDefault();if(performance.now()-wheelAt<380)return;wheelAt=performance.now();go(target+Math.sign(e.deltaX))},{passive:false});
  scrub?.addEventListener("pointerdown",e=>{scrubbing=true;const r=scrub.getBoundingClientRect();target=Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*(count-1));scrub.setPointerCapture(e.pointerId);act()});
  scrub?.addEventListener("pointermove",e=>{if(!scrubbing)return;const r=scrub.getBoundingClientRect();target=Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*(count-1))});
  const endScrub=()=>{scrubbing=false;go(target)};scrub?.addEventListener("pointerup",endScrub);scrub?.addEventListener("pointercancel",endScrub);
  scrub?.addEventListener("keydown",e=>{if(e.key==="ArrowRight"){e.preventDefault();go(target+1)}if(e.key==="ArrowLeft"){e.preventDefault();go(target-1)}});
  stage.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse")hover=true});stage.addEventListener("pointerleave",()=>hover=false);
  grid.addEventListener("archivefilterchange",()=>{setCards();syncTimer();if(visible&&!raf)raf=requestAnimationFrame(paint)});
  if("IntersectionObserver"in window){new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);if(visible&&!raf)raf=requestAnimationFrame(paint)} ,{threshold:.12}).observe(stage)}else{visible=true;raf=requestAnimationFrame(paint)}
  reduced.addEventListener?.("change",()=>{paused=reduced.matches;syncTimer()});
  document.addEventListener("visibilitychange",()=>{syncTimer();if(!document.hidden&&visible&&!raf)raf=requestAnimationFrame(paint)});
  setCards();syncTimer();if(!raf&&visible)raf=requestAnimationFrame(paint);
  return true;
  };
  if(!boot()){
    const observer=new MutationObserver(()=>{if(boot())observer.disconnect()});
    observer.observe(grid,{childList:true});
  }
})();