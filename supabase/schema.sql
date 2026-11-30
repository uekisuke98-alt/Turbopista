-- ============================================================
--  Ranking online de TurboPista (Supabase, plan gratuito)
--  Pega todo esto en Supabase → SQL Editor → New query → Run
-- ============================================================

create table if not exists public.scores (
  id          bigint generated always as identity primary key,
  game        text        not null check (game in ('autopista', 'derrape', 'rally3d', 'rally3d_bahia')),
  name        text        not null check (char_length(name) between 2 and 16
                                          and name ~ '^[A-Za-z0-9 _.\-áéíóúüñÁÉÍÓÚÜÑ]+$'),
  score       numeric     not null,
  created_at  timestamptz not null default now(),
  -- Límites razonables para frenar trampas evidentes
  constraint plausible_score check (
    (game = 'autopista' and score between 0 and 200000) or
    (game = 'derrape'   and score between 9 and 600) or
    (game = 'rally3d'   and score between 60 and 1800) or
    (game = 'rally3d_bahia' and score between 90 and 2400)
  )
);

create index if not exists scores_game_score on public.scores (game, score);

-- Seguridad: cualquiera puede LEER y AÑADIR marcas, nadie puede editar ni borrar (salvo tú desde el panel)
alter table public.scores enable row level security;

drop policy if exists "leer ranking" on public.scores;
create policy "leer ranking" on public.scores for select to anon using (true);

drop policy if exists "añadir marca" on public.scores;
create policy "añadir marca" on public.scores for insert to anon with check (true);

-- Freno anti-spam: máximo 20 marcas por minuto en total por juego
create or replace function public.scores_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.scores
      where game = new.game and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Demasiadas marcas, prueba en un minuto';
  end if;
  return new;
end $$;

drop trigger if exists scores_rate_limit on public.scores;
create trigger scores_rate_limit before insert on public.scores
  for each row execute function public.scores_rate_limit();
