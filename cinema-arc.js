/* MASSYNE Cinema Arc — dynamic presentation for Studio-managed Archive.
 * HorizonX reference: https://horizonx.so/tools/cinema-arc-carousel
 * Existing #archive .archive-grid and its data remain the single source of truth.
 */
(() => {
  "use strict";
  const grid = document.querySelector("#archive .archive-grid");
  if (!grid || grid.dataset.cinemaArcReady) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const stage = document.createElement("div");
  stage.className = "cinema-arc-stage";
  stage.setAttribute("role", "region");
  stage.setAttribute("aria-roledescription", "carousel");
  stage.setAttribute("aria-label", "Archive projects. Use arrow keys or controls to explore.");
  grid.before(stage); stage.append(grid); grid.classList.add("cinema-arc-track");
  grid.dataset.cinemaArcReady = "true"; grid.tabIndex = 0;
  const controls = document.createElement("div");
  controls.className = "cinema-arc-controls";
  controls.innerHTML = '<button type="button" aria-label="Previous project" class="arc-prev">←</button><div class="arc-status"><span>MASSYNE / ARCHIVE</span><strong role="status" aria-live="polite"></strong><small>DRAG / SWIPE TO EXPLORE</small></div><button type="button" aria-label="Next project" class="arc-next">→</button>';
  stage.after(controls);
  const prev=controls.querySelector(".arc-prev"), next=controls.querySelector(".arc-next"), status=controls.querySelector("strong");
  let cards=[], index=0, drag=null, offset=0, suppress=0, raf=0, wheelAt=0;
  const mod=(n,len)=>len?(n%len+len)%len:0;
  const step=()=>Math.min(stage.clientWidth*.34,440)*1.12;
  function render(){
    raf=0;
    if(!cards.length){status.textContent="NO PROJECTS";prev.disabled=next.disabled=true;return;}
    const mobile=stage.clientWidth<=650, spacing=mobile?Math.min(stage.clientWidth*.78,330)*1.12:step(), half=cards.length/2;
    cards.forEach((card,i)=>{
      let d=i-index-offset; if(d>half)d-=cards.length;if(d< -half)d+=cards.length;
      const a=Math.abs(d),active=i===index,out=a>(mobile?1.55:2.15),side=Math.sign(d);
      card.style.setProperty("--arc-x",d*spacing+"px");
      card.style.setProperty("--arc-y",(a*a*11.5+(active?-8:0))+"px");
      card.style.setProperty("--arc-z",(active?34:-Math.min(a,3)*42)+"px");
      card.style.setProperty("--arc-scale",active?"1":".82");
      card.style.setProperty("--arc-tilt",(active?0:-side*Math.min(a,2)*9)+"deg");
      card.style.setProperty("--arc-opacity",out?"0":String(Math.max(.55,1-a*.12)));
      card.style.zIndex=String(100-Math.round(a*10));
      card.classList.toggle("is-arc-active",active);card.classList.toggle("is-arc-away",out);
      card.inert=out||!active;card.tabIndex=active?0:-1;card.setAttribute("aria-hidden",String(!active));
      const img=card.querySelector("img");if(img)img.loading=a<=1.1?"eager":"lazy";
    });
    status.textContent=String(index+1).padStart(2,"0")+" / "+String(cards.length).padStart(2,"0")+" WORKS";
    prev.disabled=next.disabled=cards.length<2;
  }
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(render)};
  const go=n=>{if(!cards.length)return;index=mod(n,cards.length);offset=0;render()};
  function refresh(){
    grid.querySelectorAll(".archive-item").forEach(c=>{c.inert=false;c.removeAttribute("aria-hidden");c.classList.remove("is-arc-active","is-arc-away")});
    cards=[...grid.querySelectorAll(".archive-item")].filter(c=>!c.hidden&&!c.classList.contains("is-hidden"));
    index=mod(index,cards.length);drag=null;offset=0;grid.classList.remove("is-arc-dragging");render();
  }
  prev.addEventListener("click",()=>go(index-1));next.addEventListener("click",()=>go(index+1));
  grid.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();go(index+(e.key==="ArrowRight"?1:-1))}else if(e.key==="Home"||e.key==="End"){e.preventDefault();go(e.key==="Home"?0:cards.length-1)}});
  grid.addEventListener("click",e=>{if(performance.now()<suppress){e.preventDefault();e.stopImmediatePropagation();return}const card=e.target.closest(".archive-item"),i=cards.indexOf(card);if(i>=0&&i!==index){e.preventDefault();e.stopImmediatePropagation();go(i)}},true);
  grid.addEventListener("pointerdown",e=>{if(e.button!==0||e.target.closest("a,button"))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,moving:false}});
  grid.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moving&&Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.15){drag.moving=true;grid.classList.add("is-arc-dragging");try{grid.setPointerCapture(e.pointerId)}catch(_){}}if(!drag.moving)return;drag.dx=dx;offset=reduced.matches?0:-dx/Math.max(180,step());schedule()});
  const finish=(e,cancel=false)=>{if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;grid.classList.remove("is-arc-dragging");offset=0;if(d.moving){suppress=performance.now()+320;go(index+(!cancel&&Math.abs(d.dx)>36?(d.dx<0?1:-1):0))}else schedule();try{if(grid.hasPointerCapture(e.pointerId))grid.releasePointerCapture(e.pointerId)}catch(_){}};
  grid.addEventListener("pointerup",e=>finish(e));grid.addEventListener("pointercancel",e=>finish(e,true));grid.addEventListener("lostpointercapture",e=>finish(e,true));
  grid.addEventListener("wheel",e=>{const horizontal=Math.abs(e.deltaX)>Math.abs(e.deltaY)*1.1;if(!horizontal&&!e.shiftKey)return;e.preventDefault();const now=performance.now();if(now-wheelAt<360)return;wheelAt=now;go(index+Math.sign(horizontal?e.deltaX:e.deltaY))},{passive:false});
  grid.addEventListener("archivefilterchange",refresh);addEventListener("resize",schedule,{passive:true});reduced.addEventListener?.("change",schedule);refresh();
})();
