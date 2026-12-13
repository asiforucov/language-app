import '@/i18n/dict/credits';
import { ExternalLink } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import type { CreditEntry } from '@/data/content-types';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';

function OutLink({ href, children }: { href: string; children: string }) {
  const t = useT();
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-6 items-center gap-1 text-indigo underline underline-offset-4 pointer-coarse:min-h-11"
    >
      {children}
      <ExternalLink size={14} aria-hidden="true" />
      <span className="sr-only">{t('credits.newTab')}</span>
    </a>
  );
}

function Entry({ entry }: { entry: CreditEntry }) {
  const t = useT();
  return (
    <li className="flex flex-col gap-1.5 py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="text-body font-medium text-ink">
          {entry.url ? <OutLink href={entry.url}>{entry.name}</OutLink> : entry.name}
        </h3>
        <Badge tone="neutral">
          <span className="sr-only">{t('credits.licence')}: </span>
          {entry.licenceUrl ? (
            <a
              href={entry.licenceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-6 min-w-6 items-center justify-center underline underline-offset-2"
            >
              {entry.licence}
            </a>
          ) : (
            entry.licence
          )}
        </Badge>
      </div>
      <p lang="az" className="text-small text-ink-2">
        {entry.use}
      </p>
      <p lang="en" className="text-small text-ink-2 [overflow-wrap:anywhere]">
        {entry.attribution}
      </p>
    </li>
  );
}

function Group({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="font-display text-title-s font-semibold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Component() {
  const t = useT();
  const loaded = useAsync(() => content.credits(), []);
  return (
    <>
      <PageHeader title={t('nav.credits')} description={t('credits.lead')} />
      {loaded.status === 'loading' ? (
        <Skeleton className="h-64 w-full max-w-3xl" aria-busy="true" />
      ) : loaded.status === 'error' ? (
        <EmptyState title={t('credits.error')} />
      ) : (
        <div className="flex max-w-3xl flex-col gap-8">
          <Group id="credits-authored" title={t('credits.authored.title')}>
            <p lang="az" className="measure text-read text-ink-2">
              {t('credits.authored.body')}
            </p>
          </Group>
          <Group id="credits-sources" title={t('credits.sources.title')}>
            {loaded.data.sources.length === 0 ? (
              <p className="text-read text-ink-2">{t('credits.sources.empty')}</p>
            ) : (
              <Panel padding="none" className="px-4">
                <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
                  {loaded.data.sources.map((entry) => (
                    <Entry key={entry.id} entry={entry} />
                  ))}
                </ul>
              </Panel>
            )}
            {loaded.data.sources.some((entry) => entry.shareAlike) ? (
              <p lang="az" className="measure text-small text-ink-2">
                {t('credits.shareAlike')}
              </p>
            ) : null}
          </Group>
          <Group id="credits-assets" title={t('credits.assets.title')}>
            <Panel padding="none" className="px-4">
              <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
                {loaded.data.assets.map((entry) => (
                  <Entry key={entry.id} entry={entry} />
                ))}
              </ul>
            </Panel>
          </Group>
          <Group id="credits-external" title={t('credits.external.title')}>
            <p lang="az" className="measure text-read text-ink-2">
              {t('credits.external.body')}
            </p>
          </Group>
          <Group id="credits-libraries" title={t('credits.libraries.title')}>
            <p className="text-small text-ink-2">{t('credits.libraries.lead')}</p>
            {loaded.data.libraries.length > 0 ? (
              <Panel padding="none" className="overflow-hidden">
                <table className="w-full table-fixed border-collapse text-small">
                  <caption className="sr-only">{t('credits.libraries.title')}</caption>
                  <thead>
                    <tr className="border-b border-line text-left text-ink-2">
                      <th scope="col" className="px-4 py-2 font-medium">
                        {t('credits.col.library')}
                      </th>
                      <th scope="col" className="w-24 px-2 py-2 font-medium">
                        {t('credits.col.version')}
                      </th>
                      <th scope="col" className="w-32 px-4 py-2 font-medium">
                        {t('credits.col.licence')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {loaded.data.libraries.map((library) => (
                      <tr key={library.name} className="border-b border-line last:border-b-0">
                        <th
                          scope="row"
                          lang="en"
                          className="px-4 py-2 text-left font-normal text-ink [overflow-wrap:anywhere]"
                        >
                          {library.name}
                        </th>
                        <td className="tabular px-2 py-2 text-ink-2">{library.version}</td>
                        <td lang="en" className="px-4 py-2 text-ink-2 [overflow-wrap:anywhere]">
                          {library.licence}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            ) : null}
          </Group>
        </div>
      )}
    </>
  );
}
