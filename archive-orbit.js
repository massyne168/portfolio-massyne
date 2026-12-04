/* MASSYNE — Archive 3D orbital session. Uses the same orbital geometry,
   card physics, reticles, sheen and interaction model as WORK. */
(() => {
  "use strict";
  const section = document.getElementById("archive");
  const grid = section?.querySelector(".archive-grid");
  if (!section || !grid) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const all = [...grid.querySelectorAll(":scope > .archive-item")];
  if (!all.length) return;

  const controls = document.createElement("div");
  controls.className = "archive-orbit-controls";
  controls.innerHTML = '<button type="button" data-orbit-prev aria-label="Previous artwork">←</button><span data-orbit-count aria-live="polite"></span><button type="button" data-orbit-next aria-label="Next artwork">→</button>';
  grid.before(controls);
  const prev = controls.querySelector("[data-orbit-prev]");
  const next = controls.querySelector("[data-orbit-next]");
  const countLabel = controls.querySelector("[data-orbit-count]");

  let cards = [], count = 0, position = 0, target = 0, visible = false;
  let raf = 0, timer = 0, drag = null, suppressClickUntil = 0, hovering = false;
  const states = new WeakMap();
  const activeSession = () => window.MASSYNE_SESSIONS
    ? window.MASSYNE_SESSIONS.isActive("archive")
    : !document.hidden && !section.hidden;
  const nearest = (index, center) => {
    let delta = (index - center) % count;
    if (delta > count / 2) delta -= count;
    if (delta < -count / 2) delta += count;
    return delta;
  };
  const initCard = card => {
    if (!card.querySelector(".orbital-reticles")) {
      const reticles = document.createElement("div");
      reticles.className = "orbital-reticles";
      reticles.setAttribute("aria-hidden","true");
      reticles.innerHTML = '<span class="reticle reticle-tl"></span><span class="reticle reticle-tr"></span><span class="reticle reticle-bl"></span><span class="reticle reticle-br"></span>';
      card.append(reticles);
    }
    if (!card.querySelector(".orbital-floor-reflection")) {
      const floor = document.createElement("div"); floor.className="orbital-floor-reflection"; floor.setAttribute("aria-hidden","true"); card.append(floor);
    }
    if (!card.querySelector(".orbital-card-sheen")) {
      const sheen = document.createElement("div"); sheen.className="orbital-card-sheen"; sheen.setAttribute("aria-hidden","true"); card.append(sheen);
    }
    states.set(card,{x:0,y:0,z:0,tx:0,ty:0,tz:0});
    card.addEventListener("pointermove",event=>{
      if(event.pointerType!=="mouse")return;
      const rect=card.getBoundingClientRect(); if(!rect.width||!rect.height)return;
      const px=(event.clientX-rect.left)/rect.width-.5, py=(event.clientY-rect.top)/rect.height-.5;
      const state=states.get(card); state.ty=px*24;state.tx=-py*24;state.tz=46;
      card.style.setProperty("--sheen-x",((px+.5)*100).toFixed(1)+"%");
      card.style.setProperty("--sheen-y",((py+.5)*100).toFixed(1)+"%");
    });
    card.addEventListener("pointerenter",event=>{if(event.pointerType==="mouse"){hovering=true;card.classList.add("is-hovered")}});
    card.addEventListener("pointerleave",()=>{hovering=false;const s=states.get(card);if(s){s.tx=0;s.ty=0;s.tz=0;}card.classList.remove("is-hovered")});
  };
  all.forEach(initCard);
  const refresh = () => {
    cards=all.filter(card=>!card.hidden&&!card.classList.contains("is-hidden"));
    count=cards.length; position=Math.min(position,Math.max(0,count-1));target=position;
    all.forEach(card=>{if(!cards.includes(card)){card.style.cssText += "";card.removeAttribute("aria-hidden");card.style.transform="";card.style.opacity="";card.style.visibility="";card.style.pointerEvents="";}});
    countLabel.textContent=count?String(position+1).padStart(2,"0")+" / "+String(count).padStart(2,"0")+" WORKS":"NO WORKS";
    prev.disabled=next.disabled=count<2;
    if(!count){stop();return;}
    schedule();
  };
  const render = time => {
    raf=0;
    if(!activeSession()||!visible||document.hidden||!count)return;
    const t=time*.001;
    let diff=target-position; diff=((diff+count*1.5)%count)-count*.5;
    position+=Math.abs(diff)>.0005?diff*.068:diff;
    position=(position%count+count)%count;
    const mobile=innerWidth<=850;
    const radius=mobile?Math.min(540,innerWidth*.82):Math.min(960,Math.max(500,innerWidth*.58));
    const step=mobile?32:29;
    let closest=0,min=Infinity;
    cards.forEach((card,index)=>{
      const s=states.get(card); if(!s)return;
      s.x+=(s.tx-s.x)*.08;s.y+=(s.ty-s.y)*.08;s.z+=(s.tz-s.z)*.08;
      const offset=nearest(index,position),abs=Math.abs(offset);
      if(abs<min){min=abs;closest=index;}
      if(abs>3.35){card.style.opacity="0";card.style.visibility="hidden";card.style.pointerEvents="none";return;}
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
    });
    countLabel.textContent=count?String(closest+1).padStart(2,"0")+" / "+String(count).padStart(2,"0")+" WORKS":"NO WORKS";
    if(!motion.matches&&!hovering&&!drag&&count>1&&activeSession()&&performance.now()-(window.__massyneArchiveInteraction||0)>7000&& !section.querySelector(".lightbox[open]")) {
      // Autoplay is timer-driven; this condition only leaves the render loop visual.
    }
    if(Math.abs(diff)>.001||!motion.matches) schedule();
  };
  const schedule=()=>{if(!raf&&visible&&activeSession()&&!document.hidden)raf=requestAnimationFrame(render)};
  const stop=()=>{if(raf)cancelAnimationFrame(raf);raf=0;if(timer){clearInterval(timer);timer=0;}};
  const go=value=>{if(!count)return;target=(value%count+count)%count;window.__massyneArchiveInteraction=performance.now();schedule();};
  const syncTimer=()=>{if(timer)clearInterval(timer);timer=0;if(visible&&activeSession()&&!document.hidden&&!motion.matches&&count>1)timer=setInterval(()=>{if(!hovering&&!drag&&performance.now()-(window.__massyneArchiveInteraction||0)>7000&&!grid.contains(document.activeElement))go(target+1)},3900)};
  prev.addEventListener("click",()=>go(target-1));next.addEventListener("click",()=>go(target+1));
  grid.addEventListener("keydown",event=>{if(event.key==="ArrowRight"||event.key==="ArrowLeft"){event.preventDefault();go(target+(event.key==="ArrowRight"?1:-1))}});
  grid.addEventListener("click",event=>{if(performance.now()<suppressClickUntil){event.preventDefault();event.stopImmediatePropagation();return;}const card=event.target.closest(".archive-item"),index=cards.indexOf(card);if(index>=0&&Math.abs(nearest(index,position))>.45){event.preventDefault();event.stopImmediatePropagation();go(index)}},true);
  grid.addEventListener("pointerdown",event=>{if(event.button!==0||event.target.closest("a,button"))return;drag={id:event.pointerId,x:event.clientX,y:event.clientY,dx:0,moving:false,start:target};});
  grid.addEventListener("pointermove",event=>{if(!drag||drag.id!==event.pointerId)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;if(!drag.moving&&Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)*1.15){drag.moving=true;grid.classList.add("is-dragging");try{grid.setPointerCapture(event.pointerId)}catch{}}if(drag.moving){drag.dx=dx;target=drag.start-dx/(innerWidth<=850?210:320);schedule();if(event.cancelable)event.preventDefault()}});
  const finish=event=>{if(!drag||drag.id!==event.pointerId)return;const old=drag;drag=null;grid.classList.remove("is-dragging");if(old.moving){suppressClickUntil=performance.now()+350;go(Math.round(target)+(Math.abs(old.dx)>40?(old.dx<0?1:-1):0))}try{if(grid.hasPointerCapture(event.pointerId))grid.releasePointerCapture(event.pointerId)}catch{}};
  grid.addEventListener("pointerup",finish);grid.addEventListener("pointercancel",finish);grid.addEventListener("lostpointercapture",finish);
  grid.addEventListener("wheel",event=>{if(Math.abs(event.deltaX)<=Math.abs(event.deltaY)*1.15)return;event.preventDefault();go(target+Math.sign(event.deltaX))},{passive:false});
  grid.addEventListener("archivefilterchange",refresh);
  document.addEventListener("massyne:sessionchange",event=>{if(event.detail.key==="archive"){schedule();syncTimer()}else stop()});
  document.addEventListener("massyne:sessionvisibility",event=>{if(event.detail.hidden)stop();else if(activeSession()){schedule();syncTimer()}});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();else{schedule();syncTimer()}});
  motion.addEventListener("change",()=>{if(motion.matches)stop();else{schedule();syncTimer()}});
  window.addEventListener("resize",schedule,{passive:true});
  if("IntersectionObserver"in window)new IntersectionObserver(entries=>{visible=entries.some(entry=>entry.isIntersecting);if(visible){schedule();syncTimer()}else stop()},{threshold:.15}).observe(grid);else visible=true;
  refresh();
  if(activeSession()){schedule();syncTimer()}
})();
