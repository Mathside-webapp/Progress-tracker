// Student views use the same assignment, archive, draft and submission handlers as the teacher workspace.
window.MathsideNotebook = (() => {
  'use strict';
  const root = document.getElementById('studentApp');
  const get = id => document.getElementById(id);
  const view = get('nbView');
  const pages = {
    overview:['Home','house'], activities:['Task','check-square'], grades:['Progress','chart-bar'],
    calendar:['Calendar','calendar'], notebook:['Notebook','book-open'], account:['Account','user']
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
      <img src="assets/portal/empty-${scene}.webp" alt="" width="546" height="${({feedback:260,deadlines:260,activities:278,submissions:278})[scene]||280}" decoding="async">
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
    studyWorkspace.reset();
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
function makePractice(raw, previous="") {
  const s=String(raw||"").replace(/\\\(|\\\)|\\left|\\right|\\,/g,"").replace(/\\sqrt\s*\{(\d+)\}/g,"√$1").replace(/x\^\{2\}|x\^2/g,"x²").replace(/−/g,"-").replace(/\s+/g," ").trim().toLowerCase();
  const pick=(a)=>a[Math.floor(Math.random()*a.length)];
  let candidates=[];
  const add=(prompt,answer,solution)=>candidates.push({prompt,answer:String(answer),solution});
  const root=s.match(/^(?:simplify(?: the (?:following )?(?:radical|expression))?[: ]+)?√\s*\(?(\d+)\)?[.?!]?$/);
  const linear=s.match(/^(?:solve(?: for x)?[: ]+)?([+-]?\d*)\s*x\s*([+-])\s*(\d+)\s*=\s*([+-]?\d+)[.?!]?$/);
  const disc=s.match(/^(?:find|compute|calculate|determine)(?: the)? discriminant(?: of| for)?[: ]+([+-]?\d*)\s*x²\s*([+-])\s*(\d*)\s*x\s*([+-])\s*(\d+)\s*=\s*0[.?!]?$/);
  if(root && +root[1]>0 && +root[1]<=10000) {
    for(const k of [2,3,4,5,6,7,8,9])for(const n of [2,3,5,6,7]) {
      const rad=k*k*n;if(rad===+root[1]||rad>500)continue;
      add("Simplify √"+rad,k+"√"+n,"√"+rad+" = √("+k*k+" × "+n+") = "+k+"√"+n+".");
    }
  } else if(linear && linear[1]!== "0") {
    const a0=Number(linear[1]||1),b0=Number(linear[3])*(linear[2]==="-"?-1:1),c0=Number(linear[4]);
    if(!Number.isFinite(a0)||!a0)return null;
    for(const a of [2,3,4,5,6,7,8,9])for(const x of [-4,-3,-2,2,3,4,5,6,7,8]) {
      const b=pick([2,3,4,5,6,7,8,9])*(b0<0?-1:1),c=a*x+b;
      if(a===a0&&b===b0&&c===c0)continue;
      if((c0-b0)/a0<0&&x>0 || (c0-b0)/a0>0&&x<0)continue;
      add("Solve for x: "+a+"x "+(b<0?"− ":"+ ")+Math.abs(b)+" = "+c,x,a+"x = "+(c-b)+". Divide both sides by "+a+": x = "+x+".");
    }
  } else if(disc){
    const a0=Number(disc[1]||1),b0=Number(disc[3]||1)*(disc[2]==="-"?-1:1),c0=Number(disc[5])*(disc[4]==="-"?-1:1);
    for(const a of a0===1?[1]:[2,3,4])for(const b of [2,3,4,5,6,7,8,9])for(const c of [1,2,3,4,5,6]) {
      const bb=b0<0?-b:b,cc=c0<0?-c:c;
      if(a===a0&&bb===b0&&cc===c0)continue;
      add("Find the discriminant of "+(a===1?"":a)+"x² "+(bb<0?"− ":"+ ")+Math.abs(bb)+"x "+(cc<0?"− ":"+ ")+Math.abs(cc)+" = 0",bb*bb-4*a*cc,"D = b² − 4ac = ("+bb+")² − 4("+a+")("+cc+") = "+(bb*bb-4*a*cc)+".");
    }
  }
  const options=candidates.filter(x=>x.prompt!==previous);
  return options.length?pick(options):null;
}
function answerMatches(input, expected){
  const norm=x=>String(x).trim().toLowerCase().replace(/\\\(|\\\)/g,"").replace(/\\sqrt\s*\{(\d+)\}/g,"√$1").replace(/sqrt\s*\(?(\d+)\)?/g,"√$1").replace(/−/g,"-").replace(/^x\s*=\s*/,"").replace(/\s|\*/g,"");
  const a=norm(input),b=norm(expected);
  return a===b||(/^[+-]?\d+(?:\.\d+)?$/.test(a)&&/^[+-]?\d+(?:\.\d+)?$/.test(b)&&Number(a)===Number(b));
}
function createStudyWorkspace(){
  let owner="",data={notes:[],mistakes:{}},tab="notes",noteId="",mistakeId="",filter="",storageOK=true;
  let outbox={},migrated=false,timer=0,busy=false,lastRead=0,epoch=0,cloudState="Connecting…",noteAction=null,equationSession=null,savedNoteRange=null;
  const uid=()=>String(state.user?.id||"");
  const key=()=> "mathside:study-notebook:v1:"+owner;
  const uuid=()=>globalThis.crypto.randomUUID();
  const validId=id=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const alive=(id,rev)=>owner===id&&uid()===id&&epoch===rev&&state.profile?.role==="student";
  const write=()=>{if(!owner)return;try{localStorage.setItem(key(),JSON.stringify({...data,cloudOutbox:outbox,cloudMigrated:migrated}));storageOK=true;}catch{storageOK=false;}};
  function paintStatus(){
    for(const id of ["nbStudySaved","nbStudyCloud"]) {const el=get(id);if(el)el.textContent=status();}
  }
  function queue(table,row,op="upsert"){
    const k=table+":"+row.id;outbox[k]={table,row:{...row,student_id:owner},op};
    cloudState="Saving…";write();paintStatus();schedule(650);
  }
  function noteRow(n){return {id:n.id,title:n.title||"Untitled note",body:n.body||"",updated_at:n.updated||new Date().toISOString()};}
  function saveNote(n){queue("mathside_student_notes",noteRow(n));}
  function practiceRow(m,p,answer=null,correct=null){
    return {id:p.id,mistake_id:m.id,question_text:p.prompt,correct_answer:p.answer,solution_text:p.solution||"",student_answer:answer,is_correct:correct,created_at:p.created,answered_at:answer===null?null:new Date().toISOString()};
  }
  function prepare(m,previous=""){
    const p=makePractice(m.question,previous);if(!p)return null;
    return {...p,id:uuid(),created:new Date().toISOString(),answered:false};
  }
  function savePractice(m,p,answer=null,correct=null){if(validId(m.id))queue("mathside_practice_attempts",practiceRow(m,p,answer,correct));}
  function load(){
    const id=uid();if(id===owner)return;
    clearTimeout(timer);epoch++;noteAction=null;equationSession=null;savedNoteRange=null;owner=id;tab="notes";noteId="";mistakeId="";filter="";storageOK=true;
    outbox={};migrated=false;busy=false;lastRead=0;cloudState="Connecting…";data={notes:[],mistakes:{}};
    if(id)try{
      const d=JSON.parse(localStorage.getItem(key())||"{}");
      data.notes=Array.isArray(d.notes)?d.notes:[];
      data.mistakes=d.mistakes&&typeof d.mistakes==="object"?d.mistakes:{};
      outbox=d.cloudOutbox&&typeof d.cloudOutbox==="object"?d.cloudOutbox:{};
      migrated=Boolean(d.cloudMigrated);
      if(!migrated){
        for(const n of data.notes){if(!validId(n.id))n.id=uuid();}
      }
    }catch{storageOK=false;}
  }
  function schedule(delay=0){
    clearTimeout(timer);if(!owner)return;
    timer=setTimeout(()=>{void cloudSync();},delay);
  }
  async function readAll(table,fields,id,active=false){
    const result=[];
    for(let offset=0;;offset+=500){
      let q=db.from(table).select(fields).eq("student_id",id).order("id",{ascending:true});
      if(active)q=q.eq("is_active",true);
      const {data:rows,error}=await q.range(offset,offset+499);
      if(error)throw error;
      result.push(...(rows||[]));if((rows||[]).length<500)return result;
    }
  }
  async function cloudSync(){
    load();const id=owner,rev=epoch;
    if(!id||!db||!alive(id,rev)||busy)return;
    busy=true;cloudState="Syncing…";paintStatus();
    try{
      if(!migrated){
        const legacy=data.notes.filter(n=>!outbox["mathside_student_notes:"+n.id]).map(n=>({...noteRow(n),student_id:id}));
        for(let i=0;i<legacy.length;i+=100){
          if(!alive(id,rev))return;
          const {error}=await db.from("mathside_student_notes").upsert(legacy.slice(i,i+100),{onConflict:"id",ignoreDuplicates:true});
          if(error)throw error;
        }
        if(!alive(id,rev))return;
        migrated=true;write();
      }
      for(const [k,item] of Object.entries(outbox)){
        if(!alive(id,rev))return;
        if(!["mathside_student_notes","mathside_practice_attempts"].includes(item.table)||item.row.student_id!==id)continue;
        const query=item.op==="delete"?db.from(item.table).delete().eq("id",item.row.id).eq("student_id",id):db.from(item.table).upsert(item.row,{onConflict:"id"});
        const {error}=await query;if(error)throw error;
        if(!alive(id,rev))return;
        if(outbox[k]===item)delete outbox[k];write();
      }
      if(!alive(id,rev))return;
      const [notes,mistakes,attempts]=await Promise.all([
        readAll("mathside_student_notes","id,title,body,updated_at",id),
        readAll("mathside_student_mistakes","id,assignment_id,submission_id,question_id,attempt_count,activity_title,question_position,question_text,student_answer,teacher_comment,recorded_at",id,true),
        readAll("mathside_practice_attempts","id,mistake_id,question_text,correct_answer,solution_text,student_answer,is_correct,created_at,answered_at",id)
      ]);
      if(!alive(id,rev))return;
      const localNotes=new Map(data.notes.map(n=>[n.id,n]));
      const merged=new Map(notes.map(n=>[n.id,{id:n.id,title:n.title,body:n.body,updated:n.updated_at}]));
      for(const item of Object.values(outbox)){
        if(item.table!=="mathside_student_notes")continue;
        if(item.op==="delete")merged.delete(item.row.id);
        else if(localNotes.has(item.row.id))merged.set(item.row.id,localNotes.get(item.row.id));
      }
      data.notes=[...merged.values()];
      const allAttempts=new Map(attempts.map(a=>[a.id,a]));
      for(const item of Object.values(outbox))if(item.table==="mathside_practice_attempts"&&item.op==="upsert")allAttempts.set(item.row.id,item.row);
      const grouped=new Map();
      for(const a of allAttempts.values()){if(!grouped.has(a.mistake_id))grouped.set(a.mistake_id,[]);grouped.get(a.mistake_id).push(a);}
      const result={};
      for(const row of mistakes){
        const list=(grouped.get(row.id)||[]).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))||String(b.id).localeCompare(String(a.id)));
        const latest=list[0];
        const m={id:row.id,assignmentId:row.assignment_id,attemptId:row.submission_id,title:row.activity_title,position:row.question_position,question:row.question_text,answer:row.student_answer||"",comment:row.teacher_comment||"",date:row.recorded_at,tries:list.filter(a=>a.answered_at).length,correct:list.filter(a=>a.is_correct===true).length,last:latest?.answered_at?(latest.is_correct?"Correct! Well done.":"Not quite. Try again or view the solution."):null};
        m.practice=latest?{id:latest.id,prompt:latest.question_text,answer:latest.correct_answer,solution:latest.solution_text,created:latest.created_at,answered:!!latest.answered_at}:prepare(m);
        result[m.id]=m;
        if(!latest&&m.practice)savePractice(m,m.practice);
      }
      data.mistakes=result;lastRead=Date.now();cloudState=Object.keys(outbox).length?"Saving…":"Synced to Mathside";write();
      const panel=get("nbStudyWorkspace");
      if(panel&&!isEditing())redraw();
      paintStatus();
    }catch(error){
      if(alive(id,rev)){cloudState=Object.keys(outbox).length?"Not synced — retrying when connected":"Offline or sync unavailable";console.warn("Notebook sync:",error);write();paintStatus();}
    }finally{
      if(alive(id,rev)){busy=false;if(Object.keys(outbox).length)schedule(cloudState.startsWith("Not synced")?15000:700);}
    }
  }
  function sync(){
    load();if(!owner||state.profile?.role!=="student")return;
    if(!busy&&(!lastRead||Date.now()-lastRead>15000))schedule(0);
  }
  window.addEventListener("online",()=>{if(uid()===owner)schedule(0);});
  const banner=()=>`<h1 class="nb-banner nb-notebook-banner" hidden><img src="assets/portal/exi-notebook.webp?v=77" alt="Notebook" width="1308" height="218" fetchpriority="high" onload="this.parentElement.hidden=false;this.parentElement.nextElementSibling.hidden=true"></h1><div class="nb-study-banner"><div><h1>Notebook</h1><p>Your personal space to learn and review.</p></div><div class="nb-study-art" aria-hidden="true"><span class="nb-study-art-math"></span><span class="nb-study-art-calendar"></span><span class="nb-study-art-geometry"></span></div></div>`;
  const status=()=>storageOK?cloudState:cloudState+" · Local storage unavailable";
  const fmt=d=>d?formatStudentDate(d):"";

  // Keep the existing text-column format: ordinary prose + \( LaTeX \).
  // Chips are atomic, escaped DOM elements; only their original LaTeX is saved.
  const NOTE_LIMIT=50000;
  const mathToken=/\\\(([\s\S]*?)\\\)/g;
  const forbiddenMath=/\\(?:href|url|html\w*|includegraphics|class|style|cssId|require|input|write|def|newcommand|renewcommand)\b/i;
  const wrapEquation=latex=>"\\("+latex+"\\)";
  function equationHTML(latex){
    const safe=esc(latex);
    const visible=forbiddenMath.test(latex)?safe:'<math-span>'+safe+'</math-span>';
    return '<button type="button" class="nb-note-equation" contenteditable="false" data-study-equation="'+safe+'" aria-label="Edit equation: '+safe+'" title="Edit equation">'+visible+'</button>';
  }
  function noteBodyHTML(body){
    const source=String(body||"");
    let result="",last=0;
    for(const m of source.matchAll(mathToken)){
      result+=esc(source.slice(last,m.index))+equationHTML(m[1]);last=m.index+m[0].length;
    }
    return result+esc(source.slice(last));
  }
  const isBlock=node=>node.nodeType===1&&/^(DIV|P|LI|UL|OL|PRE|BLOCKQUOTE|H[1-6])$/.test(node.tagName);
  function readNoteDOM(node){
    if(node.nodeType===3)return node.nodeValue||"";
    if(node.nodeType===1&&node.hasAttribute("data-study-equation"))return wrapEquation(node.dataset.studyEquation);
    if(node.nodeType===1&&node.tagName==="BR")return "\n";
    const children=[...node.childNodes];
    if(children.length===1&&children[0].nodeName==="BR")return "";
    let text="",previousBlock=false,seen=false;
    for(const child of children){
      const block=isBlock(child);
      if(seen&&(block||previousBlock))text+="\n";
      text+=readNoteDOM(child);previousBlock=block;seen=true;
    }
    return text;
  }
  function noteEditor(){return get("nbStudyBody");}
  function belongsToEditor(editor,range){
    return Boolean(editor&&range&&editor.contains(range.startContainer)&&editor.contains(range.endContainer)&&
      !(range.startContainer.nodeType===1?range.startContainer:range.startContainer.parentElement)?.closest("[data-study-equation]")&&
      !(range.endContainer.nodeType===1?range.endContainer:range.endContainer.parentElement)?.closest("[data-study-equation]"));
  }
  function captureNoteRange(){
    const editor=noteEditor(),selection=window.getSelection();
    if(selection?.rangeCount){
      const range=selection.getRangeAt(0);
      if(belongsToEditor(editor,range))savedNoteRange=range.cloneRange();
    }
  }
  document.addEventListener("selectionchange",captureNoteRange);
  function noteRange(editor){
    captureNoteRange();
    if(belongsToEditor(editor,savedNoteRange))return savedNoteRange.cloneRange();
    const range=document.createRange();range.selectNodeContents(editor);range.collapse(false);return range;
  }
  function restoreNoteRange(editor,range){
    if(!editor?.isConnected)return;
    editor.focus({preventScroll:true});
    const selected=belongsToEditor(editor,range)?range:document.createRange();
    if(!belongsToEditor(editor,range)){selected.selectNodeContents(editor);selected.collapse(false);}
    const selection=window.getSelection();selection?.removeAllRanges();selection?.addRange(selected);
    savedNoteRange=selected.cloneRange();
  }
  function noteLengthWarning(){toast("Notes can contain up to 50,000 characters. Shorten the note before adding more.","orange","Notebook");}
  function replaceNoteRange(editor,range,html,raw){
    if(!belongsToEditor(editor,range))return null;
    if(readNoteDOM(editor).length-readNoteDOM(range.cloneContents()).length+raw.length>NOTE_LIMIT){
      noteLengthWarning();return null;
    }
    const template=document.createElement("template");template.innerHTML=html;
    const fragment=template.content,last=fragment.lastChild;
    range.deleteContents();
    if(last){range.insertNode(fragment);range.setStartAfter(last);}
    range.collapse(true);
    savedNoteRange=range.cloneRange();
    editor.dispatchEvent(new Event("input",{bubbles:true}));
    return savedNoteRange;
  }
  function insertNoteText(editor,text){
    const range=replaceNoteRange(editor,noteRange(editor),noteBodyHTML(text),text);
    if(range)restoreNoteRange(editor,range);
  }
  function isEditing(){
    const panel=get("nbStudyWorkspace"),active=document.activeElement;
    return Boolean(equationSession||(panel?.contains(active)&&(active?.matches("input,textarea,select,[contenteditable=true]")||active?.closest("#nbStudyBody,.nb-study-toolbar"))));
  }
  function openNoteEquation(n,chip=null){
    const editor=noteEditor();
    if(!editor||!n||noteAction||equationSession||!alive(owner,epoch))return;
    const id=owner,rev=epoch,targetId=n.id;
    let range=noteRange(editor);
    if(chip){
      range=document.createRange();range.selectNode(chip);
    }
    const session={};equationSession=session;
    const valid=()=>alive(id,rev)&&noteId===targetId&&editor.isConnected&&editor===noteEditor();
    const finish=(html,raw)=>{
      if(!valid())return true;
      const updated=replaceNoteRange(editor,range,html,raw);
      if(!updated)return false;
      range=updated.cloneRange();return true;
    };
    openMathKeyboard(editor,"Notebook",{
      initialValue:chip?.dataset.studyEquation||"",
      description:chip?"Edit the equation in your notebook.":"Write an equation to insert into your note.",
      insertLabel:chip?"Update equation":"Insert equation",
      onInsert(latex){
        if(forbiddenMath.test(latex)||/\\[()]/.test(latex)||latex.length>NOTE_LIMIT){
          toast("Use mathematical symbols and expressions only.","orange","Notebook");return false;
        }
        if(/\{\s*\}/.test(latex)){toast("Fill in all empty parts of the equation before inserting it.","orange","Notebook");return false;}
        return finish(equationHTML(latex),wrapEquation(latex));
      },
      onRemove:chip?()=>finish("",""):null,
      onClose(){
        if(equationSession===session)equationSession=null;
        if(valid())restoreNoteRange(editor,range);
      }
    });
  }
  function notes(){
    const sorted=[...data.notes].sort((a,b)=>String(b.updated).localeCompare(String(a.updated)));
    const shown=sorted.filter(n=>(n.title+" "+n.body).toLowerCase().includes(filter.toLowerCase()));
    const n=data.notes.find(n=>n.id===noteId)||shown[0];noteId=n?.id||"";
    return `<div class="nb-study-columns"><section class="nb-card nb-study-list"><div class="nb-study-head"><h2>My notes</h2><button class="nb-primary" data-study-action="new">+ New note</button></div><input class="nb-study-input" id="nbStudyFilter" aria-label="Search notes" placeholder="Search notes…" value="${esc(filter)}"><div class="nb-study-rows">${shown.map(x=>`<button class="nb-study-row" data-study-note="${esc(x.id)}" aria-pressed="${x.id===noteId}"><span class="nb-study-list-icon">${icon("book-open")}</span><span><b>${esc(x.title||"Untitled note")}</b><small>${esc(fmt(x.updated))}</small></span>${icon("caret-right")}</button>`).join("")||`<p class="nb-study-empty">${filter?"No matching notes.":"No notes yet. Create your first note."}</p>`}</div></section><section class="nb-card nb-study-detail">${n?`<div class="nb-study-head"><input class="nb-study-title" id="nbStudyTitle" aria-label="Note title" maxlength="160" value="${esc(n.title)}" placeholder="Untitled note"><small id="nbStudySaved" role="status">${esc(status())}</small></div><div class="nb-study-toolbar"><button type="button" class="nb-outline nb-equation-insert" data-study-action="equation"><span aria-hidden="true">ƒx</span> Insert equation</button>${["√","²","π","θ","×","÷","−","±","•"].map(v=>`<button type="button" class="nb-outline" data-study-symbol="${esc(v)}" aria-label="Insert ${esc(v)}">${esc(v)}</button>`).join("")}</div><p class="nb-study-math-hint" id="nbStudyMathHint">Write your notes normally. Tap an equation to edit it.</p><div class="nb-study-editor" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Note content" aria-describedby="nbStudyMathHint" id="nbStudyBody" data-placeholder="Start writing your notes…" data-empty="${!n.body}">${noteBodyHTML(n.body)}</div><div class="nb-study-actions"><button class="nb-primary" data-study-action="save">Save note</button><button class="nb-outline" data-study-action="delete">Delete note</button></div>`:`<div class="nb-study-empty"><span class="nb-study-art-small"></span><h2>Make it yours</h2><p>Write formulas, lesson summaries and your own examples.</p><button class="nb-primary" data-study-action="new">+ New note</button></div>`}</section></div>`;
  }
  function mistakes(){
    const all=Object.values(data.mistakes).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    const topics=[...new Set(all.map(x=>x.title))].sort();
    const list=all.filter(x=>!filter||x.title===filter);
    const m=list.find(x=>x.id===mistakeId)||list[0];mistakeId=m?.id||"";
    return `<div class="nb-study-columns"><section class="nb-card nb-study-list"><div class="nb-study-head"><h2>My mistakes <span class="nb-study-count">${all.length}</span></h2></div><select id="nbStudyTopic" class="nb-study-input" aria-label="Filter by activity"><option value="">All activities</option>${topics.map(t=>`<option value="${esc(t)}" ${t===filter?"selected":""}>${esc(t)}</option>`).join("")}</select><div class="nb-study-rows">${list.map(x=>`<button class="nb-study-row" data-study-mistake="${esc(x.id)}" aria-pressed="${x.id===mistakeId}"><span class="nb-study-list-icon">${icon("clipboard-text")}</span><span><b>${esc(x.title)}</b><small>Question ${esc(x.position)} · ${esc(fmt(x.date))}</small></span><span class="nb-study-pill ${x.correct?"done":""}">${x.correct?"Practiced":"Not practiced"}</span></button>`).join("")||`<div class="nb-study-empty"><span class="nb-study-art-small"></span><p>${filter?"No mistakes for this activity.":"No checked mistakes yet. Incorrect answers from graded activities will appear here automatically."}</p></div>`}</div></section><section class="nb-card nb-study-detail">${m?`<div class="nb-study-head"><div><h2>${esc(m.title)}</h2><small>Question ${esc(m.position)}</small></div><span class="nb-study-pill">Optional practice</span></div><div class="nb-study-compare"><article class="nb-study-original"><h3>Your original mistake</h3><p class="nb-study-question">${richMath(m.question)}</p><small>Your answer</small><p class="nb-study-wrong">${richStudentAnswer(m.answer||"No answer")}</p>${m.comment?`<small>Teacher comment</small><p>${esc(m.comment)}</p>`:""}</article><article class="nb-study-similar"><h3>Similar question</h3>${m.practice?`<p class="nb-study-question">${esc(m.practice.prompt)}</p><small>Automatically prepared · Not graded</small>`:`<p>A verified similar question is not available for this question type yet.</p><small>Review your original question and teacher feedback.</small>`}</article></div>${m.practice?`<label class="nb-study-answer-label" for="nbStudyAnswer">Your practice answer</label><div class="nb-study-answer"><input id="nbStudyAnswer" class="nb-study-input" placeholder="Enter your answer…" autocomplete="off" maxlength="300"><button class="nb-primary" data-study-action="check">Check answer</button></div><p id="nbStudyResult" role="status" class="nb-study-result">${m.last?esc(m.last):""}</p><div class="nb-study-actions"><button class="nb-outline" data-study-action="another">${icon("arrow-right")} Generate another</button><button class="nb-outline" data-study-action="solution">${icon("book-open")} Show solution</button></div><div id="nbStudySolution" class="nb-study-solution" hidden>${esc(m.practice.solution)}</div>`:""}<small>Practice is optional. It does not affect grades or deadlines.</small>`:`<div class="nb-study-empty"><h2>Review at your own pace</h2><p>Choose a recorded mistake to view it and try a similar question when available.</p></div>`}</section></div>`;
  }
  function render(){
    load();return `${banner()}<div id="nbStudyWorkspace"><div class="nb-study-cloud" style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 8px"><small id="nbStudyCloud" role="status">${esc(status())}</small><button class="nb-link" data-study-action="sync">Sync now</button></div><nav class="nb-card nb-study-tabs" aria-label="Notebook sections"><button data-study-tab="notes" aria-pressed="${tab==="notes"}">${icon("book-open")} My notes</button><button data-study-tab="mistakes" aria-pressed="${tab==="mistakes"}">${icon("x")} Mistakes</button></nav>${tab==="notes"?notes():mistakes()}</div>`;
  }
  function redraw(focusId){
    const v=get("nbStudyWorkspace");if(!v)return;
    savedNoteRange=null;
    v.innerHTML=`<div class="nb-study-cloud" style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 8px"><small id="nbStudyCloud" role="status">${esc(status())}</small><button class="nb-link" data-study-action="sync">Sync now</button></div><nav class="nb-card nb-study-tabs" aria-label="Notebook sections"><button data-study-tab="notes" aria-pressed="${tab==="notes"}">${icon("book-open")} My notes</button><button data-study-tab="mistakes" aria-pressed="${tab==="mistakes"}">${icon("x")} Mistakes</button></nav>${tab==="notes"?notes():mistakes()}`;
    if(focusId)get(focusId)?.focus({preventScroll:true});
  }
  // Only explicit note actions open a modal; typing keeps the existing silent autosave.
  // The outbox remains the source of truth for offline edits and server acknowledgement.
  async function waitForNoteSync(id,rev,noteKey){
    if(!navigator.onLine||!db)return "pending";
    schedule(0);
    const deadline=Date.now()+10000;
    while(alive(id,rev)){
      if(!outbox[noteKey])return "synced";
      if(!navigator.onLine||(!busy&&cloudState.startsWith("Not synced"))||Date.now()>=deadline)return "pending";
      await sleep(100);
    }
    return "cancelled";
  }
  async function runNoteAction(action,n){
    if(noteAction||!owner||!alive(owner,epoch)||((action==="save"||action==="delete")&&!n))return;
    const token={},id=owner,rev=epoch;
    noteAction=token;
    let targetId=n?.id, outcome="cancelled";
    const labels={new:"Creating your note…",save:"Saving your note…",delete:"Deleting your note…"};
    try{
      if(action==="delete"&&!await StudentUI.confirmNoteDelete(n.title)){
        if(alive(id,rev)&&noteId===targetId)get("nbStudyWorkspace")?.querySelector('[data-study-action="delete"]')?.focus({preventScroll:true});
        return;
      }
      if(!alive(id,rev))return;
      await withLoading(labels[action],"Please wait while Mathside updates your notebook.",async()=>{
        if(action==="new"){
          targetId=uuid();
          const note={id:targetId,title:"Untitled note",body:"",updated:new Date().toISOString()};
          data.notes.push(note);noteId=targetId;filter="";saveNote(note);
        }else if(action==="save"){
          saveNote(n);
        }else{
          data.notes=data.notes.filter(x=>x.id!==targetId);
          if(noteId===targetId)noteId="";
          queue("mathside_student_notes",{id:targetId},"delete");
        }
        redraw();
        outcome=await waitForNoteSync(id,rev,"mathside_student_notes:"+targetId);
      });
      if(!alive(id,rev)||!get("nbStudyWorkspace"))return;
      if(outcome==="pending"){
        const detail=storageOK
          ? "Your change is saved on this device and will sync automatically when the connection is available."
          : "Your change has not synced, and local storage is unavailable. Keep Mathside open and use Sync now to retry.";
        await StudentUI.message(detail,storageOK?"warning":"danger","Note sync pending");
      }
      if(action==="new"&&noteId===targetId&&alive(id,rev)){
        const input=get("nbStudyTitle");input?.focus({preventScroll:true});input?.select();
      }
    }catch(error){
      console.warn("Notebook action:",error);
      if(alive(id,rev)&&get("nbStudyWorkspace"))await StudentUI.message("Check your connection and use Sync now to retry.","danger","Unable to update note");
    }finally{
      if(noteAction===token)noteAction=null;
    }
  }
  root.addEventListener("click",e=>{
    const b=e.target.closest("#nbStudyWorkspace button");if(!b)return;
    const d=b.dataset;
    if(d.studyTab){tab=d.studyTab;filter="";redraw();return;}
    if(d.studyNote){noteId=d.studyNote;redraw();return;}
    if(d.studyMistake){mistakeId=d.studyMistake;redraw();return;}
    const n=data.notes.find(x=>x.id===noteId),m=data.mistakes[mistakeId];
    if(b.hasAttribute("data-study-equation")&&n){openNoteEquation(n,b);return;}
    if(d.studyAction==="equation"&&n){openNoteEquation(n);return;}
    if(d.studySymbol&&n){const t=noteEditor();if(t)insertNoteText(t,d.studySymbol);return;}
    switch(d.studyAction){
      case "new":case "save":case "delete":void runNoteAction(d.studyAction,n);break;
      case "sync":schedule(0);break;
      case "check":{const input=get("nbStudyAnswer"),result=get("nbStudyResult");if(!m?.practice||!input?.value.trim()){if(result)result.textContent="Enter an answer first.";break;}const ok=answerMatches(input.value,m.practice.answer);if(!validId(m.id)){if(result)result.textContent="Connect to Mathside to sync this mistake before practicing.";schedule(0);break;}if(m.practice.answered)m.practice={...m.practice,id:uuid(),created:new Date().toISOString(),answered:false};savePractice(m,m.practice,input.value.trim(),ok);m.practice.answered=true;m.tries=(m.tries||0)+1;if(ok)m.correct=(m.correct||0)+1;m.last=ok?"Correct! Well done.":"Not quite. Try again or view the solution.";write();if(result){result.textContent=m.last;result.classList.toggle("correct",ok);}if(ok){const row=[...root.querySelectorAll("[data-study-mistake]")].find(x=>x.dataset.studyMistake===m.id);const pill=row?.querySelector(".nb-study-pill");if(pill){pill.textContent="Practiced";pill.classList.add("done");}}break;}
      case "another":if(m?.practice&&validId(m.id)){const p=prepare(m,m.practice.prompt);if(p){m.practice=p;m.last=null;savePractice(m,p);redraw("nbStudyAnswer");}}break;
      case "solution":{const s=get("nbStudySolution");if(s){s.hidden=!s.hidden;b.textContent=s.hidden?"Show solution":"Hide solution";}break;}
    }
  });
  root.addEventListener("input",e=>{
    if(!e.target.closest("#nbStudyWorkspace"))return;
    if(e.target.id==="nbStudyFilter"){const pos=e.target.selectionStart;filter=e.target.value;redraw("nbStudyFilter");get("nbStudyFilter")?.setSelectionRange(pos,pos);return;}
    const n=data.notes.find(x=>x.id===noteId);
    if(n&&["nbStudyTitle","nbStudyBody"].includes(e.target.id)){
      if(e.target.id==="nbStudyTitle")n.title=e.target.value;
      else{
        const editor=e.target,body=readNoteDOM(editor);
        if(body.length>NOTE_LIMIT){
          editor.innerHTML=noteBodyHTML(n.body);editor.dataset.empty=String(!n.body);savedNoteRange=null;
          restoreNoteRange(editor,null);noteLengthWarning();return;
        }
        editor.dataset.empty=String(!body);
        if(body===n.body)return;
        n.body=body;
      }
      n.updated=new Date().toISOString();saveNote(n);const s=get("nbStudySaved");if(s)s.textContent=status();
      const row=[...root.querySelectorAll("[data-study-note]")].find(x=>x.dataset.studyNote===n.id);if(row){row.querySelector("b").textContent=n.title||"Untitled note";row.querySelector("small").textContent=fmt(n.updated);}
    }
  });

  root.addEventListener("pointerdown",e=>{
    if(e.target.closest("#nbStudyWorkspace .nb-study-toolbar"))captureNoteRange();
  });
  root.addEventListener("paste",e=>{
    const editor=noteEditor();if(!editor?.contains(e.target))return;
    e.preventDefault();if(e.clipboardData)insertNoteText(editor,e.clipboardData.getData("text/plain"));
  });
  root.addEventListener("drop",e=>{
    const editor=noteEditor();if(!editor?.contains(e.target))return;
    e.preventDefault();
    const text=e.dataTransfer?.getData("text/plain");
    if(text){
      const range=document.caretRangeFromPoint?.(e.clientX,e.clientY);
      if(belongsToEditor(editor,range))savedNoteRange=range;
      const selection=window.getSelection();selection?.removeAllRanges();
      insertNoteText(editor,text);
    }
  });
  for(const type of ["copy","cut"])root.addEventListener(type,e=>{
    const editor=noteEditor();if(!editor?.contains(e.target))return;
    const range=noteRange(editor);if(range.collapsed||!e.clipboardData)return;
    e.preventDefault();e.clipboardData.setData("text/plain",readNoteDOM(range.cloneContents()));
    if(type==="cut"){
      const next=replaceNoteRange(editor,range,"","");
      if(next)restoreNoteRange(editor,next);
    }
  });
  root.addEventListener("change",e=>{if(e.target.id==="nbStudyTopic"){filter=e.target.value;redraw("nbStudyTopic");}});
  root.addEventListener("keydown",e=>{if(e.target.id==="nbStudyAnswer"&&e.key==="Enter"){e.preventDefault();root.querySelector('[data-study-action="check"]')?.click();}});
  return {sync,render,isEditing,reset(){clearTimeout(timer);epoch++;equationSession=null;savedNoteRange=null;owner="";load();}};
}
  const studyWorkspace=createStudyWorkspace();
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
    studyWorkspace.sync(records);
    if(page==='notebook'){
      if(!get('nbStudyWorkspace')||!studyWorkspace.isEditing())view.innerHTML=studyWorkspace.render();
      return page;
    }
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
      return navigate(data.nbGo);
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
