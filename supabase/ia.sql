-- Dinokal : saisie rapide d'un repas par IA (fonction « repas »).
-- Compteur par compte et par jour, pour limiter le coût : la fonction l'incrémente
-- avec le jeton de l'utilisateur, avant chaque appel à l'IA.

create table if not exists public.palier_ia_use (
  user_id uuid not null references auth.users on delete cascade,
  day date not null default current_date,
  n int not null default 0,
  primary key (user_id, day)
);
alter table public.palier_ia_use enable row level security;
revoke all on public.palier_ia_use from anon, authenticated;

-- Ajoute un usage aujourd'hui et renvoie le total du jour.
create or replace function public.ia_tick() returns int
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); total int;
begin
  if me is null then raise exception 'non connecte'; end if;
  insert into public.palier_ia_use as u (user_id, day, n) values (me, current_date, 1)
    on conflict (user_id, day) do update set n = u.n + 1
    returning u.n into total;
  delete from public.palier_ia_use where user_id = me and day < current_date - 30;
  return total;
end $$;
revoke all on function public.ia_tick() from public, anon;
grant execute on function public.ia_tick() to authenticated;
