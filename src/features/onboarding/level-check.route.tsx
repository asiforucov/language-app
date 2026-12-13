import '@/i18n/dict/onboarding';
import { useCallback, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useShellStore } from '@/app/shell-store';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Panel } from '@/components/ui/Panel';
import { showToast } from '@/components/ui/Toast';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import type { PlacementItem } from '@/data/schemas';
import { useAsync } from '@/data/use-async';
import { placementResult, startUnitFor } from '@/engine/placement';
import { cefrIndex } from '@/engine/taxonomy';
import type { DictKey } from '@/i18n/dictionary';
import { Msg } from '@/i18n/Msg';
import { useT } from '@/i18n/use-t';
import { courseOrder } from '../today/course-position';
import { LoadFailed, Waiting } from './flow-states';
import { applyLevelCheck, loadPosition, moveOf, proposedUnit, type Move } from './level-check-data';
import {
  levelOfUnit,
  loadPlacementSession,
  newPlacementSession,
  placementStateOf,
  savePlacementSession,
  type PlacementSession,
} from './onboarding-data';
import { OnboardingLayout } from './OnboardingLayout';
import { PlacementStep } from './PlacementStep';
import { ResultStep, type UnitOption } from './ResultStep';

const STEPS = ['start', 'test', 'result'] as const;
type Step = (typeof STEPS)[number];

const SETTINGS_PATH = '/settings/learning';

const EXPLAIN: Record<Move, DictKey> = {
  forward: 'onb.check.forward',
  stay: 'onb.check.stay',
  back: 'onb.check.back',
};

const ACTION: Record<Move, DictKey> = {
  forward: 'onb.check.actionForward',
  stay: 'onb.check.actionStay',
  back: 'onb.check.actionBack',
};

function stepOf(param: string | undefined): Step {
  return STEPS.find((candidate) => candidate === param) ?? 'start';
}

function pathOf(step: Step): string {
  return step === 'start' ? '/level-check' : `/level-check/${step}`;
}

interface Initial {
  session: PlacementSession | null;
  bank: PlacementItem[];
  units: UnitOption[];
  position: string;
}

function Flow({ initial, step }: { initial: Initial; step: Step }) {
  const { db } = useDatabase();
  const t = useT();
  const navigate = useNavigate();
  const level = useShellStore((state) => state.level);
  const { bank, units, position } = initial;
  const [session, setSession] = useState(initial.session);
  const [chosen, setChosen] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const unitIds = useMemo(() => units.map((unit) => unit.id), [units]);
  const state = useMemo(
    () => (session ? placementStateOf(session.answers, bank) : null),
    [session, bank],
  );

  const go = useCallback(
    (target: Step, replace = false) => {
      void navigate(pathOf(target), { replace });
    },
    [navigate],
  );
  const leave = useCallback(() => {
    void navigate(SETTINGS_PATH);
  }, [navigate]);
  const onDone = useCallback(() => {
    go('result', true);
  }, [go]);
  const failed = useCallback(() => {
    showToast({ message: t('onb.saveFailed'), tone: 'warning' });
  }, [t]);

  const changeSession = (next: PlacementSession) => {
    setSession(next);
    savePlacementSession(db, next).catch(failed);
  };
  const titleOf = (unitId: string) => units.find((unit) => unit.id === unitId)?.titleAz ?? unitId;

  if (step === 'start') {
    const resumable =
      session !== null && state !== null && !state.done && session.answers.length > 0;
    return (
      <OnboardingLayout
        step={0}
        total={2}
        title={t('onb.check.title')}
        onBack={leave}
        footer={
          <Button
            size="lg"
            onClick={() => {
              changeSession(resumable && session ? session : newPlacementSession());
              setChosen(null);
              go('test');
            }}
          >
            {resumable ? t('action.continue') : t('onb.check.begin')}
          </Button>
        }
      >
        <div className="flex flex-col gap-6">
          <Panel
            variant="stage"
            padding="lg"
            className="flex flex-col items-center gap-3 text-center"
          >
            <p className="text-small font-medium text-ink-2">{t('onb.check.current')}</p>
            <p className="tabular font-display text-display font-semibold text-ink">{level}</p>
          </Panel>
          <div className="flex flex-col gap-3">
            <p className="measure text-read text-ink">
              <Msg k="onb.check.why" />
            </p>
            <p className="measure text-read text-ink">
              <Msg k="onb.check.safe" />
            </p>
            <p className="measure text-read text-ink-2">
              <Msg k="onb.level.testHint" />
            </p>
          </div>
        </div>
      </OnboardingLayout>
    );
  }

  if (!session || !state) return <Navigate to={pathOf('start')} replace />;

  if (step === 'test') {
    return (
      <PlacementStep
        bank={bank}
        session={session}
        onChange={changeSession}
        onDone={onDone}
        onLeave={leave}
      />
    );
  }

  const result = placementResult(state);
  const unitId = chosen ?? proposedUnit(result.level, unitIds, position);
  const move = moveOf(unitIds, position, unitId);
  const exact = startUnitFor(result.level, unitIds)?.startsWith(`u-${result.level.toLowerCase()}-`);
  const below =
    move === 'stay' && cefrIndex(result.level) < cefrIndex(levelOfUnit(units, position));

  const save = () => {
    setBusy(true);
    const target = move === 'stay' ? null : { unitId, level: levelOfUnit(units, unitId) };
    applyLevelCheck(db, { checked: result.level, move: target })
      .then(() => {
        showToast({
          tone: 'success',
          message: target
            ? t('onb.check.savedMoved', { unit: titleOf(unitId) })
            : t('onb.check.savedStay'),
        });
        void navigate('/today', { replace: true });
      })
      .catch(() => {
        failed();
        setBusy(false);
      });
  };

  return (
    <>
      <OnboardingLayout
        step={1}
        total={2}
        title={t('onb.result.title')}
        onBack={() => {
          go('start');
        }}
        footer={
          <>
            <Button
              variant="tertiary"
              onClick={() => {
                changeSession(newPlacementSession());
                setChosen(null);
                go('test');
              }}
            >
              {t('onb.result.again')}
            </Button>
            <Button
              size="lg"
              loading={busy}
              onClick={() => {
                if (move === 'back') setConfirming(true);
                else save();
              }}
            >
              {t(ACTION[move])}
            </Button>
          </>
        }
      >
        <ResultStep
          result={result}
          units={units}
          unitId={unitId}
          exact={exact ?? false}
          onChangeUnit={setChosen}
          selectLabel={t('onb.check.unit')}
          explain={
            <div className="flex flex-col gap-2">
              <p className="measure text-read text-ink">
                <Msg k={EXPLAIN[move]} params={{ unit: titleOf(unitId) }} />
              </p>
              {below ? (
                <p className="measure text-read text-ink-2">
                  <Msg k="onb.check.below" />
                </p>
              ) : null}
            </div>
          }
        />
      </OnboardingLayout>
      <Dialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t('onb.check.confirmTitle')}
        description={t('onb.check.confirmBody', { unit: titleOf(unitId) })}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setConfirming(false);
              }}
            >
              {t('action.cancel')}
            </Button>
            <Button
              loading={busy}
              onClick={() => {
                setConfirming(false);
                save();
              }}
            >
              {t('onb.check.actionBack')}
            </Button>
          </>
        }
      />
    </>
  );
}

export function Component() {
  const { db } = useDatabase();
  const params = useParams();
  const step = stepOf(params['*']);
  const loaded = useAsync<Initial | null>(async () => {
    const profile = await db.profile.get('me');
    if (!profile?.onboardingDone) return null;
    const [session, bank, summaries] = await Promise.all([
      loadPlacementSession(db),
      content.placement(),
      content.unitSummaries(),
    ]);
    const units = courseOrder(summaries).map((unit) => ({
      id: unit.id,
      level: unit.level,
      titleAz: unit.titleAz,
    }));
    const position = (await loadPosition(db, summaries)) ?? units[0]?.id;
    if (position === undefined || bank.length === 0) throw new Error('Nothing to check against');
    return { session, bank, units, position };
  }, [db]);
  if (loaded.status === 'loading') return <Waiting />;
  if (loaded.status === 'error') return <LoadFailed />;
  if (loaded.data === null) return <Navigate to="/welcome" replace />;
  return <Flow initial={loaded.data} step={step} />;
}
