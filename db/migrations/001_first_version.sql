-- Base de données de la première version (PostgreSQL).
-- Les règles importantes sont ici, pour qu'une erreur dans le code du site ne puisse pas les casser.

create table people (
  id            bigint generated always as identity primary key,
  github_id     bigint unique,                 -- vide après suppression du compte
  github_login  text,
  display_name  text not null check (char_length(display_name) between 1 and 40),
  role          text not null default 'contributor' check (role in ('contributor', 'owner')),
  blocked_at    timestamptz,
  deleted_at    timestamptz,
  created_at    timestamptz not null default now(),
  check ((deleted_at is null) = (github_id is not null)),
  check (deleted_at is null or github_login is null)
);

create table projects (
  id          bigint generated always as identity primary key,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  name        text not null check (char_length(name) between 1 and 80),
  purpose     text not null check (char_length(purpose) between 1 and 500),
  rules       text not null default '' check (char_length(rules) <= 5000),
  repo_id     bigint unique,
  setup_step  text not null default 'saved' check (setup_step in ('saved', 'repo', 'files', 'protected', 'verified')),
  state       text not null default 'creating' check (state in ('creating', 'open', 'paused', 'archived')),
  created_at  timestamptz not null default now(),
  -- Un projet n'est jamais ouvert avant que sa protection soit vérifiée.
  check (state = 'creating' or (setup_step = 'verified' and repo_id is not null))
);

create table tasks (
  id          bigint generated always as identity primary key,
  project_id  bigint not null references projects (id),
  number      integer not null check (number > 0),
  title       text not null check (char_length(title) between 1 and 120),
  brief       text not null check (char_length(brief) between 1 and 2000),
  created_at  timestamptz not null default now(),
  unique (project_id, number)
);

-- Une réservation suit le travail du début à la fin.
create table reservations (
  id          bigint generated always as identity primary key,
  task_id     bigint not null references tasks (id),
  person_id   bigint not null references people (id),
  code        text not null unique check (code ~ '^CY-[2-9A-HJ-NP-Z]{8}$'),
  status      text not null default 'reserved' check (status in ('reserved', 'checking', 'correction', 'review')),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz,
  ended_at    timestamptz,
  end_reason  text check (end_reason in ('accepted', 'refused', 'expired', 'cancelled', 'stopped')),
  check ((ended_at is null) = (end_reason is null)),
  -- Le temps ne court que lorsque c'est au contributeur d'agir.
  check (ended_at is not null or (status in ('reserved', 'correction')) = (expires_at is not null))
);

-- Une tâche n'est prise que par une personne, et une tâche acceptée ne se reprend plus.
create unique index one_holder_per_task on reservations (task_id)
  where ended_at is null or end_reason = 'accepted';
-- Une personne ne garde pas deux tâches sans avoir encore rien renvoyé.
create unique index one_unstarted_per_person on reservations (person_id)
  where ended_at is null and status = 'reserved';

create table contributions (
  reservation_id  bigint primary key references reservations (id),
  pull_id         bigint not null unique,      -- identifiant GitHub de la pull request
  pull_number     integer not null,
  head_sha        text not null,               -- dernière version vue
  checks          jsonb not null default '[]', -- résultats, dans l'ordre d'affichage
  preview         bytea check (octet_length(preview) <= 500000),
  preview_sha     text,
  approved_sha    text,                        -- version exacte acceptée par le responsable
  message         text check (char_length(message) <= 1000),
  decided_by      bigint references people (id),
  updated_at      timestamptz not null default now(),
  check (approved_sha is null or approved_sha = head_sha)
);

create table journal (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  person_id  bigint references people (id),    -- vide quand le site agit seul
  action     text not null,
  subject    text not null,
  details    jsonb not null default '{}'       -- jamais de nom ni de compte : utiliser person_id
);

create function refuse_change() returns trigger language plpgsql as $$
begin raise exception 'le journal ne se modifie pas'; end $$;
create trigger journal_is_append_only before update or delete on journal
  for each row execute function refuse_change();

-- L'état d'une tâche se déduit de sa réservation : il ne peut pas être faux.
create view task_states as
select t.id as task_id, t.project_id,
       case when r.id is null then 'free' when r.end_reason = 'accepted' then 'accepted' else r.status end as state,
       r.id as reservation_id
from tasks t
left join reservations r on r.task_id = t.id and (r.ended_at is null or r.end_reason = 'accepted');
