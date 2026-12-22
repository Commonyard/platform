-- L'image de couverture d'un projet, en WebP.
alter table projects add column cover bytea check (octet_length(cover) <= 500000);

-- Une session par appareil connecté. Le jeton lui-même n'est jamais enregistré, seulement son empreinte.
create table sessions (
  token_hash  text primary key check (char_length(token_hash) = 64),
  person_id   bigint not null references people (id),
  expires_at  timestamptz not null
);
create index sessions_by_person on sessions (person_id);

-- Une personne bloquée peut supprimer son compte. On garde seulement son numéro GitHub,
-- sans nom, pour qu'elle ne revienne pas avec un compte neuf.
create table blocked_accounts (
  github_id   bigint primary key,
  created_at  timestamptz not null default now()
);
