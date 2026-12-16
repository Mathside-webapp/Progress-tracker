-- Reuse the private mathside-avatars bucket and existing own-folder write policies.
-- The source stays private. Only the current cropped JPEG follows profile visibility.
alter table public.mathside_profiles
  add column if not exists avatar_crop jsonb;

grant update (avatar_crop) on public.mathside_profiles to authenticated;

alter policy mathside_avatar_read on storage.objects
  to authenticated
  using (
    bucket_id = 'mathside-avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (
        storage.filename(name) = 'avatar.jpg'
        and exists (
          select 1 from public.mathside_profiles as student
          where student.role = 'student'
            and student.id::text = (storage.foldername(storage.objects.name))[1]
            and student.avatar_path = storage.objects.name
            and mathside_private.teacher_can_view_student(student.id, (select auth.uid()))
        )
      )
    )
  );
