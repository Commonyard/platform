-- L'image d'un travail est gardée avec lui. On retrouve vite ce qui attend une relecture.
create index work_in_progress on reservations (status) where ended_at is null;

-- Pour l'instant, on participe sur invitation du responsable.
alter table people add column invited_at timestamptz;

-- Qui a accès au dépôt de quel projet. « leaving » : accès à retirer dès que GitHub répond.
create table project_members (
  project_id    bigint not null references projects (id),
  person_id     bigint not null references people (id),
  github_login  text not null,
  state         text not null check (state in ('pending', 'joined', 'leaving')),
  primary key (project_id, person_id)
);
