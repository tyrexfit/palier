-- Dinokal : suppression des comptes inactifs depuis 3 ans (recommandation CNIL).
-- Un compte est actif s'il s'est connecté, a sauvegardé ses données, mis à jour son profil d'ami
-- ou reçu des pas automatiques dans les 3 dernières années.
-- Les données restent sur le téléphone de la personne : seule la copie en ligne disparaît.
-- À coller une fois dans Supabase → SQL Editor. Tourne ensuite tout seul le 1er de chaque mois à 4 h.

create extension if not exists pg_cron;

-- Dernière activité connue de chaque compte (utile aussi pour vérifier avant de lancer)
create or replace view public.palier_last_activity as
select u.id as user_id,
       greatest(
         coalesce(u.last_sign_in_at, u.created_at),
         (select max(d.updated_at) from public.palier_data d where d.user_id = u.id),
         (select max(f.updated_at) from public.palier_friend_profile f where f.user_id = u.id),
         (select max(s.day)::timestamptz from public.palier_steps s where s.user_id = u.id)
       ) as last_active
from auth.users u;

-- Personne ne doit pouvoir lire cette vue depuis l'appli
revoke all on public.palier_last_activity from anon, authenticated;

create or replace function public.purge_inactive(dry_run boolean default true) returns int
language plpgsql security definer set search_path = public, auth as $$
declare n int;
begin
  create temp table _old on commit drop as
    select user_id from public.palier_last_activity where last_active < now() - interval '3 years';
  select count(*) into n from _old;
  if not dry_run then
    -- Effacement explicite, même si les tables suppriment déjà en cascade
    delete from public.palier_data where user_id in (select user_id from _old);
    delete from public.palier_friendship where a in (select user_id from _old) or b in (select user_id from _old);
    delete from public.palier_friend_profile where user_id in (select user_id from _old);
    delete from public.palier_steps where user_id in (select user_id from _old);
    delete from public.palier_step_token where user_id in (select user_id from _old);
    delete from public.palier_ia_use where user_id in (select user_id from _old);
    delete from auth.users where id in (select user_id from _old);
  end if;
  return n;
end $$;

revoke all on function public.purge_inactive(boolean) from public, anon, authenticated;

-- Vérifier d'abord, sans rien effacer (doit renvoyer 0 au lancement) :
--   select public.purge_inactive(true);

select cron.unschedule('dinokal-purge-inactifs') where exists (select 1 from cron.job where jobname = 'dinokal-purge-inactifs');
select cron.schedule('dinokal-purge-inactifs', '0 4 1 * *', $$select public.purge_inactive(false)$$);
