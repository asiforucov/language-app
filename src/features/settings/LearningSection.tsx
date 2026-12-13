import '@/i18n/dict/settings';
import { useState } from 'react';
import { Link } from 'react-router';
import { useShellStore } from '@/app/shell-store';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SwitchField } from '@/components/ui/Switch';
import { Select } from '@/components/ui/Select';
import { showToast } from '@/components/ui/Toast';
import { useDatabase } from '@/data/db-context';
import type { Profile } from '@/data/schemas';
import { useSettingsStore, type SettingsValues } from '@/data/settings';
import { useAsync } from '@/data/use-async';
import { localDateKey } from '@/engine/dates';
import { useT } from '@/i18n/use-t';
import { formatDateAz, weekdayNameAz } from '@/lib/datetime';
import { localTimeZone } from '@/lib/time-zone';
import { GoalChips, InterestChips } from '../onboarding/GoalsStep';
import { isInterest } from '../onboarding/onboarding-data';
import { SectionList, SettingRow } from './SettingRow';
import {
  loadProfile,
  saveGoals,
  saveInterests,
  saveName,
  saveProfileMinutes,
} from './settings-data';
import { useSaveSetting, withCurrent } from './use-save-setting';

const MINUTES = [15, 20, 30, 45, 60, 90, 120, 180, 240];
const NEW_CARDS = [10, 15, 20, 25, 30, 40, 60];
const BATCHES = [50, 100, 150, 200, 300, 500];
const INTERVALS = [90, 180, 365, 540, 730];
const RETENTIONS = [0.8, 0.85, 0.9, 0.95];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const NO_REST_DAY = 'none';

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function NameRow({ profile }: { profile: Profile | null }) {
  const t = useT();
  const { db } = useDatabase();
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? profile?.name ?? '';
  return (
    <SettingRow id="name" label={t('settings.name')} hint={t('settings.name.hint')}>
      <Input
        aria-labelledby="name-label"
        value={shown}
        maxLength={40}
        autoComplete="given-name"
        disabled={profile === null}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        onBlur={() => {
          if (draft !== null && draft.trim() !== (profile?.name ?? '')) {
            saveName(db, draft).catch(() => undefined);
          }
        }}
      />
    </SettingRow>
  );
}

function LevelRow({ profile }: { profile: Profile | null }) {
  const t = useT();
  const level = useShellStore((state) => state.level);
  const check = profile?.levelCheck;
  const last = check
    ? t('settings.level.checked', {
        date: formatDateAz(localDateKey(new Date(check.at), localTimeZone())),
        level: check.level,
      })
    : t('settings.level.never');
  const hint = profile ? `${last} ${t('settings.level.safe')}` : '';
  return (
    <SettingRow id="level" label={t('settings.level', { level })} {...(hint ? { hint } : {})}>
      <Button asChild variant="secondary" className="w-full">
        <Link to="/level-check">
          {t(check ? 'settings.level.recheck' : 'settings.level.check')}
        </Link>
      </Button>
    </SettingRow>
  );
}

function useChosen<T>(stored: readonly T[], save: (next: T[]) => Promise<void>) {
  const t = useT();
  const [chosen, setChosen] = useState<T[] | null>(null);
  const change = (next: T[]) => {
    setChosen(next);
    save(next).catch(() => {
      setChosen(null);
      showToast({ tone: 'warning', message: t('settings.saveFailed') });
    });
  };
  return { shown: chosen ?? stored, change };
}

function GoalsRow({ profile }: { profile: Profile | null }) {
  const t = useT();
  const { db } = useDatabase();
  const { shown, change } = useChosen(profile?.goals ?? [], (next) => saveGoals(db, next));
  return (
    <SettingRow id="goals" label={t('settings.goals')} hint={t('settings.goals.hint')}>
      <div className="flex flex-wrap gap-2">
        <GoalChips value={shown} onChange={change} disabled={profile === null} />
      </div>
    </SettingRow>
  );
}

function InterestsRow({ profile }: { profile: Profile | null }) {
  const t = useT();
  const { db } = useDatabase();
  const { shown, change } = useChosen(profile?.interests.filter(isInterest) ?? [], (next) =>
    saveInterests(db, next),
  );
  return (
    <SettingRow id="interests" label={t('settings.interests')} hint={t('settings.interests.hint')}>
      <div className="flex flex-wrap gap-2">
        <InterestChips value={shown} onChange={change} disabled={profile === null} />
      </div>
    </SettingRow>
  );
}

function EveningRow({ value }: { value: string }) {
  const t = useT();
  const save = useSaveSetting();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <SettingRow id="evening" label={t('settings.evening')} hint={t('settings.evening.hint')}>
      <Input
        type="time"
        aria-labelledby="evening-label"
        value={draft ?? value}
        onChange={(event) => {
          setDraft(event.target.value);
          if (TIME.test(event.target.value)) save('eveningTime', event.target.value);
        }}
        onBlur={() => {
          setDraft(null);
        }}
      />
    </SettingRow>
  );
}

function RestDayRow({ value }: { value: number | null }) {
  const t = useT();
  const save = useSaveSetting();
  return (
    <SettingRow id="restday" label={t('settings.restDay')} hint={t('settings.restDay.hint')}>
      <Select
        aria-label={t('settings.restDay')}
        value={value === null ? NO_REST_DAY : String(value)}
        onValueChange={(next) => {
          save('restWeekday', next === NO_REST_DAY ? null : Number(next));
        }}
        options={[
          { value: NO_REST_DAY, label: t('settings.restDay.none') },
          ...WEEK_ORDER.map((weekday) => ({
            value: String(weekday),
            label: weekdayNameAz(weekday),
          })),
        ]}
      />
    </SettingRow>
  );
}

export function LearningSection() {
  const t = useT();
  const { db } = useDatabase();
  const values = useSettingsStore((state) => state.values);
  const save = useSaveSetting();
  const loaded = useAsync(() => loadProfile(db), [db]);
  const profile = loaded.status === 'ready' ? loaded.data : null;
  const respell: SettingsValues['respell'][] = ['auto', 'always', 'never'];
  const newCardCounts =
    typeof values.newCardsPerBatch === 'number'
      ? withCurrent(NEW_CARDS, values.newCardsPerBatch)
      : NEW_CARDS;
  const newCardsValue =
    values.newCardsPerBatch === 'auto' ? 'auto' : String(values.newCardsPerBatch);

  return (
    <SectionList>
      <NameRow profile={profile} />
      <LevelRow profile={profile} />
      <GoalsRow profile={profile} />
      <InterestsRow profile={profile} />
      <SettingRow id="goal" label={t('settings.dailyGoal')} hint={t('settings.dailyGoal.hint')}>
        <Select
          aria-label={t('settings.dailyGoal')}
          value={String(values.dailyMinutes)}
          onValueChange={(value) => {
            const minutes = Number(value);
            save('dailyMinutes', minutes);
            saveProfileMinutes(db, minutes).catch(() => undefined);
          }}
          options={withCurrent(MINUTES, values.dailyMinutes).map((minutes) => ({
            value: String(minutes),
            label: t('settings.minutes', { count: minutes }),
          }))}
        />
      </SettingRow>
      <SettingRow id="newcards" label={t('settings.newCards')} hint={t('settings.newCards.hint')}>
        <Select
          aria-label={t('settings.newCards')}
          value={newCardsValue}
          onValueChange={(value) => {
            save('newCardsPerBatch', value === 'auto' ? 'auto' : Number(value));
          }}
          options={[
            { value: 'auto', label: t('settings.auto') },
            ...newCardCounts.map((count) => ({
              value: String(count),
              label: t('settings.cards', { count }),
            })),
          ]}
        />
      </SettingRow>
      <SettingRow
        id="batch"
        label={t('settings.reviewBatch')}
        hint={t('settings.reviewBatch.hint')}
      >
        <Select
          aria-label={t('settings.reviewBatch')}
          value={String(values.reviewBatchSize)}
          onValueChange={(value) => {
            save('reviewBatchSize', Number(value));
          }}
          options={withCurrent(BATCHES, values.reviewBatchSize).map((count) => ({
            value: String(count),
            label: t('settings.cards', { count }),
          }))}
        />
      </SettingRow>
      <SettingRow
        id="retention"
        label={t('settings.retention')}
        hint={t('settings.retention.hint')}
      >
        <Select
          aria-label={t('settings.retention')}
          value={String(values.desiredRetention)}
          onValueChange={(value) => {
            save('desiredRetention', Number(value));
          }}
          options={[...new Set([...RETENTIONS, values.desiredRetention])]
            .sort((a, b) => a - b)
            .map((value) => ({ value: String(value), label: percent(value) }))}
        />
      </SettingRow>
      <SettingRow
        id="interval"
        label={t('settings.maxInterval')}
        hint={t('settings.maxInterval.hint')}
      >
        <Select
          aria-label={t('settings.maxInterval')}
          value={String(values.maxIntervalDays)}
          onValueChange={(value) => {
            save('maxIntervalDays', Number(value));
          }}
          options={withCurrent(INTERVALS, values.maxIntervalDays).map((count) => ({
            value: String(count),
            label: t('settings.days', { count }),
          }))}
        />
      </SettingRow>
      <SettingRow id="respell" label={t('settings.respell')} hint={t('settings.respell.hint')}>
        <SegmentedControl
          aria-label={t('settings.respell')}
          fullWidth
          value={values.respell}
          onValueChange={(value) => {
            const next = respell.find((entry) => entry === value);
            if (next) save('respell', next);
          }}
          options={[
            { value: 'auto', label: t('settings.auto') },
            { value: 'always', label: t('settings.always') },
            { value: 'never', label: t('settings.never') },
          ]}
        />
      </SettingRow>
      <EveningRow value={values.eveningTime} />
      <RestDayRow value={values.restWeekday} />
      <SwitchField
        label={t('settings.pomodoro')}
        hint={t('settings.pomodoro.hint')}
        checked={values.pomodoro}
        onCheckedChange={(checked) => {
          save('pomodoro', checked);
        }}
        className="py-4"
      />
    </SectionList>
  );
}
