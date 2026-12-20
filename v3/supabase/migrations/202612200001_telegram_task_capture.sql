-- Secure Telegram task drafts and confirmed task inbox for МОЙ ШТАБ 3.0.
-- Run only in the separate personal Supabase project.
create table if not exists public.life_telegram_task_drafts (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chat_id bigint not null,
  task_payload jsonb not null check (jsonb_typeof(task_payload) = 'object'),
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled','expired')),
  expires_at timestamptz not null default now() + interval '15 minutes',
  created_at timestamptz not null default now()
);
create index if not exists life_telegram_task_drafts_pending
on public.life_telegram_task_drafts (chat_id, expires_at) where status = 'pending';
alter table public.life_telegram_task_drafts enable row level security;
revoke all on public.life_telegram_task_drafts from anon, authenticated;

create table if not exists public.life_telegram_task_inbox (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  task_payload jsonb not null check (jsonb_typeof(task_payload) = 'object'),
  created_at timestamptz not null default now(),
  imported_at timestamptz
);
create index if not exists life_telegram_task_inbox_pending
on public.life_telegram_task_inbox (user_id, created_at) where imported_at is null;
alter table public.life_telegram_task_inbox enable row level security;
revoke all on public.life_telegram_task_inbox from anon, authenticated;

-- Confirming a Telegram draft atomically queues exactly one task.
create or replace function public.life_telegram_confirm_task(p_draft_id uuid, p_chat_id bigint)
returns table(inbox_id bigint, task_payload jsonb)
language plpgsql
security definer
set search_path = ''
as $$
declare
  draft public.life_telegram_task_drafts%rowtype;
  queued_id bigint;
begin
  select * into draft
  from public.life_telegram_task_drafts
  where id = p_draft_id and chat_id = p_chat_id
    and status = 'pending' and expires_at > now()
  for update;

  if not found then return; end if;

  insert into public.life_telegram_task_inbox(user_id, task_payload)
  values (draft.user_id, draft.task_payload)
  returning id into queued_id;

  update public.life_telegram_task_drafts
  set status = 'confirmed'
  where id = p_draft_id;

  return query select queued_id, draft.task_payload;
end;
$$;
revoke all on function public.life_telegram_confirm_task(uuid,bigint) from public, anon, authenticated;
grant execute on function public.life_telegram_confirm_task(uuid,bigint) to service_role;
