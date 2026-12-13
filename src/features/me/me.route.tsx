import { ME_ITEMS } from '@/app/nav';
import { NavRow } from '@/components/NavRow';
import { PageHeader } from '@/components/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { useT } from '@/i18n/use-t';
import { ProfileCard } from './ProfileCard';

export function Component() {
  const t = useT();
  return (
    <>
      <PageHeader title={t('nav.me')} />
      <div className="flex flex-col gap-6">
        <ProfileCard />
        <Panel padding="none" className="max-w-2xl overflow-hidden">
          <ul className="divide-y divide-line">
            {ME_ITEMS.map((item) => (
              <li key={item.id}>
                <NavRow item={item} />
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
