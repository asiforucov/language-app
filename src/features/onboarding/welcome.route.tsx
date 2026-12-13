import '@/i18n/dict/onboarding';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useUiStore } from '@/app/ui-store';
import { Button } from '@/components/ui/Button';
import { showToast } from '@/components/ui/Toast';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useSettingsStore } from '@/data/settings';
import { useAsync } from '@/data/use-async';
import { placementResult, startUnitFor } from '@/engine/placement';
import type { CefrLevel } from '@/engine/taxonomy';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { courseOrder } from '../today/course-position';
import { LoadFailed, Waiting } from './flow-states';
import { InterestsStep, WhyStep } from './GoalsStep';
import { LevelStep, type StartMode } from './LevelStep';
import {
  finishOnboarding,
  firstLessonOf,
  levelOfUnit,
  loadDraft,
  loadPlacementSession,
  newPlacementSession,
  placementStateOf,
  saveDraft,
  savePlacementSession,
  type Draft,
  type PlacementSession,
} from './onboarding-data';
import { OnboardingLayout } from './OnboardingLayout';
import { PlacementStep } from './PlacementStep';
import { AccentStep, GoalStep, NameStep } from './ProfileStep';
import { ResultStep, type UnitOption } from './ResultStep';
import { WelcomeStep } from './WelcomeStep';

const STEPS = [
  'welcome',
  'name',
  'accent',
  'goal',
  'why',
  'interests',
  'level',
  'placement',
  'result',
] as const;
type Step = (typeof STEPS)[number];

const TITLES: Record<Exclude<Step, 'placement'>, DictKey> = {
  welcome: 'onb.welcome.title',
  name: 'onb.name.title',
  accent: 'onb.profile.accent',
  goal: 'onb.goal.title',
  why: 'onb.goals.title',
  interests: 'onb.interests.title',
  level: 'onb.level.title',
  result: 'onb.result.title',
};

const POSITION: Record<Exclude<Step, 'placement'>, number> = {
  welcome: 0,
  name: 1,
  accent: 2,
  goal: 3,
  why: 4,
  interests: 5,
  level: 6,
  result: 7,
};
const TOTAL = 8;

function stepOf(param: string | undefined): Step {
  return STEPS.find((candidate) => candidate === param) ?? 'welcome';
}

function pathOf(step: Step): string {
  return step === 'welcome' ? '/welcome' : `/welcome/${step}`;
}

interface Initial {
  draft: Draft;
  session: PlacementSession | null;
  units: UnitOption[];
}

function Flow({ initial, step }: { initial: Initial; step: Step }) {
  const { db } = useDatabase();
  const t = useT();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(initial.draft);
  const [session, setSession] = useState(initial.session);
  const [mode, setMode] = useState<StartMode>(
    initial.session && initial.session.answers.length > 0 ? 'test' : 'zero',
  );
  const [chosenUnit, setChosenUnit] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const units = initial.units;
  const unitIds = useMemo(() => units.map((unit) => unit.id), [units]);

  const go = useCallback(
    (target: Step, replace = false) => {
      void navigate(pathOf(target), { replace });
    },
    [navigate],
  );
  const failed = useCallback(() => {
    showToast({ message: t('onb.saveFailed'), tone: 'warning' });
  }, [t]);

  const change = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    saveDraft(db, next).catch(failed);
  };

  const finish = (level: CefrLevel, startUnitId: string, checkedLevel?: CefrLevel) => {
    setBusy(true);
    finishOnboarding(db, { draft, level, startUnitId, ...(checkedLevel ? { checkedLevel } : {}) })
      .then(() => useSettingsStore.getState().init(db))
      .then(() => navigate(`/learn/${firstLessonOf(startUnitId)}`, { replace: true }))
      .catch(() => {
        failed();
        setBusy(false);
      });
  };

  const changeSession = (next: PlacementSession) => {
    setSession(next);
    savePlacementSession(db, next).catch(failed);
  };

  const beginTest = () => {
    const next = session ?? newPlacementSession();
    changeSession(next);
    go('placement');
  };

  const onDone = useCallback(() => {
    go('result', true);
  }, [go]);
  const onLeave = useCallback(() => {
    go('level', true);
  }, [go]);

  if (step === 'placement') {
    return (
      <PlacementLoader
        session={session ?? newPlacementSession()}
        onChange={changeSession}
        onDone={onDone}
        onLeave={onLeave}
      />
    );
  }

  const back =
    step === 'welcome'
      ? null
      : () => {
          go(step === 'result' ? 'level' : (STEPS[STEPS.indexOf(step) - 1] ?? 'welcome'));
        };
  const next = (target: Step) => (
    <Button
      size="lg"
      onClick={() => {
        go(target);
      }}
    >
      {t('action.continue')}
    </Button>
  );
  const layout = (footer: ReactNode, body: ReactNode) => (
    <OnboardingLayout
      step={POSITION[step]}
      total={TOTAL}
      title={t(TITLES[step])}
      onBack={back}
      footer={footer}
    >
      {body}
    </OnboardingLayout>
  );

  switch (step) {
    case 'welcome':
      return layout(
        <Button
          size="lg"
          onClick={() => {
            go('name');
          }}
        >
          {t('onb.welcome.start')}
        </Button>,
        <WelcomeStep />,
      );
    case 'name':
      return layout(next('accent'), <NameStep draft={draft} onChange={change} />);
    case 'accent':
      return layout(next('goal'), <AccentStep draft={draft} onChange={change} />);
    case 'goal':
      return layout(next('why'), <GoalStep draft={draft} onChange={change} />);
    case 'why':
      return layout(next('interests'), <WhyStep draft={draft} onChange={change} />);
    case 'interests':
      return layout(next('level'), <InterestsStep draft={draft} onChange={change} />);
    case 'level':
      return layout(
        <Button
          size="lg"
          loading={busy}
          onClick={() => {
            if (mode === 'test') beginTest();
            else finish('A0', startUnitFor('A0', unitIds) ?? unitIds[0] ?? 'u-a0-01');
          }}
        >
          {t('action.continue')}
        </Button>,
        <LevelStep mode={mode} onChange={setMode} />,
      );
    case 'result':
      return (
        <ResultLoader
          session={session}
          units={units}
          unitIds={unitIds}
          chosenUnit={chosenUnit}
          onChoose={setChosenUnit}
          busy={busy}
          back={back}
          onAccept={(unitId, checkedLevel) => {
            finish(levelOfUnit(units, unitId), unitId, checkedLevel);
          }}
          onRetake={() => {
            changeSession(newPlacementSession());
            setChosenUnit(null);
            go('placement');
          }}
        />
      );
  }
}

function PlacementLoader(props: {
  session: PlacementSession;
  onChange: (session: PlacementSession) => void;
  onDone: () => void;
  onLeave: () => void;
}) {
  const bank = useAsync(() => content.placement(), []);
  if (bank.status === 'loading') return <Waiting />;
  if (bank.status === 'error' || bank.data.length === 0) return <LoadFailed />;
  return <PlacementStep bank={bank.data} {...props} />;
}

function ResultLoader(props: {
  session: PlacementSession | null;
  units: UnitOption[];
  unitIds: string[];
  chosenUnit: string | null;
  onChoose: (unitId: string) => void;
  busy: boolean;
  back: (() => void) | null;
  onAccept: (unitId: string, checkedLevel: CefrLevel) => void;
  onRetake: () => void;
}) {
  const t = useT();
  const { session, units, unitIds, chosenUnit, onChoose, busy, back, onAccept, onRetake } = props;
  const bank = useAsync(() => content.placement(), []);
  if (!session) return <Navigate to="/welcome/level" replace />;
  if (bank.status === 'loading') return <Waiting />;
  if (bank.status === 'error') return <LoadFailed />;
  const state = placementStateOf(session.answers, bank.data);
  if (!state) return <Navigate to="/welcome/level" replace />;
  const result = placementResult(state);
  const suggested = startUnitFor(result.level, unitIds);
  const unitId = chosenUnit ?? suggested ?? unitIds[0] ?? 'u-a0-01';
  const exact = suggested?.startsWith(`u-${result.level.toLowerCase()}-`) ?? false;
  return (
    <OnboardingLayout
      step={POSITION.result}
      total={TOTAL}
      title={t(TITLES.result)}
      onBack={back}
      footer={
        <>
          <Button variant="tertiary" onClick={onRetake}>
            {t('onb.result.again')}
          </Button>
          <Button
            size="lg"
            loading={busy}
            onClick={() => {
              onAccept(unitId, result.level);
            }}
          >
            {t('onb.result.accept')}
          </Button>
        </>
      }
    >
      <ResultStep
        result={result}
        units={units}
        unitId={unitId}
        exact={exact}
        onChangeUnit={onChoose}
      />
    </OnboardingLayout>
  );
}

export function Component() {
  const { db } = useDatabase();
  const params = useParams();
  const step = stepOf(params['*']);
  const accent = useUiStore((state) => state.accent);
  const loaded = useAsync<Initial>(async () => {
    const [draft, session, summaries] = await Promise.all([
      loadDraft(db, accent),
      loadPlacementSession(db),
      content.unitSummaries(),
    ]);
    return {
      draft,
      session,
      units: courseOrder(summaries).map((unit) => ({
        id: unit.id,
        level: unit.level,
        titleAz: unit.titleAz,
      })),
    };
  }, [db]);
  if (loaded.status === 'loading') return <Waiting />;
  if (loaded.status === 'error') return <LoadFailed />;
  return <Flow initial={loaded.data} step={step} />;
}
