-- Dernière fois où le site est allé voir ce projet chez GitHub, même sans réponse.
-- Sert à ne pas redemander à chaque visite.
alter table projects add column looked_at timestamptz;
