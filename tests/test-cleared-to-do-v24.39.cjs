const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const r=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const sql=r('sql/Mathside-V24.39-Cleared-To-Do.sql'),app=r('js/app.js'),
student=r('js/student-notebook.js'),v10=r('js/v10-features.js'),teacher=r('js/v12-archive-features.js'),
css=r('css/student-notebook.css'),html=r('index.html'),sw=r('service-worker.js');
assert.match(sql,/create table if not exists public\.mathside_submission_clears/);
assert.match(sql,/mathside_private\.is_teacher\(v_uid\)/);
assert.match(sql,/Your submission was cleared\. Open Activities > To Do to view the reason\./);
assert.doesNotMatch(sql,/Your submission was cleared\. Open Activities > Submitted to view the reason\./);
assert.match(app,/if \(studentClearedSubmission\(assignment\.id\)\) return true/);
assert.match(app,/if \(assignment\?\.status === 'published' && studentClearedSubmission\(assignment\.id\)\) return 'ongoing'/);
assert.match(student,/if\(studentClearedSubmission\(a.id\)\)return 'Cleared'/);
assert.match(student,/const cleared=!p && studentClearedSubmission\(a.id\)/);
assert.match(student,/if\(studentClearedSubmission\(a.id\)\)return 'Resubmit'/);
assert.match(student,/esc\(cleared.reason_text/);
assert.match(student,/esc\(cleared.teacher_note\)/);
assert.match(student,/!\(p.assignment\?\.status==='published' && studentClearedSubmission\(p.assignmentId\)\)/);
assert.match(student,/studentAssignmentState\(a\)==='ongoing'/);
assert.match(student,/page==='todo'.*filter='ongoing';kind='all'/);
assert.match(v10,/note.title === 'Submission cleared — action needed'\) \{\s+showStudentPanel\('todo'\)/);
assert.match(v10,/Open Task > To do to view the reason/);
assert.match(v10,/refreshStudent\(\).catch/);
assert.match(css,/\.nb-cleared/);
assert.match(teacher,/toast\('Submission cleared\.'/);
assert.doesNotMatch(teacher,/The student will see a generic bell alert and the reason/);
assert.doesNotMatch(teacher,/The student was notified in the bell and can see the reason/);
assert.match(html,/Reason shown in the student’s To Do area/);
assert.match(sw,/mathside-pwa-portal-v54/);
for(const asset of ['css/student-notebook.css?v=54','js/student-notebook.js?v=54']){
  assert.ok(html.includes(asset));
  assert.ok(sw.includes(asset));
}
for(const file of ['home-scene.png', 'task-scene.png', 'progress-scene.png', 'calendar-scene.png', 'account-scene.png', 'panel-icons.png']){
  assert.ok(css.includes('assets/portal/'+file));
  assert.ok(sw.includes('assets/portal/'+file));
  assert.ok(fs.existsSync(path.join(__dirname,'..','assets','portal',file)));
}
console.log('PASS: cleared work in the portal, private reason, notification navigation, updated cache and database migration');
