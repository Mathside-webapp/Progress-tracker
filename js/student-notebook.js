// Student views use the same assignment, archive, draft and submission handlers as the teacher workspace.
window.MathsideNotebook = (() => {
  'use strict';
  const root = document.getElementById('studentApp');
  const get = id => document.getElementById(id);
  const view = get('nbView');
  const pages = {
    overview:['Home','house'], activities:['Task','check-square'], grades:['Progress','chart-bar'],
    calendar:['Calendar','calendar'], account:['Account','user']
  };
  const search = get('nbSearch');
  const icons = 'house check-square chart-bar calendar user list caret-right caret-left arrow-right sort-ascending check-circle pencil copy sign-out graduation-cap chalkboard-teacher identification-card chat-text arrow-left bell caret-down calendar-dots list-checks magnifying-glass x book-open clipboard-text'.split(' ');
  const icon = name => `<i aria-hidden="true" class="nb-icon" style="--position:${100*icons.indexOf(name)/(icons.length-1)}%"></i>`;
  function sticker(a) {
    const performance=isPerformanceTask(a);
    const label=workTypeLabel(a);
    return `<span class="nb-symbol ${performance?'nb-performance':'nb-activity'}" title="${label}" aria-label="${label}" role="img"></span>`;
  }
  const empty = s => `<p class="nb-empty">${s}</p>`;
  function emptyScene(scene,title,hint){
    return `<section class="nb-empty-scene" data-empty="${scene}">
      <img src="assets/portal/empty-${scene}.webp" alt="" width="546" height="280" decoding="async">
      <strong>${esc(title)}</strong><p>${esc(hint)}</p>
    </section>`;
  }
  function noSubmissions(){
    return emptyScene('submissions','No submissions yet','Your submitted work will appear here.');
  }
  const stamp = d => d ? new Date(d).getTime() : 0;
  const deadline = a => stamp(a.due_at) || Infinity;
  const byDate = (a,b) => deadline(a)-deadline(b) || stamp(b.created_at)-stamp(a.created_at);
  const format = (d,opt) => new Intl.DateTimeFormat('en-US',opt).format(d);
  const dayName = d => format(d,{weekday:'short'});
  const key = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const monthStart = d => new Date(d.getFullYear(),d.getMonth(),1);
  const startedKey = () => 'mathside:v8:started:'+state.user.id;
  const tabs = {ongoing:'To do',submitted:'Submitted',missed:'Missed'};
  let filter, kind, sort, cursor, selected, started;
  function reset(){
    filter='ongoing'; kind='all'; sort='due';
    cursor=monthStart(new Date()); selected='';
    try {started=new Set(JSON.parse(localStorage.getItem(startedKey())||'[]'));}
    catch {started=new Set();}
    get('nbCopyStatus').textContent='';
    search.value='';
  }
  const navigation = Object.entries(pages).map(([id,[title,symbol]]) =>
    `<button type="button" data-nb-go="${id}">${icon(symbol)}${title}</button>`).join('');
  get('nbNav').innerHTML=navigation;
  get('nbUserIcon').innerHTML=icon('user');
  search.insertAdjacentHTML('beforebegin',icon('magnifying-glass'));
  get('studentNotificationBtn').insertAdjacentHTML('afterbegin',icon('bell'));
  get('nbCopy').innerHTML=icon('copy');
  get('studentSignout').insertAdjacentHTML('afterbegin',icon('sign-out'));
  root.querySelectorAll('dt').forEach((el,i)=>el.insertAdjacentHTML('afterbegin',
    icon(['user','chalkboard-teacher','graduation-cap','identification-card'][i])));
  function status(a,p){
    if (p) {
      const late=stamp(p.live?.submitted_at || p.history?.submitted_at)>deadline(a);
      return [p.graded?'Graded':'Submitted',late?'Late':'',p.archived?'Archived':''].filter(Boolean).join(' · ');
    }
    if(studentClearedSubmission(a.id))return 'Cleared';
    if(deadline(a)<Date.now())return 'Missed';
    return started.has(a.id)?'In progress':'Not started';
  }
  const workAttr = a => `${isPerformanceTask(a)?'data-submit-performance':'data-answer-assignment'}="${esc(a.id)}"`;
  const canView = p => p.live && !p.archived && p.assignment && !studentRestoreLocked(p.assignment);
  const preview = p => `data-preview-response="${esc(p.live.id)}"`;
  const score = p => p.score==null?'':esc(p.maximum>0?`${p.score}/${p.maximum}`:`${p.score} pts`);
  function due(a){
    return a.due_at?`<span class="nb-date" title="${esc(formatDeadlineDate(a.due_at))}">Due ${formatStudentDate(a.due_at)}</span>`:'<span class="nb-date">No deadline</span>';
  }
  function openLabel(a){
    if(studentClearedSubmission(a.id))return 'Resubmit';
    if(isPerformanceTask(a))return 'View task';
    return started.has(a.id)?'Continue':'Start';
  }
  function nextCard(a){
    return `<button class="nb-upcoming" ${workAttr(a)}>
      <span class="nb-kind">${sticker(a)}${workTypeLabel(a)}</span>
      <b>${esc(a.title)}</b><span class="nb-when">${due(a)}</span></button>`;
  }
  function overviewStats(counts){
    const total=counts.ongoing+counts.submitted+counts.missed;
    const complete=total>0 && counts.submitted===total;
    const end=total?100*counts.submitted/total:0;
    // Reserve 100% and the star for students who submitted every task.
    const pct=complete?100:Math.min(99,Math.round(end));
    const middle=total?100*(counts.submitted+counts.ongoing)/total:0;
    return `<article class="nb-card nb-stats"><h2>Task overview <small>${total} ${total===1?'task':'tasks'}</small></h2>
      <div class="nb-ring${complete?' is-complete':''}" style="--done:${end}%;--open:${middle}%;--end:${total?100:0}%">
        <div><b>${total?pct+'%':'—'}</b><small>Submitted</small></div>
      </div><div class="nb-counts">${Object.entries(tabs).map(([id,label])=>
        `<button class="${id}" data-nb-tab="${id}"><span class="nb-mark" aria-hidden="true"></span><span>${label}</span><b>${counts[id]}</b>${icon('caret-right')}</button>`).join('')}</div></article>`;
  }
  function reminder(a){
    const d=new Date(a.due_at);
    return `<button class="nb-reminder" ${workAttr(a)}>
      ${sticker(a)}
      <strong>${esc(a.title)}<small>${workTypeLabel(a)} · ${format(d,{hour:'numeric',minute:'2-digit'})}</small></strong>
      <time datetime="${d.toISOString()}">${formatStudentDate(d)}</time></button>`;
  }
  function recordRow(p,graded=false){
    const a=p.assignment||p.history, date=p.live?.submitted_at || p.history?.submitted_at;
    return `<button class="nb-row nb-record${graded?' nb-scored':''}" ${canView(p)?preview(p):'disabled'}>
      ${sticker(a)}<b>${esc(a?.title||p.history?.title||'Saved work')}</b>
      <span>${p.archived?'Archived':graded?'':'Submitted'} ${formatStudentDate(date||p.when)}</span>
      ${graded?`<strong class="nb-tag">${score(p)||'Reviewed'}</strong>`:''}</button>`;
  }
  function heading(text,tab){
    return `<h2>${text}<button class="nb-link" data-nb-tab="${tab}">View all ${icon('arrow-right')}</button></h2>`;
  }
  function home(assignments,records){
    const now=new Date(), today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    const deadlines=new Set(assignments.filter(a=>a.due_at&&studentNeedsToSubmit(a)).map(a=>key(new Date(a.due_at))));
    const first=new Date(today); first.setDate(today.getDate()-today.getDay());
    const days=Array.from({length:7},(_,i)=>{
      const d=new Date(first);d.setDate(first.getDate()+i);
      return `<button aria-label="${formatStudentDate(d)}${deadlines.has(key(d))?', deadline':''}" class="${i===today.getDay()?'is-today':''} ${deadlines.has(key(d))?'has-due':''}" data-nb-date="${d.getTime()}">${dayName(d)}<b>${d.getDate()}</b></button>`;
    }).join('');
    const pending=assignments.filter(studentNeedsToSubmit).sort(byDate);
    const missed=pending.filter(a=>studentAssignmentState(a)==='missed');
    const [next,...rest]=pending.filter(a=>studentAssignmentState(a)==='ongoing');
    const note=records.find(p=>p.live?.feedback?.trim());
    const counts={ongoing:next?rest.length+1:0,submitted:records.length,missed:missed.length};
    const upcoming=next?[next,...rest]:[];
    const soon=upcoming.filter(a=>a.due_at).slice(0,2);
    const focus=next?`<div class="nb-kicker">${sticker(next)} Next task <span>${status(next)}</span></div>
      <h2 title="${esc(next.title)}">${esc(next.title)}</h2>
      <div class="nb-meta">${workTypeLabel(next)}<span>·</span>${due(next)}</div>
      <button class="nb-primary" ${workAttr(next)}>${openLabel(next)}${isPerformanceTask(next)?'':' activity'}</button>`:
      `<div class="nb-kicker">${icon(missed.length?'calendar':'check-circle')} Task status</div>
      <h2>${missed.length?'You have missed work':'You’re all caught up!'}</h2>
      <p>${missed.length?'Check which deadlines have passed.':'No pending tasks right now.'}</p>
      <button class="nb-primary" data-nb-tab="${missed.length?'missed':records.length?'submitted':'ongoing'}">${missed.length?'Review missed tasks':records.length?'View submissions':'View tasks'}</button>`;
    return `<div class="nb-board"><header class="nb-focus">${focus}</header>
      ${overviewStats(counts)}
      <div class="nb-stack nb-work">
      ${rest.length?`<section class="nb-up">${heading('Up next','ongoing')}<div>${rest.slice(0,3).map(nextCard).join('')}</div></section>`:''}
      <article class="nb-card nb-recent">${heading('Recently submitted','submitted')}
      ${records.slice(0,rest.length?3:6).map(p=>recordRow(p)).join('')||noSubmissions()}</article>
      </div><div class="nb-stack nb-planner">
      <article class="nb-card nb-week"><h2>This week<button class="nb-link" data-nb-go="calendar">Calendar ${icon('arrow-right')}</button></h2><div>${days}</div>
      ${soon.length?`<h3>Next deadlines</h3>${soon.map(reminder).join('')}`:emptyScene('deadlines','No upcoming deadlines','Your next due dates will appear here.')}</article>
      ${note?`<button class="nb-note nb-card" data-nb-go="grades"><strong>Teacher feedback ${icon('caret-right')}</strong>
      <span>${esc(note.assignment?.title||'Reviewed work')}</span><em>${esc(note.live.feedback)}</em></button>`:''}
      </div></div>`;
  }
  function taskRow({a,p}){
    const cleared=!p && studentClearedSubmission(a.id);
    const retry=p?.live?.resubmit_allowed && !studentRestoreLocked(a) && !p.archived && a.status==='published' && !a.archived_at;
    const action=p?(canView(p)?`<button class="nb-outline" ${preview(p)}>View</button>`:'') :
      `<button class="${started.has(a.id)?'nb-primary':'nb-outline'}" ${workAttr(a)}>${openLabel(a)}</button>`;
    return `<article class="nb-taskrow">${sticker(a)}<b>${esc(a.title)}</b>
      <span class="nb-type">${workTypeLabel(a)}</span>${due(a)}
      <span class="nb-status ${filter}">${status(a,p)} ${p?score(p):''}</span>
      <div class="nb-actions">${action}${retry?`<button class="nb-primary" ${workAttr(a)}>Resubmit</button>`:''}</div>
      ${cleared?`<div class="nb-cleared"><b>Reason for clearing</b><p>${esc(cleared.reason_text||'Your teacher cleared this submission.')}</p>
        ${cleared.teacher_note?`<p><b>Teacher note</b> ${esc(cleared.teacher_note)}</p>`:''}</div>`:''}</article>`;
  }
  function select(name,label,options,value,symbol=''){
    return `<label class="nb-select">${symbol?icon(symbol):''}<select aria-label="${label}" id="${name}">
      ${Object.entries(options).map(([k,v])=>`<option value="${k}" ${k===value?'selected':''}>${v}</option>`).join('')}
      </select>${icon('caret-down')}</label>`;
  }
  function emptyTasks(term,groups,assignments){
    // Search misses are not evidence that a student has no work.
    if(term)return empty('No matching tasks in this view.');
    const performance=kind==='performance_task';
    const type=performance?'performance tasks':'activities';
    if(filter==='submitted'){
      if(kind==='all')return noSubmissions();
      return emptyScene('submissions',performance?'No performance tasks submitted':'No activities submitted',
        'Your submitted '+type+' will appear here.');
    }
    if(filter==='missed'){
      const title=kind==='all'?'No missed tasks':'No missed '+type;
      const hint=groups.missed.length?'Choose All types to see other missed work.':
        groups.ongoing.length?'You haven’t missed any deadlines.':'You’re all caught up!';
      return emptyScene('missed',title,hint);
    }
    if(kind==='all'){
      return emptyScene('activities','No tasks to do',groups.missed.length?
        'Check the Missed tab for overdue work.':'New activities and performance tasks will appear here.');
    }
    const assigned=assignments.some(a=>workType(a)===kind);
    const title='No '+type+(assigned?' to do':' yet');
    const hint=groups.missed.some(({a})=>workType(a)===kind)?
      'Check the Missed tab for overdue work.':'New '+type+' will appear here.';
    return emptyScene(performance?'performance':'activities',title,hint);
  }
  function tasks(assignments,records){
    const groups={ongoing:[],submitted:[],missed:[]};
    for(const a of assignments)if(studentNeedsToSubmit(a))groups[studentAssignmentState(a)].push({a});
    for(const p of records)groups.submitted.push({a:p.assignment||{id:p.assignmentId,title:p.history?.title||'Saved work',status:'archived',work_type:p.history?.work_type},p});
    const term=search.value.trim().toLowerCase();
    if(term){
      for(const id of Object.keys(tabs))groups[id]=groups[id].filter(({a})=>String(a.title||'').toLowerCase().includes(term));
      if(document.activeElement===search&&!groups[filter].length)filter=Object.keys(tabs).find(id=>groups[id].length)||'ongoing';
    }
    const rows=groups[filter].filter(({a})=>kind==='all'||workType(a)===kind);
    const recent=({a,p})=>stamp(p?.live?.submitted_at || p?.history?.submitted_at || p?.when || a.created_at);
    rows.sort((x,y)=>sort==='title'?String(x.a.title||'').localeCompare(y.a.title||''):sort==='recent'?recent(y)-recent(x):byDate(x.a,y.a));
    return `<div class="nb-tools"><div class="nb-tabs">${Object.entries(tabs).map(([id,label])=>
      `<button data-nb-filter="${id}" aria-pressed="${filter===id}">${label} <b>${groups[id].length}</b></button>`).join('')}</div>
      <div class="nb-controls">${select('nbType','Filter by type',{all:'All types',written_work:'Activity',performance_task:'Performance Task'},kind)}
      ${select('nbSort','Sort tasks',{due:'Sort by: Due date',recent:'Sort by: Newest',title:'Sort by: Title'},sort,'sort-ascending')}</div></div>
      <section class="nb-card nb-tasks${rows.length?'':' nb-tasks-empty'}" aria-label="Tasks">
      ${rows.length?`<div class="nb-taskrow nb-labels"><span></span><b>Task name</b><b>Type</b><b>Due date</b><b>Status</b><b>Action</b></div>
        ${rows.map(taskRow).join('')}`:emptyTasks(term,groups,assignments)}</section>`;
  }
  function calendarMarker(items, done) {
    if (items.length > 1) return ['multiple',items.length+' tasks'];
    const a=items[0];
    if (!a) return ['', ''];
    if (done.has(a.id)) return ['past finished-day','Submitted'];
    if (studentAssignmentState(a)==='missed') return ['past late-day','Missed'];
    return [isPerformanceTask(a)?'perf':'',workTypeLabel(a)];
  }
  function calendar(assignments,records){
    const y=cursor.getFullYear(),m=cursor.getMonth(),now=new Date();
    const count=new Date(y,m+1,0).getDate(), offset=cursor.getDay();
    const done=new Map(records.map(p=>[p.assignmentId,p]));
    const month=assignments.filter(a=>a.due_at && +monthStart(new Date(a.due_at))===+cursor).sort(byDate);
    const dates=new Map();
    for(const a of month){
      const day=key(new Date(a.due_at));
      if(!dates.has(day))dates.set(day,[]);
      dates.get(day).push(a);
    }
    const days=Array.from({length:Math.ceil((offset+count)/7)*7},(_,i)=>{
      const n=i-offset+1, d=new Date(y,m,n);
      if(n<1||n>count)return '<span></span>';
      const day=key(d), today=day===key(now), items=dates.get(day)||[];
      const [kind,label]=calendarMarker(items,done);
      const marker=kind==='perf'?'PT':label||(today?'Today':'');
      const classes=[today?'is-today':'',items.length?'has-due':'',kind].filter(Boolean).join(' ');
      const ariaLabel=[formatStudentDate(d),today?'Today':'',label].filter(Boolean).join(', ');
      return `<button data-nb-day="${n}" class="${classes}" aria-label="${esc(ariaLabel)}" aria-pressed="${selected===day}"${today?' aria-current="date"':''}>${n}${marker?`<em>${marker}</em>`:''}</button>`;
    }).join('');
    const list=month.filter(a=>selected?key(new Date(a.due_at))===selected:!done.has(a.id)&&deadline(a)>=now);
    return `<div class="nb-cols nb-calendar"><article class="nb-card"><div class="nb-month">
      <button data-month="-1" aria-label="Previous month">${icon('caret-left')}</button>
      <h2>${format(cursor,{month:'long',year:'numeric'})}</h2>
      <button data-month="1" aria-label="Next month">${icon('caret-right')}</button></div>
      <div class="nb-grid">${'Sun Mon Tue Wed Thu Fri Sat'.split(' ').map(s=>`<b>${s}</b>`).join('')}${days}</div>
      <button class="nb-link" data-month="0">Today</button></article>
      <article class="nb-card"><h2>${selected?'Deadlines · '+formatStudentDate(new Date(selected+'T12:00:00')):'Upcoming deadlines'}
      ${selected?'<button class="nb-link" data-nb-day="0">Clear</button>':''}</h2>
      ${list.map(a=>{
        const p=done.get(a.id), time=format(new Date(a.due_at),{hour:'numeric',minute:'2-digit'});
        return `<button class="nb-row nb-agenda" ${p?canView(p)?preview(p):'disabled':workAttr(a)}>${sticker(a)}
          <b>${esc(a.title)}<small>${workTypeLabel(a)} · ${selected?status(a,p):time}</small></b>
          <span>${selected?time:formatStudentDate(a.due_at)}</span></button>`;
      }).join('')||emptyScene('deadlines',
        selected?'No deadlines on this day':'No upcoming deadlines this month',
        selected?'Select another date to check its deadlines.':'Select a date to check past work.')}</article></div>`;
  }
  function progress(records){
    const graded=records.filter(p=>p.graded).sort((a,b)=>stamp(b.when)-stamp(a.when));
    const comments=records.filter(p=>p.live?.feedback?.trim());
    return `<div class="nb-cols nb-progress"><article class="nb-card"><h2>${icon('chart-bar')} Competency tracker</h2>
      <div id="ctStudentContent" aria-live="polite"></div></article>
      <div class="nb-stack"><article class="nb-card"><h2>${icon('check-square')} Recent scores</h2>
        ${graded.slice(0,3).map(p=>recordRow(p,true)).join('')||empty('Scores appear after your teacher grades your work.')}
        ${graded.length>3?`<details><summary>All earlier scores</summary>${graded.slice(3).map(p=>recordRow(p,true)).join('')}</details>`:''}</article>
        <article class="nb-card nb-comments"><h2>${icon('pencil')} Teacher feedback</h2>
        ${comments.map((p,i)=>`<details ${i?'':'open'}><summary>${esc(p.assignment?.title||'Reviewed work')}</summary><p>${esc(p.live.feedback)}</p>
        ${canView(p)?`<button class="nb-link" ${preview(p)}>View work ${icon('arrow-right')}</button>`:''}</details>`).join('')||emptyScene('feedback','No feedback yet','Your teacher’s comments will appear here.')}</article></div></div>`;
  }
  // Competencies are calculated by the existing student RPC or its RLS-scoped fallback.
  function skills(target,items,level){
    target.innerHTML=items.map(c=>{
      const pct=Number.isFinite(c.percent)?Math.round(c.percent):null;
      return `<details><summary><b>${esc(c.name)}</b><progress max="100" value="${pct??0}" aria-label="${esc(c.name)}"></progress>
        <strong>${pct===null?'—':pct+'%'}</strong>${icon('caret-right')}</summary>
        <p>${esc(c.teacherLevel ? c.teacherLevel+' (teacher reviewed)' : level(pct))} · ${c.assessed} of ${c.total} assessed</p>
        ${c.teacherReason?`<p>${esc(c.teacherReason)}</p>`:''}
        ${c.history.map(h=>`<div class="nb-history">${esc(h.title)}${h.archived?' (Archived)':''}<b>${h.score==null?'Not graded':esc(h.score)+(h.max?' / '+esc(h.max):' pts')}</b></div>`).join('')}</details>`;
    }).join('')+'<small>Select a skill to see related work.</small>';
  }
  function show(page){
    if(!started)reset();
    if(page==='todo'||page==='performance')search.value='';
    if(page==='performance'){page='activities';kind='performance_task';filter='submitted';}
    if(page==='todo'){page='activities';filter='ongoing';kind='all';}
    if(page==='feedback'||page==='skills')page='grades';
    if(!Object.prototype.hasOwnProperty.call(pages,page))page='overview';
    if(page!=='activities')search.value='';
    const grade=studentClassForDashboard()?.grade_level||state.profile?.grade_level;
    const gradeLabel=grade?(/^grade/i.test(grade)?grade:'Grade '+grade):'';
    get('nbGrade').textContent=gradeLabel||'Account';
    get('nbAccountRole').textContent=gradeLabel?gradeLabel+' · Student':'Student';
    get('nbToday').innerHTML=icon('calendar')+format(new Date(),{weekday:'long',month:'long',day:'numeric',year:'numeric'});
    root.querySelectorAll('nav button').forEach(b=>{
      if(b.dataset.nbGo===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
    });
    get('nbAccount').hidden=page!=='account';
    const assignments=state.assignments.filter(a=>a.status==='published'&&!a.archived_at&&!(stamp(a.publish_at)>Date.now()));
    const records=studentActivityProgress().filter(p=>p.submitted && !(p.assignment?.status==='published' && studentClearedSubmission(p.assignmentId))).sort((a,b)=>
      stamp(b.live?.submitted_at||b.history?.submitted_at||b.when)-stamp(a.live?.submitted_at||a.history?.submitted_at||a.when));
    const title=pages[page][0];
    const header=`<h1 class="nb-banner"><img src="assets/portal/exi-${title.toLowerCase()}.webp"
      alt="${title}" width="1308" height="218" fetchpriority="high"></h1>`;
    if(page==='overview')view.innerHTML=header+home(assignments,records);
    if(page==='activities')view.innerHTML=header+tasks(assignments,records);
    if(page==='calendar')view.innerHTML=header+calendar(assignments,records);
    if(page==='account'){view.innerHTML=header;renderStudentAccount();}
    if(page==='grades'){view.innerHTML=header+progress(records);window.MathsideCompetencies?.renderStudent();}
    return page;
  }
  function navigate(page){
    showStudentPanel(page);
    get('studentMain').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  root.addEventListener('click',async event=>{
    const b=event.target.closest('button');
    if(!b)return;
    const data=b.dataset;
    if(data.nbGo||data.nbTab)search.value='';
    if(b.id==='spProfileOpen')return StudentUI.profile();
    if(b.id==='nbCopy'){
      const el=get('studentAccountUsername'), msg=get('nbCopyStatus');
      if(el.textContent==='—')return;
      try {await navigator.clipboard.writeText(el.textContent); msg.textContent='Username copied.';}
      catch {const r=document.createRange();r.selectNodeContents(el);window.getSelection().removeAllRanges();window.getSelection().addRange(r);msg.textContent='Username selected. Use Copy on your device.';}
      return;
    }
    if(data.nbGo){
      if(data.nbGo==='calendar'){cursor=monthStart(new Date());selected='';}
      if(data.nbGo!=='account')StudentUI.panelLoading('Opening '+pages[data.nbGo][0]+'…');
      navigate(data.nbGo);
      if(data.nbGo==='account')StudentUI.profile();
      return;
    }
    if(data.nbTab){kind='all';filter=data.nbTab;sort=filter==='submitted'?'recent':'due';return navigate('activities');}
    if(data.nbFilter){filter=data.nbFilter;showStudentPanel('activities');root.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});}
    if(data.nbDate){const d=new Date(+data.nbDate);cursor=monthStart(d);selected=key(d);navigate('calendar');}
    if(data.month||data.nbDay){
      if(data.month){
        cursor=+data.month?new Date(cursor.getFullYear(),cursor.getMonth()+Number(data.month),1):monthStart(new Date());
        selected='';
      } else {
        const d=key(new Date(cursor.getFullYear(),cursor.getMonth(),Number(data.nbDay)));
        selected=selected===d||data.nbDay==='0'?'':d;
      }
      showStudentPanel('calendar');
      root.querySelector(data.month?`[data-month="${data.month}"]`:`[data-nb-day="${data.nbDay}"]`)?.focus({preventScroll:true});
    }
    if(data.answerAssignment){
      started.add(data.answerAssignment);
      try {localStorage.setItem(startedKey(),JSON.stringify([...started]));}catch{}
    }
  });
  root.addEventListener('change',e=>{
    if(e.target.id==='nbSort')sort=e.target.value;
    else if(e.target.id==='nbType')kind=e.target.value;
    else return;
    showStudentPanel('activities');
    get(e.target.id)?.focus({preventScroll:true});
  });
  search.addEventListener('input',()=>{
    kind='all';
    showStudentPanel('activities');
    window.scrollTo(0,0);
  });
  search.addEventListener('keydown',e=>{
    if(e.key==='Enter')get('studentMain').focus();
  });
  get('answerModal').addEventListener('close',()=>{
    if(!root.hidden && ['overview','activities'].includes(activeStudentPanel))showStudentPanel(activeStudentPanel);
  });
  return {reset,show,skills};
})();
