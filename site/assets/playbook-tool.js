/* Juncta free playbook builder: a scripted version of Juncta's discovery. Runs in the browser only. */
(function(){
  var talk = document.getElementById('pb-talk'), box = document.getElementById('pb-answer'), out = document.getElementById('pb-out');
  if(!talk) return;
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

  var SECTORS = {
    'Architecture': {job:'Domestic extension, full service', method:'RIBA Plan of Work',
      stages:[['Brief','Brief signed and budget range agreed in writing'],['Concept design','Two options presented, one chosen, with a rough cost each'],['Developed design','Design coordinated with the engineer and cost checked against the brief'],['Planning','Application validated by the council'],['Technical design','Tender pack checked by a second architect'],['Construction','Practical completion certified'],['Handover','Snagging closed and manuals issued']],
      never:['No tender pack goes out unchecked','The client hears about a cost risk from us before the builder']},
    'Engineering': {job:'Structural design for a mid-size new build', method:'RIBA Plan of Work',
      stages:[['Feasibility','Options and risks agreed with the client'],['Concept','Scheme chosen and loads agreed with the architect'],['Detailed design','Calculations checked by a second engineer'],['Construction support','Site queries answered within two working days'],['Close-out','As-built information issued']],
      never:['Every calculation package is checked before issue']},
    'Consultancy': {job:'Operating model review', method:'Our own way',
      stages:[['Scoping','Statement of work signed, with outcomes and fee'],['Discovery','Findings played back and agreed with the sponsor'],['Recommendations','Report accepted at the steering group'],['Implementation support','Agreed actions have owners and dates'],['Close','Lessons captured and the client asked for a reference']],
      never:['No report goes to the client without a partner read','Every workshop ends with actions and owners']},
    'Creative agency': {job:'Website redesign', method:'Our own way',
      stages:[['Brief','Brief and success measures signed off'],['Routes','Design routes presented, one chosen'],['Design','Key pages approved by the client'],['Build','Built pages pass our QA list'],['Launch','Live, with analytics checked'],['Review','Results shared with the client at 30 days']],
      never:['Nothing goes to the client without creative director sign-off','Extra rounds of amends are quoted before they start']},
    'Construction or fit-out': {job:'Office fit-out', method:'Our own way',
      stages:[['Pre-construction','Programme, price and drawings agreed'],['Mobilisation','Site set up, inductions done, long-lead items ordered'],['Build','Each phase signed off against the drawings'],['Practical completion','Snag list agreed with the client'],['Defects period','All defects closed and retention released']],
      never:['No one works on site without an induction','Variations are priced and agreed before the work']},
    'IT or software': {job:'System implementation', method:'PRINCE2',
      stages:[['Initiation','Business case and plan approved by the board'],['Design','Design signed off by the senior user'],['Build','All items built and unit tested'],['Test','User acceptance testing signed off'],['Deploy','Live, with a tested rollback plan'],['Hypercare','Support handed to the service team']],
      never:['Nothing deploys without a rollback plan','Every change to scope goes through change control']},
    'Something else': {job:'', method:'Our own way',
      stages:[['Start','Scope, fee and dates agreed with the client'],['Plan','Plan shared and agreed with the team'],['Deliver','Each deliverable checked before it leaves'],['Close','Client sign-off and lessons captured']],
      never:[]}
  };
  var COMMON_NEVER = ['Every fee or date change goes to the client in writing within a day','Nothing leaves without a second pair of eyes','The client hears about a problem from us first','No work starts on a change until it is agreed'];

  var S, steps;
  function reset(){ S = {stages:[], never:[], bring:[]}; talk.innerHTML = ''; ask(0); render(); }

  steps = [
    {id:'sector', q:function(){ return 'Let\'s write down how your company runs a job. What kind of work do you do?'; },
      chips:function(){ return Object.keys(SECTORS); }, save:function(a){ S.sector = a; S.preset = SECTORS[a] || SECTORS['Something else']; }},
    {id:'job', q:function(){ return 'Pick one type of job you do a lot of. We\'ll start there, and you can do the others later.'; },
      text:function(){ return S.preset.job || 'e.g. Annual audit'; }, suggest:function(){ return S.preset.job ? [S.preset.job] : []; }, save:function(a){ S.job = a; }},
    {id:'method', q:function(){ return 'Do you follow a named method for it, or your own way?'; },
      chips:function(){ var o = ['Our own way','PRINCE2','Agile','RIBA Plan of Work']; var p = S.preset.method; return [p].concat(o.filter(function(x){ return x !== p; })); }, save:function(a){ S.method = a; }},
    {id:'tol', when:function(){ return S.method === 'PRINCE2'; }, q:function(){ return 'PRINCE2 needs stage tolerances. How far can a stage drift on time or cost before the board hears about it?'; },
      chips:function(){ return ['± 2 weeks or ± 10% of stage cost','± 1 week or ± 5%','Set per project']; }, save:function(a){ S.tol = a; }},
    {id:'sprint', when:function(){ return S.method === 'Agile'; }, q:function(){ return 'How long are your sprints, and who signs off what each one delivers?'; },
      chips:function(){ return ['2 weeks, product owner signs off','1 week, client signs off','Varies by client']; }, save:function(a){ S.sprint = a; }},
    {id:'stages', q:function(){ return 'Here\'s how a ' + (S.job || 'job').toLowerCase() + ' usually runs' + (S.method && S.method !== 'Our own way' ? ' under ' + S.method : '') + ': ' + S.preset.stages.map(function(s){ return s[0]; }).join(', ') + '. Is that how you do it?'; },
      chips:function(){ return ['Yes, that\'s it','Let me change it']; },
      save:function(a){ if(a === 'Let me change it'){ S.editStages = true; } else { S.stages = S.preset.stages.map(function(s){ return {name:s[0], done:'', hint:s[1]}; }); } }},
    {id:'stagesEdit', when:function(){ return S.editStages; }, q:function(){ return 'Go on then: your stages, one per line, in order.'; },
      area:function(){ return S.preset.stages.map(function(s){ return s[0]; }).join('\n'); },
      save:function(a){ var hints = {}; S.preset.stages.forEach(function(s){ hints[s[0].toLowerCase()] = s[1]; }); S.stages = a.split(/\n+/).map(function(x){ return x.trim(); }).filter(Boolean).map(function(n){ return {name:n, done:'', hint:hints[n.toLowerCase()] || ''}; }); S.editStages = false; }},
    {id:'done', each:true, q:function(i){ return i === 0 ? 'For each stage: what has to be true before it\'s done? Start with ' + S.stages[0].name.toLowerCase() + '.' : 'And ' + S.stages[i].name.toLowerCase() + '?'; },
      text:function(i){ return 'Done when…'; }, suggest:function(i){ return S.stages[i].hint ? [S.stages[i].hint] : []; }, save:function(a, i){ S.stages[i].done = a; }},
    {id:'rhythm', q:function(){ return 'How often does the client hear from you, outside the stage ends?'; },
      chips:function(){ return ['Weekly update','Fortnightly update','Only at each stage end','Monthly report']; }, save:function(a){ S.rhythm = a; }},
    {id:'never', multi:true, q:function(){ return 'What would you never let slide on a job like this? Pick up to five, or add your own.'; },
      chips:function(){ return S.preset.never.concat(COMMON_NEVER).slice(0, 6); }, save:function(a){ S.never = a; }},
    {id:'bring', multi:true, q:function(){ return 'Last one. When should your team bring you in, rather than deal with it themselves?'; },
      chips:function(){ return ['A fee change over £2,000','A date moving more than a week','The client unhappy twice in a month','Any change to scope','A new risk rated high']; }, save:function(a){ S.bring = a; }}
  ];

  var cur = {k:0, i:0};
  function say(who, html){ var d = document.createElement('div'); d.className = 'msg ' + (who === 'me' ? 'me' : 'j'); d.innerHTML = '<span class="who">' + (who === 'me' ? 'You' : 'Juncta') + '</span><p>' + html + '</p>'; talk.appendChild(d); }

  function ask(k, i){
    while(k < steps.length && steps[k].when && !steps[k].when()) k++;
    if(k >= steps.length){ finish(); return; }
    cur = {k:k, i:i || 0}; var st = steps[k];
    say('j', esc(st.q(cur.i)));
    var h = '';
    if(st.chips){
      h = '<div class="chips" role="group">' + st.chips().map(function(c){ return '<button type="button" class="mini" data-v="' + esc(c) + '" aria-pressed="false">' + esc(c) + '</button>'; }).join('') + '</div>';
      if(st.multi) h += '<div class="field" style="margin-top:12px"><input id="pb-own" placeholder="Add your own and press Enter"></div><div class="actions" style="margin-top:10px"><button class="btn sm" type="button" id="pb-go">That\'s it</button></div>';
    } else if(st.area){
      h = '<div class="field"><textarea id="pb-in" rows="6">' + esc(st.area()) + '</textarea></div><div class="actions" style="margin-top:10px"><button class="btn sm" type="button" id="pb-go">Done</button></div>';
    } else {
      var sg = st.suggest ? st.suggest(cur.i) : [];
      h = (sg.length ? '<div class="chips">' + sg.map(function(c){ return '<button type="button" class="mini" data-fill="' + esc(c) + '">Usual: ' + esc(c) + '</button>'; }).join('') + '</div>' : '') +
          '<div class="field" style="margin-top:10px"><input id="pb-in" placeholder="' + esc(st.text(cur.i)) + '"></div><div class="actions" style="margin-top:10px"><button class="btn sm" type="button" id="pb-go">Next</button></div>';
    }
    box.innerHTML = h;
    var inp = document.getElementById('pb-in'); if(inp && window.matchMedia('(min-width:921px)').matches) inp.focus();
    talk.lastChild.scrollIntoView({block:'nearest'});
  }

  function answer(a){
    var st = steps[cur.k]; if(a === '' || (Array.isArray(a) && !a.length)) return;
    say('me', esc(Array.isArray(a) ? a.join('; ') : a));
    st.save(a, cur.i); render();
    if(st.each && cur.i + 1 < S.stages.length) ask(cur.k, cur.i + 1); else ask(cur.k + 1);
  }

  box.addEventListener('click', function(e){
    var b = e.target.closest('button'); if(!b) return; var st = steps[cur.k];
    if(b.hasAttribute('data-fill')){ var i = document.getElementById('pb-in'); i.value = b.getAttribute('data-fill'); i.focus(); return; }
    if(b.hasAttribute('data-v')){
      if(st.multi){ var on = b.getAttribute('aria-pressed') !== 'true'; if(on && box.querySelectorAll('[aria-pressed="true"]').length >= 5) return; b.setAttribute('aria-pressed', String(on)); b.style.borderColor = on ? 'var(--accent)' : ''; b.style.color = on ? 'var(--accent)' : ''; return; }
      answer(b.getAttribute('data-v')); return;
    }
    if(b.id === 'pb-go'){
      if(st.multi){ answer([].slice.call(box.querySelectorAll('[aria-pressed="true"]')).map(function(x){ return x.getAttribute('data-v'); })); }
      else answer(document.getElementById('pb-in').value.trim());
    }
  });
  box.addEventListener('keydown', function(e){
    if(e.key !== 'Enter' || e.shiftKey) return;
    if(e.target.id === 'pb-own'){ e.preventDefault(); var v = e.target.value.trim(); if(!v) return;
      var c = box.querySelector('.chips'); var b = document.createElement('button'); b.type = 'button'; b.className = 'mini'; b.setAttribute('data-v', v); b.setAttribute('aria-pressed','true'); b.style.borderColor = 'var(--accent)'; b.style.color = 'var(--accent)'; b.textContent = v; c.appendChild(b); e.target.value = ''; return; }
    if(e.target.id === 'pb-in' && e.target.tagName === 'INPUT'){ e.preventDefault(); answer(e.target.value.trim()); }
  });

  function render(){
    var L = [];
    L.push('PLAYBOOK: ' + (S.job || '[type of job]') + (S.sector ? '  (' + S.sector + ')' : ''));
    L.push('Method: ' + (S.method || '[ ]') + (S.tol ? '. Stage tolerance: ' + S.tol : '') + (S.sprint ? '. Sprints: ' + S.sprint : ''));
    L.push(''); L.push('STAGES');
    if(S.stages.length) S.stages.forEach(function(s, i){ L.push((i+1) + '. ' + s.name); L.push('   Done when: ' + (s.done || '[ ]')); });
    else L.push('[ ]');
    L.push(''); L.push('CLIENT RHYTHM'); L.push(S.rhythm || '[ ]');
    L.push(''); L.push('NEVER LET SLIDE'); (S.never.length ? S.never : ['[ ]']).forEach(function(x){ L.push('- ' + x); });
    L.push(''); L.push('BRING ME IN WHEN'); (S.bring.length ? S.bring : ['[ ]']).forEach(function(x){ L.push('- ' + x); });
    out.textContent = L.join('\n');
  }

  function finish(){
    box.innerHTML = '';
    var n = S.stages.length;
    say('j', 'That\'s your playbook for ' + esc((S.job || 'this job').toLowerCase()) + ': ' + n + ' stage' + (n === 1 ? '' : 's') + ', each with what "done" means, and ' + S.never.length + ' thing' + (S.never.length === 1 ? '' : 's') + ' you never let slide. Copy it from the right. In Juncta, every new ' + esc((S.job || 'job').toLowerCase()) + ' would start from it, and I\'d say so at the time if someone was about to skip a step.');
    if(window.gtag) window.gtag('event', 'tool_complete', {tool:'playbook_builder'});
  }

  document.getElementById('pb-restart').addEventListener('click', reset);
  reset();
})();
