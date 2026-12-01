-- Mathside V47.1: Missing-only archive restoration. Run once in Supabase SQL Editor.
-- Prerequisites: existing archive scores, history and Class Record retention migrations.
-- No grades or submissions are deleted by this migration. Back up first.
BEGIN;
ALTER TABLE public.mathside_assignments ADD COLUMN IF NOT EXISTS reopened_missing_only boolean NOT NULL DEFAULT false;
ALTER TABLE public.mathside_class_record_snapshots ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS mathside_class_record_snapshots_student_select ON public.mathside_class_record_snapshots;
CREATE POLICY mathside_class_record_snapshots_student_select ON public.mathside_class_record_snapshots FOR SELECT TO authenticated USING (student_id = (SELECT auth.uid()));
GRANT SELECT ON public.mathside_class_record_snapshots TO authenticated;
-- Ensure existing student history access is available as well.
DROP POLICY IF EXISTS mathside_archived_scores_student_select ON public.mathside_archived_scores;
CREATE POLICY mathside_archived_scores_student_select ON public.mathside_archived_scores FOR SELECT TO authenticated USING (student_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS mathside_submission_history_student_select ON public.mathside_submission_history;
CREATE POLICY mathside_submission_history_student_select ON public.mathside_submission_history FOR SELECT TO authenticated USING (student_id = (SELECT auth.uid()));
GRANT SELECT ON public.mathside_archived_scores, public.mathside_submission_history TO authenticated;

CREATE OR REPLACE FUNCTION mathside_private.has_saved_work(a uuid, s uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT EXISTS (SELECT 1 FROM public.mathside_archived_scores x WHERE x.assignment_id=a AND x.student_id=s)
 OR EXISTS (SELECT 1 FROM public.mathside_submission_history x WHERE x.assignment_id=a AND x.student_id=s)
 OR EXISTS (SELECT 1 FROM public.mathside_class_record_snapshots x WHERE x.assignment_id=a AND x.student_id=s AND (x.score IS NOT NULL OR x.display_status IS NOT NULL));
$$;
CREATE OR REPLACE FUNCTION mathside_private.has_recorded_work(a uuid, s uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT mathside_private.has_saved_work(a,s) OR EXISTS (SELECT 1 FROM public.mathside_submissions x WHERE x.assignment_id=a AND x.student_id=s);
$$;
REVOKE ALL ON FUNCTION mathside_private.has_saved_work(uuid,uuid), mathside_private.has_recorded_work(uuid,uuid) FROM PUBLIC, anon, authenticated;

-- Persist restore mode, even when scheduled for publication later.
CREATE OR REPLACE FUNCTION mathside_private.mark_missing_only_restore() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
 IF OLD.reopened_missing_only OR (OLD.status='archived' AND NEW.status IN ('draft','published')) THEN
   NEW.reopened_missing_only := true;
 END IF;
 RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS mathside_mark_missing_only_restore ON public.mathside_assignments;
CREATE TRIGGER mathside_mark_missing_only_restore BEFORE UPDATE ON public.mathside_assignments FOR EACH ROW EXECUTE FUNCTION mathside_private.mark_missing_only_restore();
REVOKE ALL ON FUNCTION mathside_private.mark_missing_only_restore() FROM PUBLIC, anon, authenticated;

-- Also protect API/RPC calls and old cached clients. The assignment lock
-- serializes inserts with the existing archive RPC's FOR UPDATE lock.
CREATE OR REPLACE FUNCTION mathside_private.guard_missing_only_submission() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE task public.mathside_assignments;
BEGIN
 SELECT * INTO task FROM public.mathside_assignments WHERE id=NEW.assignment_id FOR SHARE;
 IF NOT COALESCE(task.reopened_missing_only,false) THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' THEN
   IF task.status <> 'published' THEN RAISE EXCEPTION 'This activity is closed.'; END IF;
   IF mathside_private.has_saved_work(NEW.assignment_id,NEW.student_id) THEN
     -- Whole-class mirrors must not replace earlier archived grades.
     IF NEW.is_class_mirror AND pg_trigger_depth()>1 THEN RETURN NULL; END IF;
     RAISE EXCEPTION 'Your previous submission is recorded. This activity is closed for you.';
   END IF;
 ELSIF NEW.attempt_count IS DISTINCT FROM OLD.attempt_count OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at THEN
   IF NEW.is_class_mirror AND pg_trigger_depth()>1 AND mathside_private.has_saved_work(NEW.assignment_id,NEW.student_id) THEN RETURN NULL; END IF;
   RAISE EXCEPTION 'This reopened activity permits only one submission.';
 END IF;
 RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS mathside_guard_missing_only_submission ON public.mathside_submissions;
CREATE TRIGGER mathside_guard_missing_only_submission BEFORE INSERT OR UPDATE ON public.mathside_submissions FOR EACH ROW EXECUTE FUNCTION mathside_private.guard_missing_only_submission();
REVOKE ALL ON FUNCTION mathside_private.guard_missing_only_submission() FROM PUBLIC, anon, authenticated;

-- A subsequent archive of a reopened team task must never overwrite a
-- previously preserved student's Class Record with a new team score.
CREATE OR REPLACE FUNCTION mathside_private.keep_original_archive_record() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM public.mathside_assignments a WHERE a.id=OLD.assignment_id AND a.reopened_missing_only) THEN RETURN OLD; END IF;
 RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS mathside_keep_original_snapshot ON public.mathside_class_record_snapshots;
CREATE TRIGGER mathside_keep_original_snapshot BEFORE UPDATE ON public.mathside_class_record_snapshots FOR EACH ROW EXECUTE FUNCTION mathside_private.keep_original_archive_record();
DROP TRIGGER IF EXISTS mathside_keep_original_score ON public.mathside_archived_scores;
CREATE TRIGGER mathside_keep_original_score BEFORE UPDATE ON public.mathside_archived_scores FOR EACH ROW EXECUTE FUNCTION mathside_private.keep_original_archive_record();
DROP TRIGGER IF EXISTS mathside_keep_original_history ON public.mathside_submission_history;
CREATE TRIGGER mathside_keep_original_history BEFORE UPDATE ON public.mathside_submission_history FOR EACH ROW EXECUTE FUNCTION mathside_private.keep_original_archive_record();
REVOKE ALL ON FUNCTION mathside_private.keep_original_archive_record() FROM PUBLIC, anon, authenticated;

create or replace function mathside_private.notify_assignment_published()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_label text;
begin
  if tg_op='INSERT' then
    if new.status<>'published' then return new; end if;
  elsif tg_op='UPDATE' then
    if new.status<>'published' or old.status='published' then return new; end if;
  end if;
  v_label := case when new.work_type='performance_task' then 'performance task' else 'activity' end;
  insert into public.mathside_notifications(user_id,type,title,body,related_assignment_id)
  select m.student_id,'assignment',
         case when new.reopened_missing_only then 'Activity reopened' when new.work_type='performance_task' then 'New performance task' else 'New activity' end,
         new.title || case when new.due_at is not null then ' · Due ' || to_char(new.due_at at time zone 'UTC','Mon DD') else '' end,
         new.id
  from public.mathside_section_members m where m.section_id=new.section_id
    and (not new.reopened_missing_only or not mathside_private.has_recorded_work(new.id,m.student_id));
  return new;
end;
$$;
REVOKE ALL ON FUNCTION mathside_private.notify_assignment_published() FROM PUBLIC, anon, authenticated;

create or replace function mathside_private.enqueue_deadline_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer := 0;
begin
  with candidates as (
    select
      a.id as assignment_id,
      m.student_id,
      a.title,
      a.work_type,
      a.due_at,
      a.reminder_hours_before
    from public.mathside_assignments a
    join public.mathside_section_members m on m.section_id = a.section_id
    left join public.mathside_submissions s
      on s.assignment_id = a.id and s.student_id = m.student_id
    where a.status = 'published'
      and a.due_at is not null
      and coalesce(a.reminder_hours_before,0) in (24,48,72)
      and now() >= a.due_at - make_interval(hours => a.reminder_hours_before)
      and now() < a.due_at
      and s.id is null
      and not mathside_private.has_saved_work(a.id,m.student_id)
  ), inserted_log as (
    insert into public.mathside_deadline_reminder_log(assignment_id,student_id,due_at,reminder_hours)
    select assignment_id,student_id,due_at,reminder_hours_before
    from candidates
    on conflict do nothing
    returning assignment_id,student_id,due_at,reminder_hours
  ), pushed as (
    insert into public.mathside_notifications(user_id,type,title,body,related_assignment_id)
    select
      c.student_id,
      'assignment',
      case when c.work_type='performance_task' then 'Performance task deadline' else 'Activity deadline' end,
      c.title || ' · Due ' || to_char(c.due_at at time zone 'Asia/Manila','Mon DD, HH12:MI AM'),
      c.assignment_id
    from candidates c
    join inserted_log l
      on l.assignment_id=c.assignment_id
     and l.student_id=c.student_id
     and l.due_at=c.due_at
     and l.reminder_hours=c.reminder_hours_before
    returning 1
  )
  select count(*) into v_count from pushed;

  return v_count;
end;
$$;
REVOKE ALL ON FUNCTION mathside_private.enqueue_deadline_reminders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION mathside_private.enqueue_deadline_reminders() TO service_role, postgres;
CREATE OR REPLACE FUNCTION public.mathside_missing_only_restore_version() RETURNS text LANGUAGE sql STABLE SET search_path = '' AS $$ SELECT 'missing-only-restore-v1'::text; $$;
REVOKE ALL ON FUNCTION public.mathside_missing_only_restore_version() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mathside_missing_only_restore_version() TO authenticated;
COMMIT;
NOTIFY pgrst, 'reload schema';
