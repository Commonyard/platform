import { allowed } from '../../../server.ts';
import { t } from '../../../texts/fr.ts';
import { ProjectForm } from '../../forms.tsx';

export default async function NewProjectPage() {
  await allowed('create_project', '/gestion/projets/nouveau');
  return <div className="narrow reviews"><h2>{t.manage.newProject}</h2><ProjectForm /></div>;
}
