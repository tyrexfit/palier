-- T-Rex Fit : amis et défi de la semaine.
-- Chaque personne qui active les amis a un profil public pour ses amis seulement :
-- un prénom, un code d'ami et des scores de la semaine (jamais le poids ni les repas).

create table if not exists public.palier_friend_profile (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 2 and 24),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  stats jsonb not null default '{}'::jsonb check (jsonb_typeof(stats) = 'object' and pg_column_size(stats) < 2000),
  updated_at timestamptz not null default now()
);

create table if not exists public.palier_friendship (
  a uuid not null references auth.users on delete cascade,
  b uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);
create index if not exists palier_friendship_b on public.palier_friendship (b);

alter table public.palier_friend_profile enable row level security;
alter table public.palier_friendship enable row level security;

-- Profils : je vois le mien et ceux de mes amis ; je ne modifie que le mien.
create policy "voir soi et ses amis" on public.palier_friend_profile for select to authenticated
  using (user_id = (select auth.uid()) or exists (select 1 from public.palier_friendship f where f.a = (select auth.uid()) and f.b = user_id));
create policy "creer son profil" on public.palier_friend_profile for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "modifier son profil" on public.palier_friend_profile for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Amitiés : lecture des miennes seulement ; ajout et retrait passent par les fonctions ci-dessous.
create policy "voir ses amities" on public.palier_friendship for select to authenticated
  using (a = (select auth.uid()));

revoke all on public.palier_friend_profile, public.palier_friendship from anon, authenticated;
grant select, insert on public.palier_friend_profile to authenticated;
grant update (name, stats, updated_at) on public.palier_friend_profile to authenticated;
grant select on public.palier_friendship to authenticated;

-- Ajouter un ami avec son code : le lien est créé dans les deux sens.
create or replace function public.add_friend(friend_code text) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); other uuid; n int;
begin
  if me is null then raise exception 'non connecte'; end if;
  if not exists (select 1 from public.palier_friend_profile where user_id = me) then return json_build_object('ok', false, 'why', 'profil'); end if;
  select user_id into other from public.palier_friend_profile where code = upper(trim(friend_code));
  if other is null then return json_build_object('ok', false, 'why', 'inconnu'); end if;
  if other = me then return json_build_object('ok', false, 'why', 'soi'); end if;
  select count(*) into n from public.palier_friendship where a = me;
  if n >= 50 then return json_build_object('ok', false, 'why', 'max'); end if;
  insert into public.palier_friendship (a, b) values (me, other), (other, me) on conflict do nothing;
  return json_build_object('ok', true);
end $$;

-- Retirer un ami : le lien disparaît des deux côtés.
create or replace function public.remove_friend(friend uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.palier_friendship where (a = auth.uid() and b = friend) or (a = friend and b = auth.uid());
$$;

-- Ne plus partager : supprime mon profil d'ami et tous mes liens.
create or replace function public.leave_friends() returns void
language sql security definer set search_path = '' as $$
  delete from public.palier_friendship where a = auth.uid() or b = auth.uid();
  delete from public.palier_friend_profile where user_id = auth.uid();
$$;

revoke execute on function public.add_friend(text), public.remove_friend(uuid), public.leave_friends() from public, anon;
grant execute on function public.add_friend(text), public.remove_friend(uuid), public.leave_friends() to authenticated;
