/* Case study reels and clips. Clips play while on screen; with reduced motion, or if the browser blocks autoplay, they wait for the play button. */
(function(){
  var rm=matchMedia("(prefers-reduced-motion: reduce)");
  document.querySelectorAll("[data-reel]").forEach(function(band){
    var reel=band.querySelector(".reel"),bs=band.querySelectorAll("[data-dir]");
    function step(n){var f=reel.querySelector("figure");reel.scrollBy({left:n*(f.offsetWidth+16),behavior:rm.matches?"auto":"smooth"});}
    function upd(){var max=reel.scrollWidth-reel.clientWidth-2;bs.forEach(function(b){b.disabled=+b.dataset.dir<0?reel.scrollLeft<=2:reel.scrollLeft>=max;});}
    bs.forEach(function(b){b.addEventListener("click",function(){step(+b.dataset.dir);});});
    reel.addEventListener("keydown",function(e){if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();step(e.key==="ArrowRight"?1:-1);}});
    reel.addEventListener("scroll",function(){requestAnimationFrame(upd);},{passive:true});addEventListener("resize",upd);upd();
  });
  document.querySelectorAll("[data-clips]").forEach(function(box){
    var btn=box.querySelector("[data-motion]"),vs=[].slice.call(box.querySelectorAll("video")),on=!rm.matches,seen=new Map();
    if(!btn||!vs.length)return;
    function show(){btn.classList.toggle("is-paused",!on);btn.setAttribute("aria-label",on?"Pause clips":"Play clips");}
    function sync(){vs.forEach(function(v){
      if(on&&seen.get(v)&&!document.hidden){v.muted=true;var p=v.play();if(p&&p.catch)p.catch(function(e){if(e&&e.name==="NotAllowedError"){on=false;show();}});}
      else if(!v.paused)v.pause();});show();}
    btn.hidden=false;btn.addEventListener("click",function(){on=!on;sync();});
    var io=new IntersectionObserver(function(es){es.forEach(function(e){seen.set(e.target,e.isIntersecting);});sync();},{threshold:.25});
    vs.forEach(function(v){io.observe(v);});
    document.addEventListener("visibilitychange",sync);show();
  });
})();
