-- Execute este script no SQL Editor do seu projeto Supabase
-- para criar ou atualizar a tabela de histórico com isolamento por usuário (RLS).

create table if not exists public.video_analyses (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  video_url_or_title text not null default '',
  transcript_excerpt text not null default '',
  transcript_length integer not null default 0,
  result jsonb not null,
  completed_steps integer[] not null default '{}'
);

alter table public.video_analyses
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

create index if not exists idx_video_analyses_user_created_at
  on public.video_analyses (user_id, created_at desc);

alter table public.video_analyses enable row level security;

-- Remove políticas públicas antigas (se existirem)
drop policy if exists "Allow public read video_analyses" on public.video_analyses;
drop policy if exists "Allow public insert video_analyses" on public.video_analyses;
drop policy if exists "Allow public update video_analyses" on public.video_analyses;
drop policy if exists "Allow public delete video_analyses" on public.video_analyses;

-- Políticas restritas ao usuário autenticado (auth.uid() = user_id)
drop policy if exists "Users read own video_analyses" on public.video_analyses;
create policy "Users read own video_analyses"
  on public.video_analyses for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users insert own video_analyses" on public.video_analyses;
create policy "Users insert own video_analyses"
  on public.video_analyses for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users update own video_analyses" on public.video_analyses;
create policy "Users update own video_analyses"
  on public.video_analyses for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own video_analyses" on public.video_analyses;
create policy "Users delete own video_analyses"
  on public.video_analyses for delete
  to authenticated
  using (auth.uid() = user_id);
