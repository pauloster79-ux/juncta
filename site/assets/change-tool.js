/* Juncta free change impact calculator. Runs in the browser only; the last plan is kept in localStorage. */
(function(){
  var form = document.getElementById('ci'); if(!form) return;
  var KEY = 'juncta-change-impact-v1';
  var F = ['name','start','plan','deadline','deadlinename','what','days','after','who','rate','alt'];
  var talk = document.getElementById('ci-talk'), table = document.getElementById('ci-table'), cr = document.getElementById('ci-cr');
  var afterSel = form.elements.after, people = document.getElementById('ci-people');

  function nextMonday(){ var d = new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return iso(d); }
  function iso(d){ return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
  function parse(s){ var p = (s || '').split('-'); return p.length === 3 ? new Date(+p[0], p[1]-1, +p[2], 12) : null; }
  var EXAMPLE = {
    name:'Northgate website', start:nextMonday(),
    plan:'Discovery | 5 | start | Lena | 650\nDesign routes | 10 | | Ana | 550\nBoard presentation prep | 3 | | Lena | 650\nDesign sign-off | 2 | | Lena | 650\nBuild | 20 | | Ravi | 600\nContent load | 5 | Design sign-off | Ana | 550\nTesting | 5 | Build, Content load | Ravi | 600\nLaunch | 1 | | Ravi | 600',
    deadline:'', deadlinename:'Launch date promised to the client',
    what:'A fourth homepage design route, "more editorial"', days:'3.5', after:'Design routes', who:'Ana', rate:'550', alt:'Sol'
  };

  function val(k){ var el = form.elements[k]; return el ? String(el.value).trim() : ''; }
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function money(n){ return '£' + Math.round(n).toLocaleString('en-GB'); }

  // working-day index -> date (Mon-Fri only)
  function dayOf(start, idx){
    var d = new Date(start.getTime());
    while(d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    var n = idx; while(n > 0){ d.setDate(d.getDate() + 1); if(d.getDay() !== 0 && d.getDay() !== 6) n--; }
    return d;
  }
  function idxOf(start, date){ var i = 0; while(dayOf(start, i) < date && i < 5000) i++; return i; }
  function fmt(d){ return d ? d.toLocaleDateString('en-GB', {weekday:'short', day:'numeric', month:'short'}) : ''; }

  function readPlan(){
    var rows = val('plan').split(/\n+/).map(function(l){ return l.trim(); }).filter(Boolean), tasks = [];
    rows.forEach(function(l, i){
      var c = l.split('|').map(function(x){ return x.trim(); });
      var t = {name:c[0] || 'Task ' + (i+1), days:Math.max(0, parseFloat(c[1]) || 0), who:c[3] || '', rate:parseFloat((c[4] || '').replace(/[£,]/g,'')) || 0};
      var a = (c[2] || '');
      if(/^start$/i.test(a) || (i === 0 && !a)) t.after = [];
      else if(!a) t.after = [tasks[i-1].name];
      else t.after = a.split(',').map(function(x){ return x.trim(); }).filter(Boolean);
      tasks.push(t);
    });
    return tasks;
  }

  // forward pass: start index = latest end of predecessors
  function schedule(tasks){
    var by = {}, done = {};
    function calc(t, depth){
      if(done[t.name]) return t; if(depth > 200) return t;
      var s = 0; (t.after || []).forEach(function(n){ var p = by[n.toLowerCase()]; if(p && p !== t){ calc(p, depth+1); s = Math.max(s, p.e); } });
      t.s = s; t.e = s + Math.ceil(t.days); done[t.name] = 1; return t;
    }
    tasks.forEach(function(t){ by[t.name.toLowerCase()] = t; });
    tasks.forEach(function(t){ calc(t, 0); });
    return tasks;
  }
  function clone(ts){ return ts.map(function(t){ return {name:t.name, days:t.days, who:t.who, rate:t.rate, after:t.after.slice()}; }); }
  function end(ts){ return ts.reduce(function(m, t){ return Math.max(m, t.e || 0); }, 0); }
  function cost(ts){ return ts.reduce(function(m, t){ return m + t.days * t.rate; }, 0); }
  function busy(ts, who, s, e, skip){ return ts.filter(function(t){ return t !== skip && who && t.who.toLowerCase() === who.toLowerCase() && t.s < e && s < t.e && t.days > 0; }); }

  function refreshSelects(tasks){
    var cur = afterSel.value || afterSel.getAttribute('data-want') || '';
    afterSel.innerHTML = tasks.map(function(t){ return '<option' + (t.name === cur ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join('');
    var names = {}; tasks.forEach(function(t){ if(t.who) names[t.who] = 1; });
    people.innerHTML = Object.keys(names).map(function(n){ return '<option value="' + esc(n) + '">'; }).join('');
  }

  function render(){
    var tasks = readPlan(); refreshSelects(tasks);
    var start = parse(val('start')) || parse(nextMonday());
    var what = val('what'), days = parseFloat(val('days')) || 0, after = val('after'), who = val('who'), alt = val('alt');
    var rate = parseFloat(val('rate')); if(isNaN(rate)){ var w = tasks.filter(function(t){ return t.who.toLowerCase() === who.toLowerCase(); })[0]; rate = w ? w.rate : 0; }
    if(form.getAttribute('data-autodl')){ form.removeAttribute('data-autodl'); var b0 = schedule(clone(tasks)); form.elements.deadline.value = iso(dayOf(start, end(b0)-1)); }
    try { var d = {}; F.forEach(function(k){ d[k] = val(k); }); localStorage.setItem(KEY, JSON.stringify(d)); } catch(e){}
    if(!tasks.length){ talk.innerHTML = '<div class="msg j"><span class="who">Juncta</span><p>Put in the plan as agreed, one task per line, and the change you were asked for. I\'ll work out what it does to everything after it.</p></div>'; table.innerHTML = ''; cr.textContent = ''; return; }

    var base = schedule(clone(tasks)), baseEnd = end(base), baseCost = cost(base);
    var label = 'Change: ' + (what || 'new work');
    var change = {name:label, days:days, who:who, rate:rate, after:[after]};
    // A: in sequence. Anything that waited for `after` now waits for the change.
    var A = clone(tasks); A.forEach(function(t){ t.after = t.after.map(function(n){ return n.toLowerCase() === after.toLowerCase() ? label : n; }); });
    A.push(JSON.parse(JSON.stringify(change))); schedule(A);
    // B: alongside, by someone else; nothing waits for it
    var B = clone(tasks); var bc = JSON.parse(JSON.stringify(change)); bc.who = alt || ''; B.push(bc); schedule(B);
    // C: phase 2, after everything
    var C = clone(tasks); var last = base.reduce(function(m, t){ return t.e >= (m ? m.e : -1) ? t : m; }, null);
    var cc = JSON.parse(JSON.stringify(change)); cc.after = [last.name]; C.push(cc); schedule(C);

    var aEnd = end(A), shift = aEnd - baseEnd, extra = days * rate;
    var dl = parse(val('deadline')), dlName = val('deadlinename') || 'your fixed date';
    var finishName = last.name;
    var aChange = A[A.length-1];
    var moved = A.filter(function(t){ var b = base.filter(function(x){ return x.name === t.name; })[0]; return b && t.e > b.e; });
    var clashA = busy(A, who, aChange.s, aChange.e, aChange);
    var clashB = alt ? busy(B, alt, B[B.length-1].s, B[B.length-1].e, B[B.length-1]) : [];
    var deadlineIdx = dl ? idxOf(start, dl) : null;
    function meets(e){ return deadlineIdx === null ? null : (e - 1) <= deadlineIdx; }

    // the conversation
    var me = 'The client wants ' + (what ? what.charAt(0).toLowerCase() + what.slice(1) : 'something extra') + '. ' + (days ? days + ' days' : 'Some time') + (who ? ' of ' + who : '') + ', after ' + (after || 'the current stage') + '.';
    var j = [];
    if(!days){ j.push('How many working days would it take, and who would do it? I need that to work out the rest.'); }
    else {
      if(shift > 0) j.push('That moves ' + esc(finishName) + ' from <b>' + fmt(dayOf(start, baseEnd-1)) + '</b> to <span class="flag">' + fmt(dayOf(start, aEnd-1)) + '</span>, ' + shift + ' working day' + (shift>1?'s':'') + ' later.' + (function(){ var o = moved.filter(function(t){ return t.name !== finishName; }).map(function(t){ return esc(t.name); }); return o.length ? ' ' + (o.length > 3 ? o.slice(0,3).join(', ') + ' and ' + (o.length-3) + ' more' : o.length === 2 ? o.join(' and ') : o.join(', ')) + ' move' + (o.length === 1 ? 's' : '') + ' with it.' : ''; })());
      else j.push('It doesn\'t move ' + esc(finishName) + ': there is enough slack after ' + esc(after) + ' to absorb it.');
      if(dl){ var ok = meets(aEnd); j.push(ok ? esc(dlName) + ' (' + fmt(dl) + ') still holds, with ' + (deadlineIdx - (aEnd-1)) + ' working days to spare.' : '<span class="flag">' + esc(dlName) + ' (' + fmt(dl) + ') would be missed.</span>'); }
      j.push('It adds <b>' + money(extra) + '</b> (' + days + ' days × ' + money(rate) + '), taking the plan from ' + money(baseCost) + ' to ' + money(baseCost + extra) + '.');
      if(clashA.length) j.push(esc(who) + ' is also on ' + clashA.map(function(t){ return esc(t.name); }).join(' and ') + ' at the same time, so one of them will slip unless that moves.');
      var opts = [['A','As asked, in sequence', aEnd, baseCost+extra], ['B', alt ? 'Alongside, with ' + alt : 'Alongside, with someone else', end(B), baseCost+extra], ['C','After ' + finishName + ', as phase 2', end(C), baseCost+extra]];
      var rec = 'A';
      if(shift > 0){ if(alt && !clashB.length) rec = 'B'; else if(dl && !meets(aEnd)) rec = 'C'; }
      j.push('Three options:');
      var ol = '<ul class="checks">' + opts.map(function(o){
        var note = o[0] === 'B' ? (!alt ? ' (needs someone free)' : clashB.length ? ' (' + esc(alt) + ' is busy on ' + clashB.map(function(t){return esc(t.name);}).join(', ') + ')' : '') : o[0] === 'C' ? ' (later, ' + fmt(dayOf(start, o[2]-1)) + ')' : '';
        return '<li class="ok"><span><b>' + o[0] + '. ' + esc(o[1]) + '</b>: ' + esc(finishName) + ' ' + fmt(dayOf(start, (o[0]==='C' ? baseEnd : o[2]) - 1)) + ', ' + money(o[3]) + note + '</span></li>';
      }).join('') + '</ul>';
      var why = {A: shift > 0 ? 'the date move is small and nothing fixed is missed' : 'it costs no time', B: 'nothing later moves', C: 'it keeps ' + (dl ? dlName : finishName) + ' safe'}[rec];
      j.push(ol);
      j.push('I\'d take ' + rec + ', because ' + why + '. Want me to send the change request?');
    }
    talk.innerHTML = '<div class="msg me"><span class="who">You</span><p>' + esc(me) + '</p></div><div class="msg j"><span class="who">Juncta</span>' + j.map(function(x){ return x.indexOf('<ul') === 0 ? x : '<p>' + x + '</p>'; }).join('') + '</div>';

    // before / after table
    var rows = A.slice(0, -1), ai = rows.map(function(t){ return t.name.toLowerCase(); }).indexOf(after.toLowerCase()); rows.splice(ai + 1, 0, A[A.length-1]);
    table.innerHTML = '<thead><tr><th>Task</th><th>Who</th><th>Agreed finish</th><th class="j">With the change</th></tr></thead><tbody>' + rows.map(function(t){
      var b = base.filter(function(x){ return x.name === t.name; })[0];
      var nowF = fmt(dayOf(start, Math.max(t.e,1)-1)), wasF = b ? fmt(dayOf(start, Math.max(b.e,1)-1)) : 'New';
      var mv = b && t.e > b.e;
      return '<tr><th>' + esc(t.name) + '</th><td>' + esc(t.who) + '</td><td>' + wasF + '</td><td class="j">' + (mv || !b ? '<b style="color:var(--accent)">' + nowF + '</b>' : nowF) + '</td></tr>';
    }).join('') + '</tbody>';

    // change request
    var ref = 'CR-' + String(new Date().getMonth()+1).padStart(2,'0') + String(new Date().getDate()).padStart(2,'0');
    cr.textContent = days ? [
      'CHANGE REQUEST ' + ref + (val('name') ? ' - ' + val('name') : ''),
      '', '1. WHAT IS BEING ASKED FOR', (what || '[describe the change]'),
      '', '2. IMPACT',
      'Dates:  ' + (shift > 0 ? finishName + ' moves from ' + fmt(dayOf(start, baseEnd-1)) + ' to ' + fmt(dayOf(start, aEnd-1)) + ' (' + shift + ' working days).' : 'No change to ' + finishName + '.') + (dl ? ' ' + dlName + ' (' + fmt(dl) + '): ' + (meets(aEnd) ? 'still met.' : 'missed.') : ''),
      'Cost:   +' + money(extra) + ' (' + days + ' days x ' + money(rate) + ')',
      'People: ' + (who || '[who]') + ' for ' + days + ' days' + (clashA.length ? ', overlapping ' + clashA.map(function(t){ return t.name; }).join(', ') : '') + '.',
      '', '3. OPTIONS',
      'A. As asked, in sequence'.padEnd(34) + finishName + ' ' + fmt(dayOf(start, aEnd-1)) + '   +' + money(extra),
      ('B. Alongside' + (alt ? ', with ' + alt : '')).padEnd(34) + finishName + ' ' + fmt(dayOf(start, end(B)-1)) + '   +' + money(extra),
      ('C. Phase 2, after ' + finishName).padEnd(34) + finishName + ' ' + fmt(dayOf(start, baseEnd-1)) + '   +' + money(extra) + ' later',
      'Recommended: ' + rec,
      '', '4. DECISION', 'Approved / Rejected / Deferred.   Option: [ ]   By: [ ]   Date: [ ]'
    ].join('\n') : '';
  }

  function fill(d){ F.forEach(function(k){ if(form.elements[k]) form.elements[k].value = d[k] || ''; }); if(!form.elements.start.value) form.elements.start.value = nextMonday(); afterSel.setAttribute('data-want', d.after || ''); afterSel.innerHTML = ''; render(); }
  function track(n){ if(window.gtag) window.gtag('event', n, {tool:'change_impact'}); }
  form.addEventListener('input', render); form.addEventListener('change', render);
  document.getElementById('ci-example').addEventListener('click', function(){ form.setAttribute('data-autodl','1'); fill(EXAMPLE); track('tool_example'); });
  document.getElementById('ci-clear').addEventListener('click', function(){ try { localStorage.removeItem(KEY); } catch(e){} fill({}); });
  var saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch(e){}
  if(!saved) form.setAttribute('data-autodl','1');
  fill(saved || EXAMPLE);
})();
