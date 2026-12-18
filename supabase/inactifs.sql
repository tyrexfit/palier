-- Dinokal : suppression des comptes inactifs depuis 3 ans (recommandation CNIL).
-- Un compte est actif s'il s'est connecté, a sauvegardé ses données, mis à jour son profil d'ami
-- ou reçu des pas automatiques dans les 3 dernières années.
-- Les données restent sur le téléphone de la personne : seule la copie en ligne disparaît.
-- À coller une fois dans Supabase → SQL Editor. Tourne ensuite tout seul le 1er de chaque mois à 4 h.

create extension if not exists pg_cron with schema pg_catalog;

-- dry_run = true : compte seulement, n'efface rien
create or replace function public.purge_inactive(dry_run boolean default true) returns int
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare old uuid[]; n int;
begin
  select coalesce(array_agg(u.id), '{}') into old
  from auth.users u
  where greatest(
          coalesce(u.last_sign_in_at, u.created_at),
          (select max(d.updated_at) from public.palier_data d where d.user_id = u.id),
          (select max(f.updated_at) from public.palier_friend_profile f where f.user_id = u.id),
          (select max(s.day)::timestamptz from public.palier_steps s where s.user_id = u.id)
        ) < now() - interval '3 years';
  n := cardinality(old);
  if not dry_run and n > 0 then
    -- Effacement explicite, même si les tables suppriment déjà en cascade
    delete from public.palier_data where user_id = any(old);
    delete from public.palier_friendship where a = any(old) or b = any(old);
    delete from public.palier_friend_profile where user_id = any(old);
    delete from public.palier_steps where user_id = any(old);
    delete from public.palier_step_token where user_id = any(old);
    delete from public.palier_ia_use where user_id = any(old);
    delete from auth.users where id = any(old);
  end if;
  return n;
end $$;

-- Personne ne peut l'appeler depuis l'appli
revoke all on function public.purge_inactive(boolean) from public, anon, authenticated;

-- Essai à blanc (doit renvoyer 0 au lancement) :
--   select public.purge_inactive(true);

-- Passage automatique le 1er de chaque mois à 4 h (heure UTC)
select cron.unschedule('dinokal-purge-inactifs') where exists (select 1 from cron.job where jobname = 'dinokal-purge-inactifs');
select cron.schedule('dinokal-purge-inactifs', '0 4 1 * *', $$select public.purge_inactive(false)$$);
