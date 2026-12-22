-- Nom complet du dépôt, par exemple « Commonyard/mon-projet », pour ouvrir Claude et suivre les pull requests.
alter table projects add column repo_name text check (repo_name ~ '^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$');
-- Aucun vrai projet n'existe encore au moment de cette mise à jour.
alter table projects add constraint open_projects_have_a_repo check (state = 'creating' or repo_name is not null);

-- Contrôles qui doivent réussir avant la relecture, avec leur nom exact dans GitHub Actions.
alter table projects add column required_checks text[] not null default '{check}' check (cardinality(required_checks) > 0);

-- Dernier passage réussi chez GitHub. Vide : jamais.
alter table projects add column synced_at timestamptz;

create index reservations_by_person on reservations (person_id, ended_at);

-- Ce qui ne va pas dans la dernière version : contrôle échoué, fichier réservé modifié, trop de fichiers.
alter table contributions rename column checks to problems;

-- Quelqu'un peut rendre une tâche, la reprendre, et renvoyer la même pull request avec le nouveau code.
alter table contributions drop constraint contributions_pull_id_key;
create index contributions_by_pull on contributions (pull_id);
