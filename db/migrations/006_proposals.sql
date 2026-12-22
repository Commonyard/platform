-- Un projet commence par une proposition, sans dépôt GitHub.
-- draft : son auteur l'écrit. proposed : tout le monde peut la lire. Ensuite, le responsable la lance.
alter table projects drop constraint projects_state_check;
alter table projects add constraint projects_state_check check (state in ('draft', 'proposed', 'creating', 'open', 'paused', 'archived'));
alter table projects alter column state set default 'draft';

alter table projects drop constraint projects_check;
alter table projects add constraint started_projects_are_verified
  check (state in ('draft', 'proposed', 'creating') or (setup_step = 'verified' and repo_id is not null));
alter table projects drop constraint open_projects_have_a_repo;
alter table projects add constraint started_projects_have_a_repo check (state in ('draft', 'proposed', 'creating') or repo_name is not null);
-- Tant que le projet n'est pas lancé, rien n'existe chez GitHub.
alter table projects add constraint proposals_have_no_repo check (state not in ('draft', 'proposed') or (setup_step = 'saved' and repo_id is null));

-- La présentation du projet, en Markdown. Elle est copiée dans le dépôt au lancement.
alter table projects add column doc text not null default '' check (char_length(doc) <= 12000);
alter table projects add constraint proposals_have_a_doc check (state <> 'proposed' or doc <> '');
alter table projects add column proposed_by bigint references people (id);
create index projects_by_author on projects (proposed_by) where state in ('draft', 'proposed');
