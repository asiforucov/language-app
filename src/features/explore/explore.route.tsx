import { EXPLORE_ITEMS } from '@/app/nav';
import { NavRow } from '@/components/NavRow';
import { PageHeader } from '@/components/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { useT } from '@/i18n/use-t';
import { ExtrasPanel } from '../extras/ExtrasPanel';

export function Component() {
  const t = useT();
  return (
    <>
      <PageHeader title={t('nav.explore')} />
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)]">
        <Panel padding="none" className="overflow-hidden">
          <ul className="divide-y divide-line">
            {EXPLORE_ITEMS.map((item) => (
              <li key={item.id}>
                <NavRow item={item} />
              </li>
            ))}
          </ul>
        </Panel>
        <ExtrasPanel />
      </div>
    </>
  );
}
