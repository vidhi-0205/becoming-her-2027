-- ============================================================================
-- Becoming Her — 2027 | Private Supabase Storage Bucket & Policies
-- ============================================================================

-- Private bucket for journal photos, vision board images, and profile avatars.
-- Object paths must be prefixed by the owner's user UUID:
--   <user_id>/journal/<filename>
--   <user_id>/vision/<filename>
--   <user_id>/avatar/<filename>

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'personal-media',
  'personal-media',
  false,
  5242880, -- 5 MB max per image
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do nothing;

create policy "Users can view their own private media"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'personal-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can upload their own private media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'personal-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can update their own private media"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'personal-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'personal-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete their own private media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'personal-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
