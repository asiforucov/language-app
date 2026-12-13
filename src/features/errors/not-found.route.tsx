import { SearchX } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { useT } from '@/i18n/use-t';

export function Component() {
  const t = useT();
  return (
    <EmptyState
      fill
      display
      headingLevel={1}
      icon={SearchX}
      title={t('notFound.title')}
      description={t('notFound.body')}
      action={
        <Button asChild>
          <Link to="/today">{t('placeholder.action')}</Link>
        </Button>
      }
    />
  );
}
