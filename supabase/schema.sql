-- Execute este script no SQL Editor do seu projeto Supabase
-- para criar a tabela de histórico e habilitar leitura/escrita via API REST.

create table if not exists public.video_analyses (
  id text primary key,
  created_at timestamptz not null default now(),
  video_url_or_title text not null default '',
  transcript_excerpt text not null default '',
  transcript_length integer not null default 0,
  result jsonb not null,
  completed_steps integer[] not null default '{}'
);

create index if not exists idx_video_analyses_created_at
  on public.video_analyses (created_at desc);

alter table public.video_analyses enable row level security;

drop policy if exists "Allow public read video_analyses" on public.video_analyses;
create policy "Allow public read video_analyses"
  on public.video_analyses for select
  using (true);

drop policy if exists "Allow public insert video_analyses" on public.video_analyses;
create policy "Allow public insert video_analyses"
  on public.video_analyses for insert
  with check (true);

drop policy if exists "Allow public update video_analyses" on public.video_analyses;
create policy "Allow public update video_analyses"
  on public.video_analyses for update
  using (true)
  with check (true);

drop policy if exists "Allow public delete video_analyses" on public.video_analyses;
create policy "Allow public delete video_analyses"
  on public.video_analyses for delete
  using (true);
