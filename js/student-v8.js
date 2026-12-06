/* Student V8: a presentation layer over the original classroom workflow. */
(() => {
  'use strict';
  const shell = document.getElementById('studentApp');
  const iconPaths = {
    task:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h5"/>',
    calendar:'<rect x="3" y="5" width="18" height="17" rx="2"/><path d="M7 2v6M17 2v6M3 11h18"/>'
  };
  const icon = name => `<svg class="v8-icon" viewBox="0 0 24 24" aria-hidden="true">${iconPaths[name] || iconPaths.task}</svg>`;
  const empty = (title,body) => `<div class="v8-empty"><b>${esc(title)}</b>${esc(body)}</div>`;
  function emptyTasks(label, filter, hasTasks, searching = false) {
    if (!hasTasks) return empty(`No ${label} yet.`, `Your teacher’s ${label} will appear here once posted.`);
    if (searching) return empty(`No matching ${label}.`, 'Try another search term or status.');
    const status = { ongoing: 'pending', submitted: 'submitted', missed: 'missed' }[filter];
    return empty(`No ${status || 'matching'} ${label}.`, 'Select another status to see your work.');
  }
  const date = value => value && Number.isFinite(new Date(value).getTime()) ? new Date(value) : null;
  const formatDate = value => date(value) ? new Intl.DateTimeFormat('en',{month:'short',day:'numeric',year:'numeric'}).format(date(value)) : '';
  const startedKey = () => `mathside:v8:started:${state.user?.id || 'guest'}`;
  let expandedGrades=false;
  function readLocal(key,fallback=null) { try {return JSON.parse(localStorage.getItem(key)) ?? fallback;} catch {return fallback;} }
  function startedIds() { const ids=readLocal(startedKey(),[]);return Array.isArray(ids)?ids.filter(x=>typeof x==='string'):[]; }
  function kind(a) {
    const source=String(a.activity_type || a.type || a.title || '').toLowerCase();
    if(/quiz|exam|test/.test(source))return {color:'purple',label:'Quiz'};
    if(/performance|project/.test(source))return {color:'green',label:'Performance Task'};
    if(/trigonometry/.test(source))return {color:'green',label:'Practice Activity'};
    return {color:'blue',label:'Practice Activity'};
  }
  function status(a) {
    const sub=submissionFor(a.id);
    if (a.status==='published' && studentClearedSubmission(a.id)) return {key:'cleared',label:'Cleared — Resubmit'};
    if(!sub && studentHasRecordedSubmission(a.id)) return {key:'submitted',label:a.status==='archived'?'Submitted · Archived':'Submitted'};
    if(sub){
      const submittedAt=date(sub.submitted_at), dueAt=date(a.due_at);
      const late=Boolean(submittedAt && dueAt && submittedAt.getTime()>dueAt.getTime());
      if(late)return {key:'late',label:a.status==='archived'?'Submitted Late · Archived':'Submitted Late'};
      return {key:'submitted',label:a.status==='archived'?'Submitted · Archived':'Submitted'};
    }
    if(a.status==='archived')return {key:'archived',label:'Archived'};
    if(window.MATHSIDE_PREVIEW && a.preview_status==='upcoming')return {key:'upcoming',label:'Upcoming'};
    if((date(a.publish_at)?.getTime() || 0)>Date.now())return {key:'upcoming',label:'Upcoming'};
    const dueDate=date(a.due_at);
    if(dueDate && dueDate.getTime()<Date.now())return {key:'missed',label:'Missed'};
    if((window.MATHSIDE_PREVIEW && a.preview_status==='in-progress') || startedIds().includes(a.id))return {key:'ongoing',label:'Ongoing'};
    return {key:'ongoing',label:'Ongoing'};
  }
  function statusMarkup(a) {const s=status(a);return `<span class="v8-status ${s.key}">${s.label}</span>`;}
  function due(a) {
    const d=date(a.due_at);const urgent=d && d.getTime()<Date.now()+2*86400000;
    return `<span class="v8-due ${urgent?'is-urgent':''}">${icon('calendar')}<span>${d?`Due <time datetime="${esc(a.due_at)}">${esc(formatDate(a.due_at))}</time>`:'No due date'}</span></span>`;
  }
  function scores() {
    return studentActivityProgress().filter(p => p.graded && p.percent !== null)
      .map(p => ({s:p.live, total:p.maximum, percent:p.percent, when:p.when, progress:p}))
      .sort((a,b)=>(date(b.when)?.getTime()||0)-(date(a.when)?.getTime()||0));
  }
  const mean = a => a.reduce((sum,x)=>sum+x.percent,0)/a.length;
  function removeLegacyRankingCards() {
    const allowed = new Set(['average','highest','total']);
    shell.querySelectorAll('.v8-metric').forEach(card => {
      const heading = card.querySelector('h3')?.textContent?.trim().toLowerCase() || '';
      const metric = card.querySelector('[data-v8-metric]')?.dataset.v8Metric || '';
      if (heading === 'class rank' || heading === 'your progress' || (metric && !allowed.has(metric))) {
        card.remove();
      }
    });
  }
  function renderMetrics() {
    removeLegacyRankingCards();
    const marked=scores(),average=marked.length?Math.round(mean(marked)):null,highest=marked.length?Math.round(Math.max(...marked.map(x=>x.percent))):null;
    // Published tasks remain assigned; archived tasks count only where the
    // student really submitted/completed them. Do not inflate To-Do totals.
    const active=state.assignments.filter(a=>a.status==='published'&&!a.archived_at);
    const historical=studentActivityProgress().filter(p=>p.submitted);
    const totalIds=new Set([...active.map(a=>String(a.id)),...historical.map(p=>p.assignmentId)]);
    const completedIds=new Set(historical.filter(p=>!studentClearedSubmission(p.assignmentId)).map(p=>p.assignmentId));
    const total=totalIds.size,completed=completedIds.size;
    const change=marked.length>=6?Math.round(mean(marked.slice(0,3))-mean(marked.slice(3,6))):null;
    const values={average:average===null?'—':`${average}%`,total:String(total),highest:highest===null?'—':`${highest}%`};
    const notes={average:change===null?(marked.length?'Reviewed work':'Awaiting grades'):`${change>=0?'↑':'↓'} ${Math.abs(change)}%`,total:`${completed} completed`,highest:highest===null?'Awaiting grades':highest===100?'Excellent!':'Keep it up!'};
    shell.querySelectorAll('[data-ms-ring]').forEach(ring => ring.style.setProperty('--student-percent', (average ?? 0) + '%'));
    shell.querySelectorAll('[data-v8-metric]').forEach(n=>n.textContent=values[n.dataset.v8Metric]);
    shell.querySelectorAll('[data-v8-note]').forEach(n=>{const k=n.dataset.v8Note;n.textContent=notes[k];n.classList.toggle('v8-positive',k==='average' && change!==null && change>=0);n.classList.toggle('v8-negative',k==='average' && change!==null && change<0);});
    shell.querySelectorAll('[data-v8-detail]').forEach(n=>{const k=n.dataset.v8Detail;n.textContent=k==='average' && change!==null?(change>0?'Good improvement!':'Recent score trend'):'';});
  }
  function renderIdentity() {
    const profile = state.profile || {};
    const section = studentClassForDashboard();
    const name = profile.display_name || 'Student';
    const grade = section?.grade_level || profile.grade_level;
    const gradeLabel = grade ? 'Grade ' + grade : 'My classroom';
    $('#studentWelcome').textContent = name;
    $('#v8HeaderGrade').textContent = gradeLabel;
    $('#v8GreetingName').textContent = name + '!';
    $('#studentReviewClass').textContent = [gradeLabel, section?.name].filter(Boolean).join(' · ');
    shell.querySelectorAll('[data-v8-avatar]').forEach(node => {
      node.textContent = studentInitials(name);
      node.classList.remove('has-art', 'custom-photo');
      node.style.backgroundImage = 'none';
    });
  }
  function upcomingTasks() {
    return state.assignments.filter(studentNeedsToSubmit)
      .filter(task => studentAssignmentState(task) === 'ongoing')
      .sort((a,b) => (date(a.due_at)?.getTime() ?? Infinity) - (date(b.due_at)?.getTime() ?? Infinity));
  }
  function renderUpcoming() {
    const list=upcomingTasks().slice(0,3);
    $('#v8UpcomingList').innerHTML=list.length?list.map(a=>{
      const k=kind(a);const upcoming=status(a).key==='upcoming';
      return `<button type="button" class="v8-upcoming-row" ${upcoming?'data-v8-action="upcoming"':`data-answer-assignment="${esc(a.id)}"`}><span class="v8-dot ${k.color}"></span><span class="v8-task-icon ${k.color}">${icon('task')}</span><span class="v8-task-title"><b>${esc(a.title)}</b></span>${due(a)}${statusMarkup(a)}</button>`;
    }).join(''):empty('No upcoming deadlines.',state.assignments.length?'Use View All to check your pending work.':'Your teacher’s activities will appear here once they are posted.');
  }
  function renderActivities() {
    const needle=studentTaskSearch.trim().toLowerCase();
    const writtenAssignments=state.assignments.filter(a=>a.status==='published'&&!a.archived_at&&!isPerformanceTask(a));
    const oldCompleted=state.assignments.filter(a=>a.status==='archived' && !isPerformanceTask(a) && studentProgressFor(a.id)?.submitted);
    const available=studentTaskFilter==='submitted' ? [...writtenAssignments,...oldCompleted] : writtenAssignments;
    const list=available.filter(a=>(studentTaskFilter==='all' || (a.status==='archived' ? studentTaskFilter==='submitted' : studentAssignmentState(a)===studentTaskFilter)) && (!needle || `${a.title || ''} ${a.instructions || ''} ${sectionLabel(sectionById(a.section_id))}`.toLowerCase().includes(needle)));
    list.sort((a,b)=>{const av=studentTaskSortValue(a,studentTaskSort),bv=studentTaskSortValue(b,studentTaskSort);return typeof av==='string'?av.localeCompare(String(bv)):av-bv;});
    $('#studentTaskSummary').textContent=`${list.length} activit${list.length===1?'y':'ies'} shown${needle?` for “${studentTaskSearch}”`:''}.`;
    const searchInput=$('#studentTaskSearch'), sortSelect=$('#studentTaskSort');
    if(searchInput) searchInput.value=studentTaskSearch;
    if(sortSelect) sortSelect.value=studentTaskSort;
    const counts={ongoing:0,submitted:0,missed:0};
    writtenAssignments.forEach(a=>{const key=studentAssignmentState(a);if(key in counts)counts[key]+=1;});
    counts.submitted+=oldCompleted.length;
    $('#studentReviewCounts').innerHTML = [
      ['ongoing', 'To-Do', 'todo-list'],
      ['submitted', 'Submitted', 'submitted'],
      ['missed', 'Missed', 'missed'],
    ].map(([key, label, mark]) => `<button type="button" data-ms-count="${key}">${reviewIcon(mark)}<strong>${counts[key]}</strong><span>${label}</span></button>`).join('');
    shell.querySelectorAll('[data-student-filter-count]').forEach(n=>{n.textContent=String(counts[n.dataset.studentFilterCount]||0);});
    shell.querySelectorAll('[data-student-filter]').forEach(n=>{const active=n.dataset.studentFilter===studentTaskFilter;n.classList.toggle('active',active);n.setAttribute('aria-pressed',String(active));});
    $('#studentAssignmentList').innerHTML=list.length?list.map(a=>{
      const k=kind(a),sub=submissionFor(a.id),progress=studentProgressFor(a.id),cleared=a.status==='published'?studentClearedSubmission(a.id):null,s=cleared
        ? {key:'cleared',label:'Cleared — Resubmit'} : a.status==='archived'
        ? {key:'submitted',label:progress?.graded?'Graded · Archived':'Submitted · Archived'} : status(a);
      const archived=a.status==='archived';
      const locked=studentRestoreLocked(a);
      const action=archived&&!sub?'data-v8-action="archived"':s.key==='upcoming'?'data-v8-action="upcoming"':sub?`data-preview-response="${esc(sub.id)}"`:`data-answer-assignment="${esc(a.id)}"`;
      const grade=(archived||locked)&&progress?.graded&&progress.score!==null
        ? `<small>Saved grade: ${esc(String(progress.score))}${progress.maximum>0?` / ${progress.maximum}`:''} points</small>` : '';
      return `<article class="v8-activity-row ${archived?'is-archived':''} ${cleared?'is-cleared':''}"><span class="v8-task-icon ${k.color}">${icon('task')}</span><div class="v8-task-title"><b>${esc(a.title)}</b><small>${esc(k.label)}</small>${grade}</div>${due(a)}<span class="v8-status ${s.key}">${esc(s.label)}</span>${archived||locked?'<span class="v8-history-tag">Record saved · Submission closed</span>':`<button type="button" class="v8-view-button" ${action} aria-label="${cleared?'Open for resubmission':'View'} ${esc(a.title)}">${cleared?'Resubmit':'View'}</button>`}${sub && !archived && !locked && sub.resubmit_allowed?`<button class="v8-resubmit" data-answer-assignment="${esc(a.id)}">Submit new attempt</button>`:''}${cleared?`<div class="v8-cleared-reason"><b>Reason for clearing:</b><p>${esc(cleared.reason_text || 'Your teacher cleared this submission.')}</p>${cleared.teacher_note?`<p><b>Teacher note:</b> ${esc(cleared.teacher_note)}</p>`:''}</div>`:''}</article>`;
    }).join(''):emptyTasks('activities', studentTaskFilter, writtenAssignments.length + oldCompleted.length > 0, Boolean(needle));
  }
  function renderGrades() {
    renderMetrics();
    const graded=studentActivityProgress().filter(p => p.graded)
      .sort((a,b)=>(date(b.when)?.getTime()||0)-(date(a.when)?.getTime()||0));
    $('#studentGradedCount').textContent=`${graded.length} graded`;
    $('#studentGradeList').innerHTML=graded.length?(expandedGrades?graded:graded.slice(0,3)).map(p=>{
      const a=p.assignment,k=kind(a||{}),when=p.when;
      const archived=p.archived;
      const pct=p.percent===null?'—':`${Math.round(p.percent)}%`;
      const label=a?.title || 'Archived activity';
      const titleMarkup=p.live && !archived
        ? `<button type="button" data-preview-response="${esc(p.live.id)}" title="View your response">${esc(label)}</button>`
        : `<b>${esc(label)}</b>`;
      const extra=archived?'<span class="v8-history-tag">Archived result</span>':'';
      const scoreTitle=p.score===null?'Saved grade':`${p.score} of ${p.maximum || 'unknown'} points`;
      return `<article class="v8-feedback-row ${archived?'v8-archived-result':''}"><span class="v8-task-icon ${k.color}">${icon('task')}</span><div class="v8-feedback-title">${titleMarkup}<time>${esc(formatDate(when) || 'Date unavailable')}</time>${extra}</div><div class="v8-feedback-score"><span>Score</span><strong title="${esc(scoreTitle)}">${pct}</strong>${p.percent===null&&p.score!==null?`<small>${esc(String(p.score))} pts</small>`:''}</div></article>`;
    }).join('')+(graded.length>3?`<button type="button" class="v8-more-feedback" data-v8-action="all-grades">${expandedGrades?'Show recent grades':`View all grades (${graded.length})`}</button>`:''):empty('No graded work yet.','Your scores will appear here after your teacher reviews your work.');
    const comments = graded.filter(item => item.live?.feedback?.trim());
    $('#studentReviewFeedback').textContent = comments[0]?.live.feedback || 'Your teacher’s recent comments will appear here.';
    $('#studentReviewGradeFeedback').innerHTML = comments.length ? comments.map(item =>
      `<article class="ms-student-feedback-note"><h3>${esc(item.assignment?.title || 'Reviewed activity')}</h3><p>${esc(item.live.feedback)}</p></article>`
    ).join('') : '<p>No teacher comments yet.</p>';
  }
  const reviewIcon = name => `<img class="ms-student-icon" src="assets/student-review/icons/${name}.png" alt="">`;
  const goalOptions = [
    'Submit 3 activities on time',
    'Raise my average grade to 90%',
    'Master 3 competencies',
  ];
  const badges = [
    { id:'on-track', label:'On Track', detail:'Submit three activities on time.' },
    { id:'high-scorer', label:'High Scorer', detail:'Earn a score of at least 95% on an activity.' },
    { id:'goal-setter', label:'Goal Setter', detail:'Check off one of your learning goals.' },
  ];
  const goalsKey = () => `mathside:student-goals:${state.user?.id}`;
  function checkedGoals() {
    const values = state.user?.id ? readLocal(goalsKey(), []) : [];
    return Array.isArray(values) ? values : [];
  }
  function renderGoalsAndBadges() {
    const checked = checkedGoals();
    $('#studentReviewGoals').innerHTML = goalOptions.map((label, index) =>
      `<label><input type="checkbox" data-ms-goal="${index}" ${checked.includes(index) ? 'checked' : ''}>${label}</label>`
    ).join('');
    renderBadges(checked);
  }
  function renderBadges(checked = checkedGoals()) {
    const onTime = studentActivityProgress().filter(progress => {
      const submitted = date(progress.live?.submitted_at);
      const due = date(progress.assignment?.due_at);
      return submitted && due && submitted <= due && !isPerformanceTask(progress.assignment);
    }).length;
    const earned = [onTime >= 3, scores().some(item => item.percent >= 95), checked.length > 0];
    $('#studentReviewBadges').innerHTML = badges.map((badge, index) =>
      `<button type="button" data-ms-badge="${badge.id}" data-earned="${earned[index]}" aria-label="${badge.label}, ${earned[index] ? 'earned' : 'in progress'}"><img class="ms-student-icon" src="assets/student-review/badges/${badge.id}.png" alt="">${badge.label}</button>`
    ).join('');
  }
  function renderReviewScores() {
    const recent = scores().slice(0, 5);
    const markup = recent.slice(0, 3).map(item => {
      const title = item.progress.assignment?.title || 'Archived activity';
      const points = item.total > 0 && item.progress.score !== null ? `${item.progress.score} / ${item.total}` : '';
      return `<div class="ms-student-score-row"><span>${esc(title)}${item.progress.archived ? '<small>Archived</small>' : ''}</span><span>${esc(points)}</span><b>${Math.round(item.percent)}%</b></div>`;
    }).join('');
    shell.querySelectorAll('[data-ms-recent-scores]').forEach(host => {
      host.innerHTML = markup || '<p>Your reviewed scores will appear here.</p>';
    });
    $('#studentReviewTrend').innerHTML = [...recent].reverse().map(item => {
      const title = item.progress.assignment?.title || 'Archived activity';
      const percent = Math.round(item.percent);
      return `<div class="ms-student-trend-row"><span>${esc(title)}</span><strong>${percent}%</strong><progress aria-label="${esc(title)}" value="${percent}" max="100">${percent}%</progress></div>`;
    }).join('') || '<p>Your score trend will appear after your work is reviewed.</p>';
  }
  function renderDueCards() {
    const nextTasks = upcomingTasks();
    shell.querySelectorAll('[data-ms-due]').forEach(host => {
      const task = nextTasks.find(task => isPerformanceTask(task) === (host.dataset.msDue === 'performance'));
      host.innerHTML = task
        ? `<h3>${esc(task.title)}</h3><p>${esc(task.due_at ? 'Due ' + formatDate(task.due_at) : 'No due date')}</p><button type="button" class="ms-student-soft-button" data-answer-assignment="${esc(task.id)}">Open task</button>`
        : '<p>No upcoming deadlines in this category.</p>';
    });
  }
  function syncPanel() {
    document.body.classList.toggle('v8-student-active', !shell.hidden);
    shell.querySelectorAll('.ms-student-nav-btn[data-student-panel]').forEach(button => {
      const panel = button.dataset.studentPanel;
      const active = panel === activeStudentPanel || (panel === 'activities' &&
        button.closest('.ms-student-nav') && ['performance','todo'].includes(activeStudentPanel));
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    $('#studentMore').classList.toggle('active', ['feedback','calendar','chat','account'].includes(activeStudentPanel));
    renderIdentity();
  }
  function render() {
    renderIdentity();
    renderMetrics();
    renderUpcoming();
    renderActivities();
    renderGrades();
    renderReviewScores();
    renderDueCards();
    renderGoalsAndBadges();
    syncPanel();
  }
  shell.addEventListener('change', event => {
    const control = event.target.closest('[data-ms-goal]');
    if (!control || !state.user?.id) return;
    const values = new Set(checkedGoals());
    const index = Number(control.dataset.msGoal);
    if (control.checked) values.add(index);
    else values.delete(index);
    try {
      localStorage.setItem(goalsKey(), JSON.stringify([...values]));
      renderBadges([...values]);
    } catch {
      control.checked = !control.checked;
      toast('Your browser couldn’t save the learning goal.', 'orange');
    }
  });
  document.addEventListener('click',event=>{
    const count = event.target.closest('[data-ms-count]');
    if (count) {
      studentTaskFilter = count.dataset.msCount;
      studentTaskSearch = '';
      showStudentPanel('activities');
      $('#studentMain').focus();
    }
    const badgeControl = event.target.closest('[data-ms-badge]');
    if (badgeControl) {
      const badge = badges.find(item => item.id === badgeControl.dataset.msBadge);
      if (badge) toast(badge.detail, 'orange', badge.label);
    }
    const performanceFilter = event.target.closest('[data-ms-performance-filter]');
    if (performanceFilter) {
      shell.querySelectorAll('[data-ms-performance-filter]').forEach(button => {
        button.setAttribute('aria-pressed', String(button === performanceFilter));
      });
      window.renderStudentPerformanceTasks?.();
    }
    const action=event.target.closest('[data-v8-action]')?.dataset.v8Action;
    if(action==='all-grades'){expandedGrades=!expandedGrades;renderGrades();}
    if(action==='upcoming')toast('This activity is not open yet. Your teacher will make it available on its scheduled date.');
    if(action==='archived')toast('This activity has been archived. You can still view it, but you can no longer upload or submit answers.', 'orange', 'Activity archived');
    if(action==='copy-username'){
      const value=$('#studentAccountUsername').textContent;
      if(value==='—'){ $('#v8AccountStatus').textContent='No username is available yet.';return; }
      const fallback=()=>{const range=document.createRange();range.selectNodeContents($('#studentAccountUsername'));const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);$('#v8AccountStatus').textContent='Username selected. Use your device’s Copy action.';};
      if(navigator.clipboard?.writeText)navigator.clipboard.writeText(value).then(()=>$('#v8AccountStatus').textContent='Username copied.').catch(fallback);else fallback();
    }
    if(event.target.closest('.v8-brand'))event.preventDefault();
    const task=event.target.closest('[data-answer-assignment]');
    if(task && !task.disabled && !window.MATHSIDE_PREVIEW && assignmentById(task.dataset.answerAssignment)){
      try {const ids=new Set(startedIds());ids.add(task.dataset.answerAssignment);localStorage.setItem(startedKey(),JSON.stringify([...ids]));renderUpcoming();renderActivities();} catch {}
    }
  });
  new MutationObserver(()=>syncPanel()).observe(shell,{attributes:true,attributeFilter:['hidden']});
  window.MathsideStudent={render,renderIdentity,renderActivities,renderGrades,syncPanel,emptyTasks};
  window.MathsideDesign={render};
  if(state.profile?.role==='student')render();
  else syncPanel();
})();

/* The same More panel opens from either navigation layout. */
(() => {
  const shell = document.getElementById('studentApp');
  const toggle = document.getElementById('studentMore');
  const menu = document.getElementById('studentMoreMenu');
  const close = document.getElementById('studentMoreClose');
  const backdrop = document.getElementById('studentMoreBackdrop');
  function positionMenu() {
    const anchor = toggle.getBoundingClientRect();
    menu.style.setProperty('--student-more-left', Math.max(12, Math.min(anchor.left, innerWidth - menu.offsetWidth - 12)) + 'px');
  }
  function setOpen(open, restoreFocus = false) {
    menu.hidden = !open;
    backdrop.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      positionMenu();
      close.focus({ preventScroll: true });
    } else if (restoreFocus) toggle.focus({ preventScroll: true });
  }
  toggle.addEventListener('click', () => setOpen(menu.hidden, !menu.hidden));
  close.addEventListener('click', () => setOpen(false, true));
  backdrop.addEventListener('click', () => setOpen(false, true));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) setOpen(false, true);
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('#studentApp [data-student-panel], #studentApp [data-ms-count]')) return;
    setOpen(false);
    window.scrollTo(0, 0);
    document.getElementById('studentMain').focus({ preventScroll: true });
  });
  window.addEventListener('resize', () => { if (!menu.hidden) positionMenu(); });
  new MutationObserver(() => { if (shell.hidden) setOpen(false); })
    .observe(shell, { attributes:true, attributeFilter:['hidden'] });
})();

/* Mathside V10.7.2: hard-isolate the student portal from teacher/public UI. */
(() => {
  'use strict';
  const shell = document.getElementById('studentApp');
  if (!shell) return;

  const teacherDialogIds = [
    'sectionModal','studentModal','accountsModal','deleteStudentModal',
    'classStudentsModal','studentTrackingModal','assignmentModal',
    'missingAnswerModal','assignmentPreviewModal','deleteAssignmentModal',
    'reviewSubmissionModal'
  ];

  function isolateStudentPortal() {
    if (shell.hidden) return;

    const publicSite = document.getElementById('publicSite');
    const teacherApp = document.getElementById('teacherApp');
    if (publicSite) publicSite.hidden = true;
    if (teacherApp) teacherApp.hidden = true;

    /* Remove the legacy accessibility link if an older cached HTML copy
       still contains it. The current HTML no longer includes this element. */
    document.querySelectorAll('#studentApp .v8-skip').forEach(node => node.remove());

    teacherDialogIds.forEach(id => {
      const dialog = document.getElementById(id);
      if (dialog?.open) dialog.close();
    });
  }

  new MutationObserver(isolateStudentPortal).observe(shell, {
    attributes: true,
    attributeFilter: ['hidden']
  });

  isolateStudentPortal();
})();
