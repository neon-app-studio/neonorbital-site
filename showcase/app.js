(function(){
"use strict";
var RM=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var DPR=Math.min(window.devicePixelRatio||1,1.75);
var CY="34,211,238";
var visible=!document.hidden;
document.addEventListener("visibilitychange",function(){visible=!document.hidden});

/* clock: viewer's own local time */
var ck=document.getElementById("clock");
function tickClock(){var d=new Date();ck.textContent=[d.getHours(),d.getMinutes(),d.getSeconds()].map(function(n){return String(n).padStart(2,"0")}).join(":")}
tickClock();setInterval(tickClock,1000);

/* ticker: duplicate content for seamless loop */
var tk=document.getElementById("ticker");tk.innerHTML+=tk.innerHTML;
Array.prototype.slice.call(tk.children,tk.children.length/2).forEach(function(n){n.setAttribute("aria-hidden","true")});

/* fit canvas */
function fit(c){var r=c.getBoundingClientRect();c.width=Math.max(1,Math.round(r.width*DPR));c.height=Math.max(1,Math.round(r.height*DPR));var x=c.getContext("2d");x.setTransform(DPR,0,0,DPR,0,0);return{x:x,w:r.width,h:r.height}}

/* background code grid */
var bg=document.getElementById("bg"),B,cells=[],CH="01{}/+()<>;:=_".split(""),G=26;
function initBg(){B=fit(bg);cells=[];var cols=Math.ceil(B.w/G),rows=Math.ceil(B.h/G);for(var j=0;j<rows;j++)for(var i=0;i<cols;i++){if(Math.random()<.55)cells.push({x:i*G+8,y:j*G+18,c:CH[(Math.random()*CH.length)|0],a:.035+Math.random()*.05,h:0})}drawBg()}
function drawBg(){var x=B.x;x.clearRect(0,0,B.w,B.h);x.font="12px JetBrains Mono, monospace";for(var k=0;k<cells.length;k++){var c=cells[k];if(c.h>0){x.fillStyle="rgba("+CY+","+(c.a+c.h*.5)+")"}else x.fillStyle="rgba(170,200,210,"+c.a+")";x.fillText(c.c,c.x,c.y)}}
initBg();
var lastBg=0;
function bgLoop(t){if(visible&&t-lastBg>110){lastBg=t;for(var n=0;n<6;n++){var c=cells[(Math.random()*cells.length)|0];if(c){c.c=CH[(Math.random()*CH.length)|0];c.h=1}}for(var k=0;k<cells.length;k++){if(cells[k].h>0)cells[k].h=Math.max(0,cells[k].h-.08)}drawBg()}requestAnimationFrame(bgLoop)}
if(!RM)requestAnimationFrame(bgLoop);

/* text scramble for panel titles */
var GL="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#$%";
function scramble(el){if(RM||el.dataset.done)return;el.dataset.done=1;var fin=el.textContent,f=0,tot=fin.length+14;var id=setInterval(function(){var o="";for(var i=0;i<fin.length;i++){if(i<f-10||fin[i]===" ")o+=fin[i];else o+=GL[(Math.random()*GL.length)|0]}el.textContent=o;if(++f>tot){clearInterval(id);el.textContent=fin}},28)}

/* counters */
function count(el){if(el.dataset.done)return;el.dataset.done=1;var to=+el.dataset.to;if(RM){el.textContent=to;return}var s=performance.now(),d=1400+Math.min(to,400)*2;(function st(t){var p=Math.min(1,(t-s)/d),e=1-Math.pow(1-p,4);el.textContent=Math.round(to*e);if(p<1)requestAnimationFrame(st)})(s)}

/* reveal on view */
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(!e.isIntersecting)return;var el=e.target;io.unobserve(el);var idx=+(el.dataset.i||0);setTimeout(function(){el.classList.add("on");el.querySelectorAll("[data-scramble]").forEach(scramble);el.querySelectorAll(".count").forEach(count);if(el.classList.contains("p-log"))staggerLog(el)},RM?0:idx*110)})},{threshold:.15,rootMargin:"0px 0px -6% 0px"});
document.querySelectorAll(".reveal").forEach(function(el){var sib=el.parentElement.querySelectorAll(".reveal");el.dataset.i=Array.prototype.indexOf.call(sib,el);io.observe(el)});
function staggerLog(el){el.querySelectorAll(".log li").forEach(function(li,i){li.style.transitionDelay=(RM?0:i*90)+"ms"})}

/* boot sequence */
function boot(){
  document.body.classList.remove("boot");
  document.querySelectorAll(".opener [data-scramble]").forEach(scramble);
  document.querySelectorAll(".tag").forEach(function(el,i){el.style.transitionDelay=(RM?0:500+i*120)+"ms"});
}
if(document.fonts&&document.fonts.ready){Promise.race([document.fonts.ready,new Promise(function(r){setTimeout(r,600)})]).then(function(){requestAnimationFrame(boot);initBg()})}else boot();

var intro=document.getElementById("intro");
function startIntro(){
  if(intro.classList.contains("in"))return;
  intro.classList.add("in");
  setTimeout(function(){document.querySelectorAll(".stats .count").forEach(count)},RM?0:400);
  document.querySelectorAll(".node").forEach(function(n,i){n.style.transitionDelay=(RM?0:500+i*90)+"ms";setTimeout(function(){n.style.transitionDelay=""},1400+i*90)});
  setTimeout(drawWires,RM?0:280);
}
if(RM)startIntro();
else{
  var introIO=new IntersectionObserver(function(es){if(!es[0].isIntersecting)return;introIO.unobserve(intro);startIntro()},{threshold:.2,rootMargin:"0px 0px -8% 0px"});
  introIO.observe(intro);
}

/* routing wires */
var svg=document.getElementById("wires"),graph=document.getElementById("graph"),origin=document.getElementById("onode"),nodes=[].slice.call(document.querySelectorAll(".node")),paths=[],packets=[],NS="http://www.w3.org/2000/svg";
function geom(){var g=graph.getBoundingClientRect(),o=origin.getBoundingClientRect(),narrow=window.innerWidth<=640;svg.setAttribute("viewBox","0 0 "+g.width+" "+g.height);
  var sx,sy;if(narrow){sx=o.left-g.left+26;sy=o.bottom-g.top}else{sx=o.right-g.left;sy=o.top-g.top+o.height/2}
  return nodes.map(function(n){var r=n.getBoundingClientRect(),ex=r.left-g.left,ey=r.top-g.top+r.height/2,d;
    if(narrow){d="M"+sx+","+sy+" C"+sx+","+(sy+(ey-sy)*.85)+" "+(sx+(ex-sx)*.2)+","+ey+" "+ex+","+ey}
    else{var mx=(ex-sx);d="M"+sx+","+sy+" C"+(sx+mx*.55)+","+sy+" "+(sx+mx*.45)+","+ey+" "+ex+","+ey}
    return d})}
function drawWires(){svg.innerHTML="";paths=[];packets=[];var ds=geom();ds.forEach(function(d,i){var p=document.createElementNS(NS,"path");p.setAttribute("d",d);if(nodes[i].classList.contains("soon"))p.classList.add("soon");svg.appendChild(p);var L=p.getTotalLength();if(!RM&&!p.classList.contains("soon")){p.style.strokeDasharray=L;p.style.strokeDashoffset=L;p.getBoundingClientRect();p.style.transition="stroke-dashoffset 1.1s cubic-bezier(.6,.05,.3,1) "+(i*.12)+"s";requestAnimationFrame(function(){p.style.strokeDashoffset=0});setTimeout(function(){p.style.strokeDasharray="";p.style.transition=""},1400+i*120)}paths.push({el:p,L:L,soon:p.classList.contains("soon")})});
  if(!RM)paths.forEach(function(p,i){if(p.soon)return;for(var k=0;k<2;k++){var c=document.createElementNS(NS,"circle");c.setAttribute("r",2.2);c.style.opacity=0;svg.appendChild(c);packets.push({c:c,p:p,o:Math.random(),v:.00018+Math.random()*.00012,delay:1500+i*120})}})}
var t0=performance.now();
function pkLoop(t){if(visible&&packets.length){for(var i=0;i<packets.length;i++){var k=packets[i];if(t-t0<k.delay)continue;k.o=(k.o+k.v*16)%1;var pt=k.p.el.getPointAtLength(k.o*k.p.L);k.c.setAttribute("cx",pt.x);k.c.setAttribute("cy",pt.y);k.c.style.opacity=Math.sin(k.o*Math.PI).toFixed(2)}}requestAnimationFrame(pkLoop)}
if(!RM)requestAnimationFrame(pkLoop);
nodes.forEach(function(n,i){function on(){paths[i]&&paths[i].el.classList.add("hot");n.classList.add("hot")}function off(){paths[i]&&paths[i].el.classList.remove("hot");n.classList.remove("hot")}n.addEventListener("mouseenter",on);n.addEventListener("mouseleave",off);n.addEventListener("focus",on);n.addEventListener("blur",off)});
var rz;window.addEventListener("resize",function(){clearTimeout(rz);rz=setTimeout(function(){initBg();drawWires();sizeAll()},150)});
/* idle highlight cycle when nobody hovers */
var cyc=0;if(!RM)setInterval(function(){if(!visible||document.querySelector(".node:hover,.node:focus"))return;nodes.forEach(function(n,i){n.classList.remove("hot");paths[i]&&paths[i].el.classList.remove("hot")});var i=cyc++%4;nodes[i].classList.add("hot");paths[i]&&paths[i].el.classList.add("hot")},2400);

/* lazy animated canvases, only run when on screen */
function Live(el,draw){var s={el:el,on:false,draw:draw,C:null};var o=new IntersectionObserver(function(es){s.on=es[0].isIntersecting});o.observe(el);s.size=function(){s.C=fit(el)};s.size();return s}
var lives=[];
function sizeAll(){lives.forEach(function(l){l.size()})}

/* Hear & Find waveform (decorative) */
var wave=document.getElementById("wave");
lives.push(Live(wave,function(C,t){var x=C.x,w=C.w,h=C.h;x.clearRect(0,0,w,h);var bars=Math.floor(w/5),env=Math.max(0,Math.sin(t*.0012));for(var i=0;i<bars;i++){var u=i/bars,a=(Math.sin(u*22+t*.006)*.5+.5)*(Math.sin(u*7-t*.002)*.5+.5)*Math.sin(u*Math.PI);var bh=4+a*(h-12)*(.25+.75*env);x.fillStyle="rgba("+CY+","+(.35+a*.65)+")";x.fillRect(i*5,(h-bh)/2,2,bh)}}));
var steps=[].slice.call(document.querySelectorAll("#steps li")),si=0;if(!RM)setInterval(function(){if(!visible)return;steps.forEach(function(s){s.classList.remove("on")});si=(si+1)%3;steps[si].classList.add("on")},1500);

/* Music: release timeline. Real months: Feb 2, Mar 1, Jun 2, Jul 2, Aug 1 */
var spec=document.getElementById("spec");var REL=[[0,2],[1,1],[4,2],[5,2],[6,1]];
lives.push(Live(spec,function(C,t){var x=C.x,w=C.w,h=C.h;x.clearRect(0,0,w,h);var n=Math.floor(w/4);for(var i=0;i<n;i++){var u=i/n;var a=(Math.sin(u*40+t*.004)*.5+.5)*(Math.sin(u*9-t*.0017)*.5+.5);var bh=2+a*(h*.42);x.fillStyle="rgba("+CY+",.22)";x.fillRect(i*4,h-bh,2,bh)}
  REL.forEach(function(r){var px=8+r[0]/6*(w-16);for(var k=0;k<r[1];k++){var y=h-26-k*26;var pul=.5+.5*Math.sin(t*.004+r[0]);x.strokeStyle="rgba(255,79,176,.9)";x.lineWidth=1;x.beginPath();x.moveTo(px,h);x.lineTo(px,y);x.stroke();x.fillStyle="#ff4fb0";x.shadowColor="#ff4fb0";x.shadowBlur=6+pul*8;x.beginPath();x.arc(px,y,4,0,7);x.fill();x.shadowBlur=0}})}));

/* Orbit particle field: two-arm spiral + disk + halo, denser, adaptive */
var orb=document.getElementById("orbit"),P=[],tagPts=[],orbFade=RM?1:0,orbT0=performance.now(),slow=0,cxN=.58,cyN=.48;
function readTags(){var r=orb.getBoundingClientRect();tagPts=[].map.call(document.querySelectorAll(".tag"),function(e){var b=e.getBoundingClientRect();return[(b.left+b.width/2-r.left)/r.width,(b.top+b.height/2-r.top)/r.height]})}
function gauss(){return (Math.random()+Math.random()+Math.random()-1.5)*0.8}
function seedOrbit(){
  P=[];
  var narrow=window.innerWidth<700;
  var N=narrow?2000:7000;
  for(var i=0;i<N;i++){
    var kind=Math.random(),r,a,tilt,s,z,sz;
    if(kind<.62){
      var arm=Math.random()<.5?0:Math.PI;
      var t=.08+Math.pow(Math.random(),.7)*1.05;
      r=t; a=arm+t*3.15+gauss()*(.07+.08*(1-t));
      tilt=gauss()*.07; z=.25+Math.random()*.75;
    }else if(kind<.86){
      r=.12+Math.random()*.5; a=Math.random()*6.283; tilt=gauss()*.12; z=Math.random();
    }else if(kind<.96){
      r=.04+Math.random()*.14; a=Math.random()*6.283; tilt=gauss()*.2; z=.6+Math.random()*.4;
    }else{
      r=.42+Math.random()*.22; a=Math.random()*6.283; tilt=gauss()*.28; z=Math.random()*.5;
    }
    s=(.000045+Math.random()*.0001)*(r<.2?2.2:r<.35?1.4:1);
    if(Math.random()<.5)s=-s;
    sz=r<.16?(1.6+z*1.6):(z>.88?2.2:z>.6?1.4:1);
    P.push({r:r,a:a,s:s,z:z,tilt:tilt,sz:sz});
  }
}
function fitOrbit(){
  var r=orb.getBoundingClientRect();
  var dpr=window.innerWidth<700?Math.min(window.devicePixelRatio||1,1.25):DPR;
  orb.width=Math.max(1,Math.round(r.width*dpr));
  orb.height=Math.max(1,Math.round(r.height*dpr));
  var x=orb.getContext("2d");
  x.setTransform(dpr,0,0,dpr,0,0);
  return{x:x,w:r.width,h:r.height};
}
var orbC=null;
function sizeOrbit(){orbC=fitOrbit();readTags();}
function drawOrbit(C,t){
  if(!C)return;
  var x=C.x,w=C.w,h=C.h;
  var cx=w*(window.innerWidth<1000?.5:cxN),cy=h*cyN;
  var S=Math.min(w,h)*(.92);
  if(!RM)orbFade=Math.min(1,(t-orbT0)/1400);
  var F=orbFade;
  x.clearRect(0,0,w,h);
  var g=x.createRadialGradient(cx,cy,0,cx,cy,S*.34);
  g.addColorStop(0,"rgba("+CY+","+(.28*F)+")");
  g.addColorStop(.45,"rgba("+CY+","+(.08*F)+")");
  g.addColorStop(1,"rgba("+CY+",0)");
  x.fillStyle=g;x.fillRect(0,0,w,h);
  x.globalCompositeOperation="lighter";
  x.strokeStyle="rgba("+CY+","+(.13*F)+")";x.lineWidth=1;
  [0.16,0.3,0.44,0.58].forEach(function(r,i){x.beginPath();x.ellipse(cx,cy,r*S,r*S*(.36+i*.01),-.2,0,7);x.stroke()});
  tagPts.forEach(function(q,i){
    var px=q[0]*w,py=q[1]*h;
    x.strokeStyle="rgba("+CY+","+(.22*F)+")";x.setLineDash([2,4]);
    x.beginPath();x.moveTo(px,py);x.lineTo(cx+(px-cx)*.28,cy+(py-cy)*.28);x.stroke();x.setLineDash([]);
    if(!RM){var k=(t*.00022+i*.17)%1;x.fillStyle="rgba("+CY+","+(.9*F)+")";x.fillRect(px+(cx-px)*.72*k-1,py+(cy-py)*.72*k-1,2.5,2.5)}
  });
  var rot=-.2, n=P.length;
  for(var i=0;i<n;i++){
    var p=P[i],a=p.a+(RM?0:t*p.s);
    var ex=Math.cos(a)*p.r*S, ey=Math.sin(a)*p.r*S*(.36+p.tilt);
    var rx=ex*Math.cos(rot)-ey*Math.sin(rot), ry=ex*Math.sin(rot)+ey*Math.cos(rot);
    var front=Math.sin(a)>.05;
    var al=((front?.55:.16)+p.z*.38)*F;
    if(al<.03)continue;
    var sz=front?p.sz:(p.sz*.7);
    x.fillStyle=p.z>.96?"rgba(255,255,255,"+al+")":"rgba("+CY+","+al+")";
    x.fillRect(cx+rx,cy+ry,sz,sz);
  }
  x.globalCompositeOperation="source-over";
}
sizeOrbit();seedOrbit();
var orbL=Live(orb,function(C,t){drawOrbit(orbC,t)});
orbL.size=function(){sizeOrbit();orbL.C=orbC};
orbL.C=orbC;
lives.push(orbL);
window.addEventListener("resize",function(){setTimeout(function(){sizeOrbit();seedOrbit()},200)});
var lastF=performance.now(),bad=0;
function liveLoop(t){
  if(visible){
    var dt=t-lastF;lastF=t;
    if(dt>22){if(++bad>18 && P.length>1200){P.length=Math.floor(P.length*.75);bad=0}}
    else if(dt<18)bad=Math.max(0,bad-1);
    for(var i=0;i<lives.length;i++){var l=lives[i];if(l.on||RM)l.draw(l.C,RM?2400:t)}
  }
  if(!RM)requestAnimationFrame(liveLoop)
}
if(RM){setTimeout(function(){lives.forEach(function(l){l.draw(l.C,2400)})},50)}else requestAnimationFrame(liveLoop);

/* listing tape auto scroll */
var tape=document.getElementById("tape");if(!RM){tape.innerHTML+=tape.innerHTML;[].slice.call(tape.children,tape.children.length/2).forEach(function(li){li.setAttribute("aria-hidden","true");li.querySelector("a").tabIndex=-1});var ty=0,hover=false;tape.addEventListener("mouseenter",function(){hover=true});tape.addEventListener("mouseleave",function(){hover=false});(function tl(){if(visible&&!hover){ty+=.25;var half=tape.scrollHeight/2;if(ty>=half)ty-=half;tape.style.transform="translateY("+(-ty)+"px)"}requestAnimationFrame(tl)})()}
})();

/* Listen modal */
(function(){
  var root=document.getElementById("listen");
  if(!root)return;
  var panel=root.querySelector(".listen-panel");
  var closer=root.querySelector(".listen-x");
  var lastFocus=null, lockY=0;
  function songs(){return root.querySelectorAll(".listen-song")}
  function openListen(id){
    lastFocus=document.activeElement;
    lockY=window.scrollY||window.pageYOffset||0;
    root.hidden=false;
    document.documentElement.classList.add("listen-open");
    document.body.classList.add("listen-open");
    document.body.style.top="-"+lockY+"px";
    songs().forEach(function(el){el.classList.toggle("is-on",!!id && el.id==="song-"+id)});
    if(id){
      var el=document.getElementById("song-"+id);
      if(el) requestAnimationFrame(function(){
        var bar=root.querySelector(".listen-bar");
        var pad=(bar?bar.getBoundingClientRect().height:0)+8;
        var y=el.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop - pad;
        panel.scrollTop=Math.max(0,y);
      });
    }else{
      panel.scrollTop=0;
    }
    (closer||panel).focus({preventScroll:true});
  }
  function closeListen(){
    if(root.hidden)return;
    root.hidden=true;
    document.documentElement.classList.remove("listen-open");
    document.body.classList.remove("listen-open");
    document.body.style.top="";
    window.scrollTo(0, lockY);
    requestAnimationFrame(function(){ window.scrollTo(0, lockY); });
    if(location.hash==="#listen") history.replaceState(null,"",location.pathname+location.search);
    if(lastFocus && lastFocus.focus) lastFocus.focus({preventScroll:true});
  }
  document.querySelectorAll("[data-listen]").forEach(function(el){
    el.addEventListener("pointerdown",function(){ lockY=window.scrollY||window.pageYOffset||0; }, {passive:true});
    el.addEventListener("click",function(e){
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;
      e.preventDefault();
      e.stopPropagation();
      openListen(el.getAttribute("data-song")||"");
      if(history.replaceState) history.replaceState(null,"","#listen");
    });
  });
  root.querySelectorAll("[data-close]").forEach(function(el){
    el.addEventListener("click",function(e){e.preventDefault();closeListen()});
  });
  document.addEventListener("keydown",function(e){
    if(root.hidden)return;
    if(e.key==="Escape"){e.preventDefault();closeListen();return}
    if(e.key!=="Tab")return;
    var f=[].filter.call(panel.querySelectorAll('a,button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'),function(n){return !n.disabled && n.offsetParent!==null});
    if(!f.length)return;
    var first=f[0],last=f[f.length-1];
    if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus()}
    else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus()}
  });
  if(location.hash==="#listen") openListen();
})();
