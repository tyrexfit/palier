-- Dinokal : pas automatiques depuis un Raccourci iPhone.
-- Le Raccourci appelle la fonction « pas » avec un jeton secret propre à chaque compte ;
-- l'app relit ensuite les pas reçus.

create table if not exists public.palier_steps (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  steps int not null check (steps between 0 and 150000),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
create table if not exists public.palier_step_token (
  user_id uuid primary key references auth.users on delete cascade,
  token text not null unique check (token ~ '^[A-Za-z0-9]{32}$')
);
alter table public.palier_steps enable row level security;
alter table public.palier_step_token enable row level security;
create policy "lire ses pas" on public.palier_steps for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.palier_steps, public.palier_step_token from anon, authenticated;
grant select on public.palier_steps to authenticated;

-- Mon jeton (créé s'il n'existe pas) ; nouveau = remplace l'ancien (l'ancien lien ne marche plus).
create or replace function public.step_token(fresh boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); tok text;
begin
  if me is null then raise exception 'non connecte'; end if;
  if fresh then delete from public.palier_step_token where user_id = me; end if;
  select token into tok from public.palier_step_token where user_id = me;
  if tok is null then
    tok := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '');
    tok := left(tok, 32);
    insert into public.palier_step_token (user_id, token) values (me, tok);
  end if;
  return tok;
end $$;
-- Arrêter : supprime le jeton et les pas reçus.
create or replace function public.step_stop() returns void
language sql security definer set search_path = '' as $$
  delete from public.palier_step_token where user_id = auth.uid();
  delete from public.palier_steps where user_id = auth.uid();
$$;
-- Appelée par la fonction serveur « pas » seulement (rôle service_role).
create or replace function public.record_steps(tok text, n int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare who uuid; d date := (now() at time zone 'Europe/Paris')::date;
begin
  select user_id into who from public.palier_step_token where token = tok;
  if who is null or n < 0 or n > 150000 then return false; end if;
  insert into public.palier_steps (user_id, day, steps) values (who, d, n)
    on conflict (user_id, day) do update set steps = excluded.steps, updated_at = now();
  return true;
end $$;
revoke execute on function public.step_token(boolean), public.step_stop(), public.record_steps(text, int) from public, anon, authenticated;
grant execute on function public.step_token(boolean), public.step_stop() to authenticated;
grant execute on function public.record_steps(text, int) to service_role;
