import type { Exercise } from '@/data/schemas';
import { useT } from '@/i18n/use-t';
import { Panel } from '@/components/ui/Panel';
import { INSTRUCTIONS } from '../exercise-meta';
import { CategorizeExercise } from './CategorizeExercise';
import { ChoiceExercise } from './ChoiceExercise';
import { MatchExercise } from './MatchExercise';
import { SelfRatedExercise } from './SelfRatedExercise';
import { SpotExercise } from './SpotExercise';
import { TextExercise } from './TextExercise';
import { TileExercise } from './TileExercise';
import type { ViewProps } from './types';

export interface ExerciseViewProps extends Omit<ViewProps<Exercise>, 'exercise'> {
  exercise: Exercise;
  translation: string | null;
}

function Body(props: ViewProps<Exercise>) {
  const { exercise } = props;
  switch (exercise.type) {
    case 'mcq-meaning':
    case 'mcq-reverse':
    case 'image-pick':
    case 'listen-pick':
    case 'cloze-choice':
    case 'dialogue-choice':
    case 'explain-why':
    case 'minimal-pair':
    case 'stress-tap':
    case 'true-false':
      return <ChoiceExercise {...props} exercise={exercise} />;
    case 'listen-type':
    case 'translate-type':
    case 'cloze-type':
    case 'dictation':
    case 'transform':
      return <TextExercise {...props} exercise={exercise} />;
    case 'build-sentence':
    case 'reorder':
    case 'spell-scramble':
    case 'order-events':
      return <TileExercise {...props} exercise={exercise} />;
    case 'categorize':
      return <CategorizeExercise {...props} exercise={exercise} />;
    case 'match-pairs':
      return <MatchExercise {...props} exercise={exercise} />;
    case 'error-spot':
    case 'error-correct':
      return <SpotExercise {...props} exercise={exercise} />;
    case 'speak-aloud':
    case 'timed-talk':
    case 'free-write':
    case 'shadow':
      return <SelfRatedExercise {...props} exercise={exercise} />;
    default:
      return null;
  }
}

export function ExerciseView({ translation, ...props }: ExerciseViewProps) {
  const t = useT();
  const { exercise } = props;
  return (
    <Panel variant="stage" padding="lg" className="flex flex-col items-center gap-6 text-center">
      <h2 className="text-body font-medium text-ink-2">
        {exercise.instructionAz ?? t(INSTRUCTIONS[exercise.type])}
      </h2>
      <Body {...props} />
      {translation ? (
        <p lang="az" className="rounded-m bg-mist px-4 py-2 text-read text-ink-2">
          {translation}
        </p>
      ) : null}
    </Panel>
  );
}
