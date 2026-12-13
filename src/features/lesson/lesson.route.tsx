import '@/i18n/dict/lesson';
import { useParams } from 'react-router';
import { content } from '@/data/content-loader';
import { useAsync } from '@/data/use-async';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { unitIdOfLesson } from '@/engine/lesson-session';
import { useT } from '@/i18n/use-t';
import { Link } from 'react-router';
import { LessonRunner } from './LessonRunner';

export function Component() {
  const t = useT();
  const { lessonId = '' } = useParams();
  const unitId = unitIdOfLesson(lessonId);
  const loaded = useAsync(
    () => (unitId ? content.unitContext(unitId) : Promise.resolve(null)),
    [unitId],
  );

  if (loaded.status === 'loading') {
    return (
      <div
        className="mx-auto flex min-h-dvh max-w-(--stage-max) flex-col gap-4 p-6"
        aria-busy="true"
      >
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const ctx = loaded.status === 'ready' ? loaded.data : null;
  const lesson = ctx?.unit.lessons.find((candidate) => candidate.id === lessonId);
  if (!ctx || !lesson) {
    return (
      <main
        id="main"
        className="mx-auto flex min-h-dvh max-w-(--stage-max) items-center justify-center p-6"
      >
        <EmptyState
          title={loaded.status === 'error' ? t('lesson.error.title') : t('lesson.notFound.title')}
          description={
            loaded.status === 'error' ? t('lesson.error.body') : t('lesson.notFound.body')
          }
          action={
            <Button asChild>
              <Link to="/map">{t('lesson.toCourse')}</Link>
            </Button>
          }
        />
      </main>
    );
  }
  return <LessonRunner env={{ ctx, lesson }} exitTo={`/unit/${ctx.unit.id}`} />;
}
