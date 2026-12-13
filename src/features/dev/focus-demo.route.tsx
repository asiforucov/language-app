import { Languages, Lightbulb, Volume2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { FocusLayout, type FocusTool } from '@/app/layouts/FocusLayout';
import { AudioControls } from '@/components/AudioControls';
import { ChoiceList, type Choice } from '@/components/ChoiceList';
import { IpaText } from '@/components/IpaText';
import { RespellText } from '@/components/RespellText';
import { StatusBanner } from '@/components/StatusBanner';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { SegmentedProgress, type SegmentStatus } from '@/components/ui/Progress';
import { useT } from '@/i18n/use-t';

const CHOICES: readonly Choice[] = [
  { value: 'iş yoldaşı', label: 'iş yoldaşı', lang: 'az' },
  { value: 'müəllim', label: 'müəllim', lang: 'az' },
  { value: 'tələbə', label: 'tələbə', lang: 'az' },
  { value: 'dost', label: 'dost', lang: 'az' },
];
const CORRECT = 'iş yoldaşı';
const SEGMENTS: SegmentStatus[] = [
  'done',
  'done',
  'done',
  'wrong',
  'done',
  'done',
  'current',
  'todo',
  'todo',
  'todo',
  'todo',
  'todo',
];

export function Component() {
  const t = useT();
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const [checked, setChecked] = useState(false);
  const [hinted, setHinted] = useState(false);
  const [translated, setTranslated] = useState(false);

  const tools = useMemo<FocusTool[]>(
    () => [
      {
        id: 'hint',
        label: 'action.hint',
        icon: Lightbulb,
        combo: 'h',
        onTrigger: () => {
          setHinted(true);
        },
        disabled: checked,
      },
      {
        id: 'translate',
        label: 'action.translate',
        icon: Languages,
        combo: 't',
        onTrigger: () => {
          setTranslated((current) => !current);
        },
      },
      {
        id: 'listen',
        label: 'action.listen',
        icon: Volume2,
        combo: 'space',
        onTrigger: () => undefined,
      },
    ],
    [checked],
  );

  const next = () => {
    setChecked(false);
    setValue('');
    setHinted(false);
  };

  return (
    <FocusLayout
      onClose={() => {
        void navigate('/dev/ui');
      }}
      progress={<SegmentedProgress segments={SEGMENTS} label="Lesson progress" />}
      counter="7/12"
      reward={
        <Badge tone="saffron" numeric>
          +14 XP
        </Badge>
      }
      tools={tools}
      secondary={
        checked ? null : (
          <Button variant="tertiary" onClick={next}>
            {t('action.skip')}
          </Button>
        )
      }
      primary={
        <Button
          className="flex-1 md:flex-none"
          disabled={value === ''}
          onClick={() => {
            setChecked(true);
          }}
        >
          {t('action.check')}
        </Button>
      }
      feedback={
        checked ? (
          <div className="mx-auto flex max-w-(--stage-max) flex-col gap-3 px-3 py-4 md:px-6">
            <StatusBanner tone={value === CORRECT ? 'correct' : 'notYet'}>
              <p>
                <span className="font-medium">{t('status.correctAnswer')}: </span>
                <span lang="az">{CORRECT}</span>
              </p>
              <p className="text-ink-2">colleague: iş yoldaşı, həmkar.</p>
            </StatusBanner>
            <Button className="w-full md:ml-auto md:w-auto" onClick={next}>
              {t('action.next')}
            </Button>
          </div>
        ) : null
      }
    >
      <h1 className="sr-only">Lesson</h1>
      <Panel variant="stage" padding="lg" className="flex flex-col items-center gap-6 text-center">
        <p className="text-read text-ink-2">Sözü dinlə və düzgün mənasını seç</p>
        <div className="flex flex-col items-center gap-3">
          <p lang="en" className="text-prompt font-semibold text-ink">
            colleague
          </p>
          <p className="flex items-baseline gap-3">
            <IpaText value="/ˈkɑːliːɡ/" />
            <RespellText value="ˈkaaliiq" />
          </p>
          <AudioControls text="colleague" className="justify-center" />
        </div>
        {hinted ? (
          <StatusBanner tone="info" className="w-full text-left">
            <p>Bu söz iş yerində yanında işləyən adama deyilir.</p>
          </StatusBanner>
        ) : null}
        {translated ? (
          <p lang="az" className="text-read text-ink-2">
            Mənim iş yoldaşım Bakıdandır.
          </p>
        ) : null}
        <ChoiceList
          aria-label="Meaning"
          choices={CHOICES}
          value={value}
          onValueChange={setValue}
          result={checked ? { correct: CORRECT, chosen: value } : null}
        />
      </Panel>
    </FocusLayout>
  );
}
