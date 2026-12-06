/* Juncta free status report generator. Runs entirely in the browser:
   nothing typed here is sent anywhere. The last report is kept in localStorage. */
(function(){
  var form = document.getElementById('rt'); if(!form) return;
  var paper = document.getElementById('rt-paper'), checks = document.getElementById('rt-checks');
  var KEY = 'juncta-status-report-v1';
  var F = ['name','format','period','by','to','overall','sched','cost','scope','summary','decisions','done','next','dates','risks','changes'];

  var EXAMPLE = {
    name:'Harbour Street fit-out', format:'status', period:'Week 14, 10 to 14 February', by:'Nina Okafor, project manager',
    to:'Leah Marsh (client sponsor)', overall:'Amber', sched:'Amber', cost:'Green', scope:'Green',
    summary:'On budget, but handover moves from 6 to 13 March unless we confirm the joinery supplier by Friday.',
    decisions:'Approve the alternative joinery supplier (+£2,400) by Fri 21 Feb',
    done:'First-fix electrics signed off by building control\nMeeting room glazing installed',
    next:'Second-fix electrics complete (Wed)\nFlooring starts on level 2 (Thu)',
    dates:'Joinery install | 24 Feb | 24 Feb\nPractical completion | 6 Mar | 6 Mar',
    risks:'Original joinery supplier has a 3-week backlog | Nina | alternative quote attached',
    changes:'Extra data points in meeting room 3 (+£650), agreed by Leah 12 Feb'
  };

  function val(k){ var el = form.elements[k]; return el ? el.value.trim() : ''; }
  function lines(k){ return val(k).split(/\n+/).map(function(s){ return s.trim(); }).filter(Boolean); }
  function cols(s){ return s.split('|').map(function(c){ return c.trim(); }); }
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function pill(s){ if(!s) return '<span class="pill n">Not set</span>'; return '<span class="pill ' + s.charAt(0).toLowerCase() + '">' + esc(s) + '</span>'; }
  function list(a, empty){ return a.length ? '<ul>' + a.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<p>' + empty + '</p>'; }

  function data(){ var d = {}; F.forEach(function(k){ d[k] = val(k); }); return d; }

  function render(){
    var d = data(), fmt = d.format || 'status';
    var dates = lines('dates').map(cols), risks = lines('risks').map(cols);
    var title = {status:'Project status report', highlight:'Highlight report', email:'Project update'}[fmt];
    var h = '';
    if(fmt === 'email'){
      h += '<p>Hi' + (d.to ? ' ' + esc(d.to.split(/[ ,(]/)[0]) : '') + ',</p>';
      h += '<p>Here is the update on <b>' + esc(d.name || 'the project') + '</b>' + (d.period ? ' for ' + esc(d.period) : '') + '. Overall we are ' + (d.overall ? '<b>' + esc(d.overall.toLowerCase()) + '</b>' : 'not yet rated') + '.</p>';
      if(d.summary) h += '<p>' + esc(d.summary) + '</p>';
      var dec = lines('decisions');
      if(dec.length) h += '<h2>What I need from you</h2>' + list(dec, '');
      h += '<h2>Done this week</h2>' + list(lines('done'), 'Nothing completed this period.');
      h += '<h2>Coming next</h2>' + list(lines('next'), 'To be confirmed.');
      var moved = dates.filter(function(r){ return r[1] && r[2] && r[1] !== r[2]; });
      if(moved.length) h += '<h2>Dates that have moved</h2><ul>' + moved.map(function(r){ return '<li>' + esc(r[0]) + ': ' + esc(r[1]) + ' → ' + esc(r[2]) + '</li>'; }).join('') + '</ul>';
      if(lines('changes').length) h += '<h2>Changes agreed</h2>' + list(lines('changes'), '');
      h += '<p style="margin-top:14px">Any questions, just reply.</p><p>' + esc((d.by || '').split(',')[0]) + '</p>';
    } else {
      h += '<h1>' + title + (d.name ? ': ' + esc(d.name) : '') + '</h1>';
      h += '<p class="sub">' + [d.period, d.by && 'Prepared by ' + d.by, d.to && 'To ' + d.to].filter(Boolean).map(esc).join(' · ') + '</p>';
      h += '<h2>' + (fmt === 'highlight' ? 'Status summary' : 'Overall status') + '</h2>';
      h += '<p>' + pill(d.overall) + ' &nbsp; Schedule ' + pill(d.sched) + ' &nbsp; Cost ' + pill(d.cost) + ' &nbsp; Scope ' + pill(d.scope) + '</p>';
      if(d.summary) h += '<p style="margin-top:8px"><b>' + esc(d.summary) + '</b></p>';
      var order = fmt === 'highlight'
        ? ['done','next','dates','changes','risks','decisions']
        : ['decisions','done','next','dates','risks','changes'];
      var names = fmt === 'highlight'
        ? {done:'This period: products completed', next:'Next period: products to complete', dates:'Tolerance and key dates', changes:'Change requests', risks:'Key issues and risks', decisions:'Decisions or advice needed from the board'}
        : {decisions:'Decisions needed from you', done:'Done this period', next:'Next period', dates:'Key dates', risks:'Risks and issues', changes:'Changes since last report'};
      order.forEach(function(k){
        h += '<h2>' + names[k] + '</h2>';
        if(k === 'dates'){
          h += dates.length ? '<table><tr><th>Milestone</th><th>Baseline</th><th>Forecast</th></tr>' + dates.map(function(r){
            var moved = r[1] && r[2] && r[1] !== r[2];
            return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1] || '') + '</td><td>' + (moved ? '<b>' + esc(r[2]) + '</b>' : esc(r[2] || '')) + '</td></tr>';
          }).join('') + '</table>' : '<p>None set.</p>';
        } else if(k === 'risks'){
          h += risks.length ? '<table><tr><th>Risk or issue</th><th>Owner</th><th>Action</th></tr>' + risks.map(function(r){
            return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1] || '') + '</td><td>' + esc(r[2] || '') + '</td></tr>';
          }).join('') + '</table>' : '<p>None to report.</p>';
        } else {
          h += list(lines(k), {decisions:'None this period.', done:'Nothing completed this period.', next:'To be confirmed.', changes:'No changes.'}[k]);
        }
      });
    }
    paper.innerHTML = h;
    review(d, dates, risks);
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch(e){}
  }

  function review(d, dates, risks){
    var out = [], parts = [['Schedule', d.sched], ['Cost', d.cost], ['Scope', d.scope]];
    var worse = parts.filter(function(p){ return p[1] === 'Amber' || p[1] === 'Red'; });
    if(d.overall === 'Green' && worse.length)
      out.push('Overall is green, but ' + worse.map(function(p){ return p[0].toLowerCase() + ' is ' + p[1].toLowerCase(); }).join(' and ') + '. Sponsors read that as green on the outside, red inside. Make the overall at least amber?');
    var reds = [d.overall, d.sched, d.cost, d.scope].indexOf('Red') > -1;
    if(reds && !lines('decisions').length)
      out.push('There is a red with nothing asked of the reader. A red with no decision request reads as a problem with no plan. What do you need from them?');
    lines('decisions').forEach(function(x){ if(!/\d|monday|tuesday|wednesday|thursday|friday|today|tomorrow|week|month/i.test(x)) out.push('"' + x.slice(0, 50) + '" has no date. When do you need it by, and what happens if it isn\'t made?'); });
    risks.forEach(function(r){ if(!r[1]) out.push('"' + r[0].slice(0, 50) + '" has no owner. Who is acting on it?'); else if(!r[2]) out.push('"' + r[0].slice(0, 50) + '" has no action. What is being done, and by when?'); });
    if(risks.length > 3) out.push('You have ' + risks.length + ' risks and issues. The report carries the top three; the rest belong in the RAID log.');
    lines('done').forEach(function(x){ if(/^(held|attended|met with|discussed|worked on|continued|ongoing|progressed|looked at|reviewed)/i.test(x)) out.push('"' + x.slice(0, 50) + '" reads as activity. What came out of it?'); });
    if(!d.summary) out.push('No one-line summary. It\'s the line most readers stop at.');
    else if(d.summary.split(/\s+/).length > 35) out.push('Your one-line summary is ' + d.summary.split(/\s+/).length + ' words. Under 30 gets read.');
    var moved = dates.filter(function(r){ return r[1] && r[2] && r[1] !== r[2]; });
    if(moved.length && !lines('changes').length) out.push(moved[0][0] + ' moved from ' + moved[0][1] + ' to ' + moved[0][2] + ', but no change is recorded. Who agreed it?');
    if(moved.length && d.sched === 'Green') out.push('A milestone has moved but schedule is green. Is that inside tolerance? Say so if it is.');
    if(!lines('next').length) out.push('Nothing under "Next period". What will be finished, and by when?');
    if(!d.overall) out.push('No overall status set.');
    checks.innerHTML = out.length ? out.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('')
      : '<li class="ok">Nothing obvious to fix. Read it once as your sponsor would, then send it.</li>';
  }

  function fill(d){ F.forEach(function(k){ if(form.elements[k]) form.elements[k].value = d[k] || (k === 'format' ? 'status' : ''); }); render(); }
  function track(n){ if(window.gtag) window.gtag('event', n, {tool:'status_report'}); }
  function flash(b, t){ var o = b.textContent; b.textContent = t; setTimeout(function(){ b.textContent = o; }, 1600); }

  form.addEventListener('input', render);
  form.addEventListener('change', render);
  document.getElementById('rt-example').addEventListener('click', function(){ fill(EXAMPLE); track('tool_example'); });
  document.getElementById('rt-clear').addEventListener('click', function(){ try { localStorage.removeItem(KEY); } catch(e){} fill({}); });
  document.getElementById('rt-copy-text').addEventListener('click', function(){
    var b = this; navigator.clipboard.writeText(paper.innerText).then(function(){ flash(b, 'Copied'); track('tool_copy_text'); });
  });
  document.getElementById('rt-copy-html').addEventListener('click', function(){
    var b = this, html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5">' + paper.innerHTML
      .replace(/<span class="pill (\w)">/g, function(m, c){ return '<span style="font-weight:bold;color:' + ({g:'#2E8B57',a:'#B7791F',r:'#C2410C',n:'#777'}[c]) + '">'; })
      .replace(/<table>/g, '<table cellpadding="4" style="border-collapse:collapse">') + '</div>';
    if(window.ClipboardItem){
      navigator.clipboard.write([new ClipboardItem({'text/html': new Blob([html], {type:'text/html'}), 'text/plain': new Blob([paper.innerText], {type:'text/plain'})})])
        .then(function(){ flash(b, 'Copied, paste into your email'); track('tool_copy_html'); });
    } else { navigator.clipboard.writeText(paper.innerText).then(function(){ flash(b, 'Copied as text'); }); }
  });
  document.getElementById('rt-print').addEventListener('click', function(){ track('tool_print'); window.print(); });

  var saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch(e){}
  fill(saved || {});
})();
