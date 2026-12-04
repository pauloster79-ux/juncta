(function(){
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* analytics: only on the real domain, never in previews */
  var GA = 'G-LN5VW2ZQX0';
  if(/(^|\.)juncta\.ai$/.test(location.hostname)){
    var g = document.createElement('script'); g.async = true; g.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA; document.head.appendChild(g);
    window.dataLayer = window.dataLayer || []; window.gtag = function(){ dataLayer.push(arguments); };
    gtag('js', new Date()); gtag('config', GA);
  }

  /* header */
  var top = document.querySelector('.top');
  if(top){ var onS = function(){ top.classList.toggle('scrolled', window.scrollY > 10); }; window.addEventListener('scroll', onS, {passive:true}); onS(); }
  var mb = document.querySelector('.menu-btn'), nav = document.getElementById('nav');
  if(mb && nav){
    mb.addEventListener('click', function(){ var o = nav.classList.toggle('open'); mb.setAttribute('aria-expanded', String(o)); mb.textContent = o ? 'Close' : 'Menu'; });
    document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && nav.classList.contains('open')){ nav.classList.remove('open'); mb.setAttribute('aria-expanded','false'); mb.textContent = 'Menu'; } });
  }

  /* film slot: shows the film once media/first-film.mp4 is set in data-src.
     Until then it stays hidden on the live site, and shows a marked slot in previews (?slots). */
  [].slice.call(document.querySelectorAll('[data-film]')).forEach(function(sec){
    var src = sec.getAttribute('data-film'), frame = sec.querySelector('.frame');
    if(src){
      var v = document.createElement('video');
      v.src = src; v.controls = true; v.playsInline = true; v.preload = 'metadata';
      var poster = sec.getAttribute('data-poster'); if(poster) v.poster = poster;
      frame.innerHTML = ''; frame.appendChild(v); sec.hidden = false;
    } else if(/[?&]slots\b/.test(location.search) || !/(^|\.)juncta\.ai$/.test(location.hostname)){
      sec.hidden = false;
    }
  });

  /* conversation scenes play in when they scroll into view */
  var scenes = [].slice.call(document.querySelectorAll('.scene[data-play]'));
  if(!reduce && 'IntersectionObserver' in window){
    scenes.forEach(function(s){ s.classList.add('anim'); });
    var io = new IntersectionObserver(function(es){
      es.forEach(function(e){
        if(!e.isIntersecting) return;
        io.unobserve(e.target);
        var ms = [].slice.call(e.target.querySelectorAll('.msg'));
        ms.forEach(function(m, i){ setTimeout(function(){ m.classList.add('on'); }, 250 + i * 900); });
      });
    }, {threshold:.3});
    scenes.forEach(function(s){ io.observe(s); });
  }

  /* trial / contact form */
  var form = document.getElementById('start-form');
  if(form){
    var st = document.getElementById('form-status');
    var who = new URLSearchParams(location.search).get('for');
    if(who && form.elements.lane){ form.elements.lane.value = who === 'pm' ? 'Project manager' : (who === 'pmo' || who === 'team') ? 'PMO' : 'Client projects'; }
    form.addEventListener('submit', function(e){
      e.preventDefault();
      st.className = 'status'; st.textContent = 'Sending…';
      fetch(form.action, {method:'POST', headers:{'Accept':'application/json'}, body:new FormData(form)})
        .then(function(r){ return r.json().then(function(j){ return {ok:r.ok && j.success !== false, j:j}; }); })
        .then(function(res){
          if(res.ok){ form.reset(); st.className = 'status ok'; st.textContent = 'Thanks. We’ll set up your Juncta and email your invite, usually within one working day.'; if(window.gtag) gtag('event','generate_lead'); }
          else { throw new Error(); }
        })
        .catch(function(){ st.className = 'status err'; st.textContent = 'That didn’t send. Please try again in a moment.'; });
    });
  }

  /* the mind: a turning sphere of project knowledge (project managers page) */
  var cv = document.getElementById('mind'); if(!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d'), plain = cv.hasAttribute('data-plain');
  var WORDS = ['deliverable','risk','milestone','dependency','approval','budget','sponsor','tolerance','stage'];
  var SRC = [['Plans','d'],['Budgets','d'],['Contracts','d'],['Method','p'],['Approvals','p'],['Calls','c'],['Documents','c'],['People','c']];
  if(plain){ WORDS=[]; SRC=[['People','c'],['Process','p'],['Data','d']]; }
  var N = 120, pts = [], links = [], nb = [], lab = {}, i, j;
  for(i=0;i<N;i++){ var y=1-2*(i+.5)/N, r=Math.sqrt(1-y*y), a=i*2.399963; pts.push({x:Math.cos(a)*r,y:y,z:Math.sin(a)*r}); nb.push([]); }
  var seen = {};
  for(i=0;i<N;i++){
    var d=[]; for(j=0;j<N;j++){ if(j!==i){ var p=pts[i],q=pts[j]; d.push([(p.x-q.x)*(p.x-q.x)+(p.y-q.y)*(p.y-q.y)+(p.z-q.z)*(p.z-q.z),j]); } }
    d.sort(function(m,n){return m[0]-n[0];});
    for(var k=0;k<3;k++){ j=d[k][1]; var key=i<j?i+'-'+j:j+'-'+i; if(!seen[key]){ seen[key]=1; links.push([i,j]); nb[i].push(j); nb[j].push(i); } }
  }
  WORDS.forEach(function(w,n){ lab[Math.floor((n+.5)*N/WORDS.length)] = w; });
  var C = {fg:'#ECEAE4', muted:'#A3A39C', accent:'#F0855C', data:'#8FB3E8', people:'#6CC49A', bg:'#17191D'};
  var KC = {d:C.data, p:C.accent, c:C.people};
  var W=0,H=0;
  function size(){ var b=cv.getBoundingClientRect(), dpr=Math.min(window.devicePixelRatio||1,2); W=b.width; H=b.height; cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); ctx.setTransform(dpr,0,0,dpr,0,0); }
  var fcol={}, pulses=[], inflow=[], flash={}, t0=null, last=0, nextIn=.6, nextPulse=1.2, running=false, raf=0;
  function bez(a,b,c,d,u){ var v=1-u; return v*v*v*a+3*v*v*u*b+3*v*u*u*c+u*u*u*d; }
  function draw(t, dt){
    var fs = plain ? (W < 430 ? 12 : 14) : (W < 430 ? 10 : 11); ctx.font = '500 '+fs+'px "Geist Mono", ui-monospace, monospace'; ctx.textBaseline='middle';
    var maxTw=0; SRC.forEach(function(s){ maxTw=Math.max(maxTw, ctx.measureText(s[0].toUpperCase()).width); });
    var reveal = reduce ? 1 : Math.min(1, .12 + t/2.8);
    var cx=plain?W*.5:W*.64, cy=H*.5, R=plain?Math.min(W*.2,H*.34):Math.max(40, Math.min(W*.33, H*.46)), RS=R*.8;
    var ay = reduce ? .7 : t*.14, ax=.34, ca=Math.cos(ay), sa=Math.sin(ay), cb=Math.cos(ax), sb=Math.sin(ax);
    var P = pts.map(function(p){ var x=p.x*ca+p.z*sa, z=-p.x*sa+p.z*ca, y=p.y*cb-z*sb; z=p.y*sb+z*cb; var s=2.7/(2.7-z); return {x:cx+x*R*s*.8, y:cy+y*R*s*.8, d:(z+1)/2}; });
    ctx.clearRect(0,0,W,H);
    if(plain){ plainDraw(t,dt,P,cx,cy,RS); return; }
    var curves = SRC.map(function(s,n){
      var name=s[0].toUpperCase(), tw=ctx.measureText(name).width, sy=plain?H*(.3+n*.2):H*(.1+n*.114), x0=tw+19, x3=cx-RS*.93, y3=cy+(sy-cy)*.42;
      return {name:name,col:KC[s[1]],gx:tw+10,gy:sy,x0:x0,y0:sy,x1:x0+(x3-x0)*.55,y1:sy,x2:x0+(x3-x0)*.45,y2:y3,x3:x3,y3:y3};
    });
    curves.forEach(function(c){
      ctx.globalAlpha=1; ctx.textAlign='left'; ctx.fillStyle=plain?c.col:C.muted; ctx.fillText(c.name,0,c.gy);
      ctx.fillStyle=c.col; ctx.beginPath(); ctx.arc(c.gx,c.gy,plain?4:2.8,0,6.2832); ctx.fill();
      ctx.strokeStyle=C.muted; ctx.lineWidth=1; ctx.globalAlpha=.34*Math.min(1,.12+t/2.8+(reduce?1:0));
      ctx.beginPath(); ctx.moveTo(c.x0,c.y0); ctx.bezierCurveTo(c.x1,c.y1,c.x2,c.y2,c.x3,c.y3); ctx.stroke();
    });
    var shown = links.length*reveal; ctx.strokeStyle=C.fg; ctx.lineWidth=1;
    for(var li=0; li<shown; li++){ var A=P[links[li][0]], B=P[links[li][1]], dm=(A.d+B.d)/2, part=Math.min(1,shown-li); ctx.globalAlpha=.07+.42*dm*dm; ctx.beginPath(); ctx.moveTo(A.x,A.y); ctx.lineTo(A.x+(B.x-A.x)*part, A.y+(B.y-A.y)*part); ctx.stroke(); }
    ctx.lineCap='round';
    pulses.forEach(function(pu){ var A=P[pu.a], B=P[pu.b], u1=pu.u, u0=Math.max(0,u1-.45); ctx.strokeStyle=pu.col; ctx.fillStyle=pu.col; ctx.globalAlpha=.9; ctx.lineWidth=1.6;
      ctx.beginPath(); ctx.moveTo(A.x+(B.x-A.x)*u0, A.y+(B.y-A.y)*u0); ctx.lineTo(A.x+(B.x-A.x)*u1, A.y+(B.y-A.y)*u1); ctx.stroke();
      ctx.beginPath(); ctx.arc(A.x+(B.x-A.x)*u1, A.y+(B.y-A.y)*u1, 2.2, 0, 6.2832); ctx.fill(); });
    for(i=0;i<N;i++){
      var p=P[i], word=lab[i]; if(i/N > reveal) continue;
      var f = flash[i] ? Math.max(0, 1-(t-flash[i])/1.1) : 0;
      ctx.globalAlpha = word ? .35+.65*p.d : .16+.6*p.d*p.d;
      ctx.fillStyle = (plain&&fcol[i]) ? fcol[i] : (word||f>0) ? C.accent : C.fg; if(plain&&fcol[i]) ctx.globalAlpha=.45+.55*p.d;
      ctx.beginPath(); ctx.arc(p.x,p.y,(word?2.1:1.1)+1.5*p.d+f*1.6,0,6.2832); ctx.fill();
      if(word && p.d>.58){ var al=Math.min(1,(p.d-.58)/.22), tw2=ctx.measureText(word).width; ctx.globalAlpha=al*.82; ctx.fillStyle=C.bg; ctx.fillRect(p.x+7,p.y-8,tw2+8,16); ctx.globalAlpha=al; ctx.fillStyle=C.fg; ctx.fillText(word,p.x+11,p.y+.5); }
    }
    inflow.forEach(function(fl){ var c=curves[fl.s]; for(var tr=4;tr>=0;tr--){ var u=fl.u-tr*.03; if(u<0) continue; ctx.globalAlpha=(1-tr/5)*.95; ctx.fillStyle=c.col; ctx.beginPath(); ctx.arc(bez(c.x0,c.x1,c.x2,c.x3,u), bez(c.y0,c.y1,c.y2,c.y3,u), tr===0?2.8:1.9-tr*.3, 0, 6.2832); ctx.fill(); } });
    ctx.globalAlpha=1;
    if(reduce || dt===0) return;
    inflow.forEach(function(fl){ fl.u += dt*.42; });
    inflow = inflow.filter(function(fl){
      if(fl.u<1) return true;
      var c=curves[fl.s], best=0, bd=1e9;
      for(var n=0;n<N;n++){ var dd=(P[n].x-c.x3)*(P[n].x-c.x3)+(P[n].y-c.y3)*(P[n].y-c.y3)+(1-P[n].d)*900; if(dd<bd){bd=dd;best=n;} }
      flash[best]=t; fcol[best]=c.col; pulses.push({a:best,b:nb[best][Math.floor(Math.random()*nb[best].length)],u:0,hops:5,col:c.col}); return false;
    });
    pulses.forEach(function(pu){ pu.u += dt*1.7; if(pu.u>=1){ pu.hops--; flash[pu.b]=t; fcol[pu.b]=pu.col; var o=nb[pu.b].filter(function(n){return n!==pu.a;}); var nx=o.length?o[Math.floor(Math.random()*o.length)]:pu.a; pu.a=pu.b; pu.b=nx; pu.u=0; } });
    pulses = pulses.filter(function(pu){ return pu.hops>0; });
    if(t>nextIn){ inflow.push({s:Math.floor(Math.random()*SRC.length),u:0}); nextIn=t+.45+Math.random()*.7; }
    if(t>nextPulse && pulses.length<(plain?10:7)){ var s0=Math.floor(Math.random()*N); pulses.push({a:s0,b:nb[s0][0],u:0,hops:plain?6:4,col:plain?[C.people,C.accent,C.data][Math.floor(Math.random()*3)]:C.accent}); nextPulse=t+(plain?.35:.7)+Math.random()*(plain?.5:1); }
  }

  /* home page: specific project things flow into the mind, and answers flow out.
     Each thing going in is marked by kind: people (circle), process (diamond), data (square). */
  var IN = [['Task update','d'],['Call with the client','c'],['New risk','d'],['Stage 2 check','p'],['Change request','d'],['Priya is away','c'],['Supplier date slips','d'],['Sign-off step','p'],['New team member','c'],['Invoice in','d'],['Report format','p'],['Cost update','d']];
  var OUT = ['Status report','Options to choose','Plan updated','Next step for Priya','Risk flagged','Where things stand','Monday summary','Change costed'];
  var items = [], laneT = {i:[-9,-9,-9,-9,-9], o:[-9,-9,-9,-9,-9]}, nIn = 0, nOut = 0, tIn = .3, tOut = 2.4, LIFE = 4.2;
  function kglyph(k,x,y,r){ ctx.beginPath(); if(k==='d') ctx.rect(x-r,y-r,2*r,2*r); else if(k==='p'){ ctx.moveTo(x,y-r*1.35); ctx.lineTo(x+r*1.35,y); ctx.lineTo(x,y+r*1.35); ctx.lineTo(x-r*1.35,y); ctx.closePath(); } else ctx.arc(x,y,r*1.1,0,6.2832); ctx.fill(); }
  function spawn(dir,t,age){
    var L = laneT[dir], free = []; for(var n=0;n<5;n++) if(t-L[n] > LIFE-.4) free.push(n);
    if(!free.length) return; var lane = free[Math.floor(Math.random()*free.length)]; L[lane] = t-(age||0);
    if(dir==='i'){ var s = IN[nIn++ % IN.length]; items.push({dir:'i',txt:s[0],k:s[1],lane:lane,t0:t-(age||0)}); }
    else items.push({dir:'o',txt:OUT[nOut++ % OUT.length],k:'o',lane:lane,t0:t-(age||0)});
  }
  function sm(a,b,v){ v=(v-a)/(b-a); v=v<0?0:v>1?1:v; return v*v*(3-2*v); }
  function plainDraw(t,dt,P,cx,cy,RS){
    var small = W < 430, fs = small ? 11.5 : 13.5, li, n;
    ctx.font = '500 '+fs+'px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    if(!items.length && (reduce || dt===0)){ spawn('i',t,1.2); spawn('i',t,1.4); spawn('i',t,1.0); spawn('o',t,2.4); spawn('o',t,2.6); }
    // the mind
    ctx.strokeStyle=C.fg; ctx.lineWidth=1;
    for(li=0; li<links.length; li++){ var A=P[links[li][0]], B=P[links[li][1]], dm=(A.d+B.d)/2; ctx.globalAlpha=.07+.42*dm*dm; ctx.beginPath(); ctx.moveTo(A.x,A.y); ctx.lineTo(B.x,B.y); ctx.stroke(); }
    ctx.lineCap='round';
    pulses.forEach(function(pu){ var A=P[pu.a], B=P[pu.b], u1=pu.u, u0=Math.max(0,u1-.45); ctx.strokeStyle=pu.col; ctx.fillStyle=pu.col; ctx.globalAlpha=.9; ctx.lineWidth=1.6;
      ctx.beginPath(); ctx.moveTo(A.x+(B.x-A.x)*u0, A.y+(B.y-A.y)*u0); ctx.lineTo(A.x+(B.x-A.x)*u1, A.y+(B.y-A.y)*u1); ctx.stroke(); });
    for(n=0;n<N;n++){ var p=P[n], f = flash[n] ? Math.max(0, 1-(t-flash[n])/1.1) : 0, col = fcol[n];
      ctx.globalAlpha = col ? .4+.6*p.d : .16+.6*p.d*p.d; ctx.fillStyle = col || C.fg;
      ctx.beginPath(); ctx.arc(p.x,p.y,(col?1.5:1.1)+1.5*p.d+f*1.8,0,6.2832); ctx.fill(); }
    // things going in and coming out
    items.forEach(function(it){
      var a = t-it.t0, y = H*(.12+it.lane*.19), inn = it.dir==='i', col = inn ? KC[it.k] : C.fg, tw = ctx.measureText(it.txt).width;
      var ex = inn ? cx-RS*.96 : cx+RS*.96, ey = cy+(y-cy)*.42;
      var lx = inn ? 14 : W-tw, gx = inn ? 5 : W-tw-11;           // label and its glyph
      var sx = inn ? lx+tw+10 : gx-8;                              // where the line meets the label
      var x1 = sx+(ex-sx)*.55, x2 = sx+(ex-sx)*.45;
      var show = inn ? sm(0,.45,a)*(1-sm(2.7,3.5,a)) : sm(1.1,1.6,a)*(1-sm(3.4,LIFE,a));
      var u = inn ? sm(.7,2.2,a) : 1-sm(.1,1.5,a);                 // position along the line: 0 at the label, 1 at the mind
      var lineA = inn ? sm(.3,.7,a)*(1-sm(2.3,2.9,a)) : sm(0,.3,a)*(1-sm(1.6,2.2,a));
      ctx.globalAlpha = .3*lineA; ctx.strokeStyle = C.muted; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx,y); ctx.bezierCurveTo(x1,y,x2,ey,ex,ey); ctx.stroke();
      if(u>0 && u<1){ for(var tr=4;tr>=0;tr--){ var v = inn ? u-tr*.03 : u+tr*.03; if(v<0||v>1) continue; ctx.globalAlpha=(1-tr/5)*.95; ctx.fillStyle = inn ? col : C.accent;
        var px=bez(sx,x1,x2,ex,v), py=bez(y,y,ey,ey,v); if(tr===0 && inn) kglyph(it.k,px,py,3.4); else { ctx.beginPath(); ctx.arc(px,py,tr===0?3:1.9-tr*.3,0,6.2832); ctx.fill(); } } }
      if(show>0){ ctx.globalAlpha = show; ctx.fillStyle = col; if(inn) kglyph(it.k,gx,y,3.6); else { ctx.fillStyle=C.accent; ctx.beginPath(); ctx.arc(gx,y,3,0,6.2832); ctx.fill(); }
        ctx.fillStyle = C.fg; ctx.textAlign='left'; ctx.fillText(it.txt,lx,y+.5); }
      if(inn && !it.hit && a>=2.2){ it.hit = 1; var best=0, bd=1e9; for(var q=0;q<N;q++){ var dd=(P[q].x-ex)*(P[q].x-ex)+(P[q].y-ey)*(P[q].y-ey)+(1-P[q].d)*900; if(dd<bd){bd=dd;best=q;} }
        flash[best]=t; fcol[best]=col; pulses.push({a:best,b:nb[best][Math.floor(Math.random()*nb[best].length)],u:0,hops:6,col:col}); }
    });
    ctx.globalAlpha = 1;
    if(reduce || dt===0) return;
    items = items.filter(function(it){ return t-it.t0 < LIFE; });
    pulses.forEach(function(pu){ pu.u += dt*1.7; if(pu.u>=1){ pu.hops--; flash[pu.b]=t; fcol[pu.b]=pu.col; var o=nb[pu.b].filter(function(m){return m!==pu.a;}); var nx=o.length?o[Math.floor(Math.random()*o.length)]:pu.a; pu.a=pu.b; pu.b=nx; pu.u=0; } });
    pulses = pulses.filter(function(pu){ return pu.hops>0; });
    if(t>tIn){ spawn('i',t); tIn = t+.9+Math.random()*.5; }
    if(t>tOut){ spawn('o',t); tOut = t+1.7+Math.random()*.8; }
  }
  function frame(now){ if(t0===null){t0=now;last=now;} var dt=Math.min(.05,(now-last)/1000); last=now; draw((now-t0)/1000, dt); if(running) raf=requestAnimationFrame(frame); }
  function go(){ if(running||reduce) return; running=true; last=performance.now(); raf=requestAnimationFrame(frame); }
  function halt(){ running=false; cancelAnimationFrame(raf); }
  size(); if(reduce) draw(14,0); else go();
  if('ResizeObserver' in window) new ResizeObserver(function(){ size(); if(!running) draw(14,0); }).observe(cv);
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ if(!running) draw(14,0); });
  if('IntersectionObserver' in window && !reduce) new IntersectionObserver(function(es){ es[0].isIntersecting && !document.hidden ? go() : halt(); },{threshold:.05}).observe(cv);
  document.addEventListener('visibilitychange', function(){ if(document.hidden) halt(); else if(!reduce) go(); });
})();

/* guides: copy a template, download a CSV */
(function(){
  function flash(b, t){ var o = b.textContent; b.textContent = t; setTimeout(function(){ b.textContent = o; }, 1600); }
  [].slice.call(document.querySelectorAll('[data-copy]')).forEach(function(b){
    b.addEventListener('click', function(){
      var el = document.getElementById(b.getAttribute('data-copy')); if(!el) return;
      var txt = el.innerText;
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function(){ flash(b, 'Copied'); }, function(){
        var r = document.createRange(); r.selectNodeContents(el); var s = getSelection(); s.removeAllRanges(); s.addRange(r); flash(b, 'Selected, press Ctrl+C');
      });
    });
  });
  [].slice.call(document.querySelectorAll('[data-csv]')).forEach(function(b){
    b.addEventListener('click', function(){
      var t = document.getElementById(b.getAttribute('data-csv')); if(!t) return;
      var rows = [].slice.call(t.querySelectorAll('tr')).map(function(tr){
        return [].slice.call(tr.children).map(function(c){ return '"' + c.innerText.replace(/"/g,'""') + '"'; }).join(',');
      });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([rows.join('\r\n')], {type:'text/csv'}));
      a.download = b.getAttribute('data-name') || 'template.csv'; document.body.appendChild(a); a.click(); a.remove();
    });
  });
})();
