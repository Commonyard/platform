import type { ProjectSummary } from '../../db/reading.ts';

export const Logo = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
    <rect width="24" height="24" rx="6" fill="#2448e0" />
    <g fill="#fff"><rect x="5" y="5" width="6" height="6" rx="1.5" /><rect x="5" y="13" width="6" height="6" rx="1.5" /><rect x="13" y="13" width="6" height="6" rx="1.5" /><rect x="13" y="5" width="6" height="6" rx="1.5" opacity=".45" /></g>
  </svg>
);

const COLORS = ['#2448e0', '#ffcf4d', '#ff7d5c', '#a9dcc3', '#c6b8ff', '#ffb9cd'];

/** The project's picture. Without one, blocks drawn from its number, always the same. */
export function Cover({ project }: { project: Pick<ProjectSummary, 'id' | 'slug' | 'hasCover'> }) {
  if (project.hasCover) {
    return <img className="cover" src={`/projets/${project.slug}/image`} alt="" width="1200" height="800" />;
  }
  const color = (n: number) => COLORS[(project.id + n) % COLORS.length];
  return (
    <svg className="cover" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="600" height="400" fill={color(0)} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={135 + (i % 3) * 115} y={i > 2 ? 210 : 95} width="100" height="100" rx="20"
          fill={(project.id * 7 + i * 5) % 4 === 0 ? color(i % 4 + 1) : '#fff'} />
      ))}
    </svg>
  );
}

/** How much of the project is done. The words next to it say the same thing. */
export const Progress = ({ project }: { project: Pick<ProjectSummary, 'accepted' | 'total'> }) => <progress value={project.accepted} max={project.total || 1} aria-hidden="true" />;

const day = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
export const When = ({ at }: { at: Date }) => <time dateTime={at.toISOString()}>{day.format(at)}</time>;
