import { Bookmark, Plus, Search, Settings, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useShellStore } from '@/app/shell-store';
import { useUiStore, type TextSize, type ThemePref } from '@/app/ui-store';
import { AudioControls } from '@/components/AudioControls';
import { NarMark } from '@/components/brand/NarMark';
import { IpaText } from '@/components/IpaText';
import { PageHeader } from '@/components/PageHeader';
import { PomegranateMeter } from '@/components/PomegranateMeter';
import { RespellText } from '@/components/RespellText';
import { StampSvg } from '@/components/StampSvg';
import { StatusBanner } from '@/components/StatusBanner';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Checkbox, CheckboxField } from '@/components/ui/Checkbox';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Chip } from '@/components/ui/Chip';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { Kbd, KeyHint } from '@/components/ui/Kbd';
import { Panel } from '@/components/ui/Panel';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/Popover';
import { ProgressBar, ProgressRing, SegmentedProgress } from '@/components/ui/Progress';
import { RadioCards } from '@/components/ui/RadioCards';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Select } from '@/components/ui/Select';
import { Sheet } from '@/components/ui/Sheet';
import { Skeleton, SkeletonText } from '@/components/ui/Skeleton';
import { Spinner } from '@/components/ui/Spinner';
import { SwitchField } from '@/components/ui/Switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { showToast } from '@/components/ui/Toast';
import { Tooltip } from '@/components/ui/Tooltip';
import { WordPopover } from '@/components/WordPopover';
import { LEVELS, type Level } from '@/i18n/types';
import { useT } from '@/i18n/use-t';

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 border-t border-line pt-8">
      <h2 id={id} className="text-title font-semibold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="text-small font-medium text-ink-2">{label}</p>
      <div className="flex min-w-0 flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

const SWATCHES = [
  ['indigo', 'bg-indigo'],
  ['nar', 'bg-nar'],
  ['saffron', 'bg-saffron'],
  ['leaf', 'bg-leaf'],
  ['brick', 'bg-brick'],
  ['ivory', 'bg-ivory'],
  ['ink', 'bg-ink'],
  ['ink-2', 'bg-ink-2'],
  ['ink-3', 'bg-ink-3'],
  ['paper', 'bg-paper'],
  ['mist', 'bg-mist'],
  ['line', 'bg-line'],
] as const;

const TYPE_SCALE = [
  ['caption', 'text-caption'],
  ['small', 'text-small'],
  ['body', 'text-body'],
  ['read', 'text-read'],
  ['title-s', 'text-title-s'],
  ['title', 'text-title'],
  ['title-l', 'text-title-l'],
] as const;

export function Component() {
  const t = useT();
  const theme = useUiStore((state) => state.theme);
  const size = useUiStore((state) => state.size);
  const calm = useUiStore((state) => state.calm);
  const update = useUiStore((state) => state.update);
  const level = useShellStore((state) => state.level);
  const setShell = useShellStore((state) => state.setShell);

  const [name, setName] = useState('Kamran');
  const [plan, setPlan] = useState('daily');
  const [selected, setSelected] = useState(true);
  const [flags, setFlags] = useState({ one: true, two: false });
  const [tab, setTab] = useState('words');
  const [accent, setAccent] = useState('us');
  const [dialog, setDialog] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [confirmTyped, setConfirmTyped] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [loading, setLoading] = useState(false);
  const [city, setCity] = useState('baku');

  const mixed = flags.one && flags.two ? true : flags.one || flags.two ? 'indeterminate' : false;

  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-6 outline-none md:px-8"
    >
      <PageHeader
        title="UI gallery"
        description="Every primitive and composite in every state. Dev only."
        actions={<NarMark size={40} />}
      />

      <Section id="g-controls" title="Preview controls">
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(24rem,100%),1fr))]">
          <Row label="Theme">
            <SegmentedControl
              aria-label="Theme"
              value={theme}
              onValueChange={(value) => {
                update({ theme: value as ThemePref });
              }}
              options={[
                { value: 'system', label: t('theme.system') },
                { value: 'light', label: t('theme.light') },
                { value: 'dark', label: t('theme.dark') },
              ]}
            />
          </Row>
          <Row label="Text size">
            <SegmentedControl
              aria-label="Text size"
              value={size}
              onValueChange={(value) => {
                update({ size: value as TextSize });
              }}
              options={[
                { value: 's', label: 'S' },
                { value: 'm', label: 'M' },
                { value: 'l', label: 'L' },
                { value: 'xl', label: 'XL' },
              ]}
            />
          </Row>
          <Row label="Interface level">
            <SegmentedControl
              aria-label="Interface level"
              value={level}
              onValueChange={(value) => {
                setShell({ level: value as Level });
              }}
              options={LEVELS.map((value) => ({ value, label: value }))}
            />
          </Row>
          <SwitchField
            label={t('calm.title')}
            hint={t('calm.description')}
            checked={calm}
            onCheckedChange={(value) => {
              update({ calm: value });
            }}
          />
        </div>
      </Section>

      <Section id="g-tokens" title="Colour and type tokens">
        <ul className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(7rem,100%),1fr))]">
          {SWATCHES.map(([label, className]) => (
            <li key={label} className="flex flex-col gap-1.5">
              <span className={`h-12 rounded-xs border border-line ${className}`} />
              <span className="text-caption text-ink-2">{label}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-1">
          {TYPE_SCALE.map(([label, className]) => (
            <p key={label} className={`${className} text-ink`}>
              {label}: Salam, dünya. The quick brown fox.
            </p>
          ))}
          <p className="text-prompt font-semibold text-ink">prompt: door</p>
          <p className="font-display text-display font-semibold text-ink">A1 260</p>
        </div>
      </Section>

      <Section id="g-buttons" title="Buttons">
        <Row label="Variants">
          <Button>{t('action.continue')}</Button>
          <Button variant="secondary">{t('action.skip')}</Button>
          <Button variant="tertiary">{t('action.hint')}</Button>
          <Button variant="danger" icon={<Trash2 size={18} aria-hidden="true" />}>
            {t('action.cancel')}
          </Button>
        </Row>
        <Row label="Sizes">
          <Button size="sm">{t('action.check')}</Button>
          <Button size="md">{t('action.check')}</Button>
          <Button size="lg">{t('action.check')}</Button>
        </Row>
        <Row label="Disabled">
          <Button disabled>{t('action.continue')}</Button>
          <Button variant="secondary" disabled>
            {t('action.skip')}
          </Button>
          <Button variant="tertiary" disabled>
            {t('action.hint')}
          </Button>
          <Button variant="danger" disabled>
            {t('action.cancel')}
          </Button>
        </Row>
        <Row label="Loading keeps full strength">
          <Button
            loading={loading}
            onClick={() => {
              setLoading(true);
              window.setTimeout(() => {
                setLoading(false);
              }, 1500);
            }}
          >
            {t('action.save')}
          </Button>
          <Button variant="secondary" loading>
            {t('state.loading')}
          </Button>
        </Row>
        <Row label="Full width">
          <Button fullWidth>{t('action.start')}</Button>
        </Row>
        <Row label="Icon buttons">
          <IconButton label={t('shell.search')} icon={Search} />
          <IconButton label={t('nav.settings')} icon={Settings} variant="secondary" />
          <IconButton label={t('action.addToCards')} icon={Plus} variant="primary" />
          <IconButton label={t('action.addToCards')} icon={Bookmark} pressed />
          <IconButton label={t('action.close')} icon={Trash2} disabled />
          <IconButton label={t('shell.search')} icon={Search} size="sm" />
          <IconButton label={t('shell.search')} icon={Search} size="lg" />
        </Row>
      </Section>

      <Section id="g-forms" title="Form controls">
        <div className="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(18rem,100%),1fr))]">
          <Field label="Name" hint="As it appears on your passport.">
            {(control) => (
              <Input
                {...control}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                }}
              />
            )}
          </Field>
          <Field
            label="Email"
            error="Email is missing the @ sign. Check it and try again."
            required
          >
            {(control) => <Input {...control} type="email" defaultValue="kamran.example.com" />}
          </Field>
          <Field label="Disabled">
            {(control) => <Input {...control} disabled defaultValue="Locked" />}
          </Field>
          <Field label="Note">
            {(control) => <Textarea {...control} placeholder="Write one sentence." />}
          </Field>
          <Field label="City">
            {(control) => (
              <Select
                {...control}
                value={city}
                onValueChange={setCity}
                options={[
                  { value: 'baku', label: 'Bakı' },
                  { value: 'london', label: 'London' },
                  { value: 'newyork', label: 'Nyu-York' },
                  { value: 'sf', label: 'San-Fransisko', disabled: true },
                ]}
              />
            )}
          </Field>
          <Field label="Empty select">
            {(control) => (
              <Select
                {...control}
                placeholder="Choose a city"
                options={[{ value: 'a', label: 'Bakı' }]}
              />
            )}
          </Field>
        </div>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(18rem,100%),1fr))]">
          <div className="flex flex-col">
            <CheckboxField
              label="Unchecked"
              checked={selected}
              onCheckedChange={(value) => {
                setSelected(value === true);
              }}
            />
            <CheckboxField
              label="Parent (mixed)"
              hint="Reflects the two below."
              checked={mixed}
              onCheckedChange={(value) => {
                setFlags({ one: value === true, two: value === true });
              }}
            />
            <div className="ml-9 flex flex-col">
              <CheckboxField
                label="Child one"
                checked={flags.one}
                onCheckedChange={(value) => {
                  setFlags((current) => ({ ...current, one: value === true }));
                }}
              />
              <CheckboxField
                label="Child two"
                checked={flags.two}
                onCheckedChange={(value) => {
                  setFlags((current) => ({ ...current, two: value === true }));
                }}
              />
            </div>
            <div className="flex items-center gap-3 py-2">
              <Checkbox disabled aria-label="Disabled unchecked" />
              <Checkbox disabled checked aria-label="Disabled checked" />
            </div>
          </div>
          <div className="flex flex-col">
            <SwitchField label={t('calm.title')} hint={t('calm.description')} defaultChecked />
            <SwitchField label="Off by default" />
            <SwitchField label="Disabled" disabled />
          </div>
        </div>
        <RadioCards
          aria-label="Daily plan"
          value={plan}
          onValueChange={setPlan}
          options={[
            { value: 'light', label: '20 min', description: 'A few cards and one lesson.' },
            { value: 'daily', label: '60 min', description: 'The full mission every day.' },
            {
              value: 'weekend',
              label: 'Weekends only',
              description: 'Two longer sessions.',
              disabled: true,
            },
          ]}
        />
        <Row label="Chips">
          <Chip
            selected={accent === 'us'}
            onClick={() => {
              setAccent('us');
            }}
          >
            US
          </Chip>
          <Chip
            selected={accent === 'uk'}
            onClick={() => {
              setAccent('uk');
            }}
          >
            UK
          </Chip>
          <Chip disabled>Disabled</Chip>
        </Row>
        <Row label="Badges">
          <Badge>neutral</Badge>
          <Badge tone="indigo">A1</Badge>
          <Badge tone="leaf">known</Badge>
          <Badge tone="brick">not yet</Badge>
          <Badge tone="nar">new</Badge>
          <Badge tone="saffron">+14 XP</Badge>
          <Badge tone="solid">62</Badge>
        </Row>
      </Section>

      <Section id="g-feedback" title="Feedback">
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(20rem,100%),1fr))]">
          <StatusBanner tone="correct">
            <p lang="en">I have a cat.</p>
          </StatusBanner>
          <StatusBanner tone="notYet">
            <p>
              <span className="font-medium">{t('status.correctAnswer')}: </span>
              <span lang="en">She has a cat.</span>
            </p>
            <p className="text-ink-2">Üçüncü şəxsdə feil -s qəbul edir.</p>
          </StatusBanner>
          <StatusBanner tone="almost">
            <p>Bir hərf səhv yazdın: cat, kat yox.</p>
          </StatusBanner>
          <StatusBanner tone="info">
            <p>Bu söz A2 səviyyəsindən sonra açılır.</p>
          </StatusBanner>
        </div>
        <Row label="Toasts">
          <Button
            variant="secondary"
            onClick={() => {
              showToast({ message: t('toast.saved'), tone: 'success' });
            }}
          >
            Success
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              showToast({
                message: t('toast.undone'),
                action: { label: t('action.undo'), onClick: () => undefined },
              });
            }}
          >
            With undo
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              showToast({ title: t('error.title'), message: t('error.body'), tone: 'warning' });
            }}
          >
            Warning
          </Button>
        </Row>
        <div className="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(18rem,100%),1fr))]">
          <div className="flex flex-col gap-4">
            <ProgressBar value={42} label="Words known" />
            <ProgressBar value={80} label="Unit progress" tone="leaf" />
            <SegmentedProgress
              label="Lesson steps"
              segments={[
                'done',
                'done',
                'wrong',
                'done',
                'current',
                'todo',
                'todo',
                'todo',
                'todo',
                'todo',
                'todo',
                'todo',
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <ProgressRing value={35} label="Mission" size={72}>
              35%
            </ProgressRing>
            <ProgressRing value={100} label="Complete" size={72} tone="leaf">
              100%
            </ProgressRing>
            <Spinner size={28} />
          </div>
        </div>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(18rem,100%),1fr))]">
          <Panel>
            <Skeleton className="mb-3 h-6 w-1/2" />
            <SkeletonText lines={4} />
          </Panel>
          <Panel variant="muted" padding="none">
            <EmptyState
              icon={Search}
              title="Hələ sözün yoxdur"
              description="İlk dərsə başla, ilk 10 sözün burada görünəcək."
              action={<Button>{t('action.start')}</Button>}
            />
          </Panel>
        </div>
      </Section>

      <Section id="g-surfaces" title="Panels">
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(14rem,100%),1fr))]">
          <Panel>
            <p className="text-body font-medium text-ink">plain</p>
            <p className="text-small text-ink-2">Border only.</p>
          </Panel>
          <Panel variant="muted">
            <p className="text-body font-medium text-ink">muted</p>
            <p className="text-small text-ink-2">Tonal surface.</p>
          </Panel>
          <Panel variant="framed">
            <p className="text-body font-medium text-ink">framed</p>
            <p className="text-small text-ink-2">One task, bordered like a carpet field.</p>
          </Panel>
          <Panel variant="stage">
            <p className="text-body font-medium text-ink">stage</p>
            <p className="text-small text-ink-2">Lesson stage with the lift shadow.</p>
          </Panel>
        </div>
      </Section>

      <Section id="g-overlays" title="Overlays and navigation">
        <Row label="Overlays">
          <Button
            variant="secondary"
            onClick={() => {
              setDialog(true);
            }}
          >
            Dialog
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setConfirm(true);
            }}
          >
            Confirm
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setConfirmTyped(true);
            }}
          >
            Type to confirm
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setSheet(true);
            }}
          >
            Sheet
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary">Popover</Button>
            </PopoverTrigger>
            <PopoverContent showClose>
              <p className="pr-8 text-body text-ink">
                A popover holds learning content. Esc closes it.
              </p>
            </PopoverContent>
          </Popover>
          <Tooltip content="Tooltips name icon buttons only">
            <Button variant="tertiary">Tooltip</Button>
          </Tooltip>
        </Row>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList aria-label="Word tabs">
            <TabsTrigger value="words">Words</TabsTrigger>
            <TabsTrigger value="grammar">Grammar</TabsTrigger>
            <TabsTrigger value="media">Media</TabsTrigger>
            <TabsTrigger value="locked" disabled>
              Locked
            </TabsTrigger>
          </TabsList>
          <TabsContent value="words">
            <p className="text-body text-ink-2">Words for this unit.</p>
          </TabsContent>
          <TabsContent value="grammar">
            <p className="text-body text-ink-2">Grammar for this unit.</p>
          </TabsContent>
          <TabsContent value="media">
            <p className="text-body text-ink-2">Media for this unit.</p>
          </TabsContent>
        </Tabs>
      </Section>

      <Section id="g-learning" title="Learning composites">
        <Row label="Audio controls">
          <AudioControls text="door" />
        </Row>
        <Row label="IPA and respelling">
          <span lang="en" className="text-title font-semibold text-ink">
            think
          </span>
          <IpaText value="/θɪŋk/" />
          <RespellText value="θiŋk" />
          <RespellText value="kımˈpyuutır" />
          <RespellText value="ˈwelkım" />
        </Row>
        <Row label="Word popover">
          <p lang="en" className="text-read text-ink">
            Open the{' '}
            <WordPopover word="door" meaning="qapı" ipa="/dɔːr/" respell="door">
              door
            </WordPopover>
            , please.
          </p>
        </Row>
        <Row label="Shortcut hints">
          <KeyHint combo="mod+k" />
          <KeyHint combo="g t" />
          <KeyHint combo="shift+enter" />
          <Kbd>Esc</Kbd>
        </Row>
        <div className="flex flex-wrap items-end gap-8">
          <StampSvg city="Bakı" level="A0" date="2026-11-30" size={128} />
          <StampSvg city="London" level="A1" date="2027-02-14" size={128} />
          <PomegranateMeter count={260} goal={500} label="Words known" />
          <PomegranateMeter count={0} goal={500} label="Words known" size={72} />
          <PomegranateMeter count={500} goal={500} label="Words known" size={72} />
        </div>
      </Section>

      <Dialog
        open={dialog}
        onOpenChange={setDialog}
        title="Save your progress"
        description="Your lessons stay on this device. Download a backup now and then."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setDialog(false);
              }}
            >
              {t('action.cancel')}
            </Button>
            <Button
              onClick={() => {
                setDialog(false);
              }}
            >
              {t('action.exportBackup')}
            </Button>
          </>
        }
      />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Leave this lesson?"
        description="Your answers so far are saved. You can continue later."
        confirmLabel="Leave lesson"
        cancelLabel="Stay"
        onConfirm={() => {
          setConfirm(false);
        }}
      />
      <ConfirmDialog
        open={confirmTyped}
        onOpenChange={setConfirmTyped}
        title="Delete all progress?"
        description="This removes every card, streak and setting from this device. It cannot be undone."
        confirmLabel="Delete all progress"
        cancelLabel="Keep my progress"
        tone="danger"
        typeToConfirm="SIL"
        typeToConfirmLabel="Type SIL to confirm"
        onConfirm={() => {
          setConfirmTyped(false);
        }}
      />
      <Sheet
        open={sheet}
        onOpenChange={setSheet}
        title="Add to a list"
        description="Pick where this word goes."
        footer={
          <Button
            onClick={() => {
              setSheet(false);
            }}
          >
            {t('action.save')}
          </Button>
        }
      >
        <RadioCards
          aria-label="List"
          value="travel"
          options={[
            { value: 'travel', label: 'Travel' },
            { value: 'work', label: 'Work' },
          ]}
        />
      </Sheet>
    </main>
  );
}
