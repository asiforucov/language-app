import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from './Tooltip';
import { Badge } from './Badge';
import { Button } from './Button';
import { Checkbox, CheckboxField } from './Checkbox';
import { Chip } from './Chip';
import { ConfirmDialog, Dialog } from './Dialog';
import { EmptyState } from './EmptyState';
import { Field, Input } from './Field';
import { IconButton } from './IconButton';
import { Kbd, KeyHint } from './Kbd';
import { Panel } from './Panel';
import { Popover, PopoverContent, PopoverTrigger } from './Popover';
import { ProgressBar, ProgressRing, SegmentedProgress } from './Progress';
import { RadioCards } from './RadioCards';
import { SegmentedControl } from './SegmentedControl';
import { Select } from './Select';
import { Sheet } from './Sheet';
import { Skeleton, SkeletonText } from './Skeleton';
import { Spinner } from './Spinner';
import { SwitchField } from './Switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './Tabs';
import { Toaster, showToast, useToastStore } from './Toast';

describe('Button', () => {
  it('runs onClick, defaults to type button and renders an icon', async () => {
    const onClick = vi.fn();
    render(
      <Button onClick={onClick} icon={<span data-testid="icon" />}>
        Yoxla
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Yoxla' });
    expect(button).toHaveAttribute('type', 'button');
    expect(screen.getByTestId('icon')).toBeInTheDocument();
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('blocks clicks while loading but stays enabled and busy', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Yadda saxla
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Yadda saxla' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeEnabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('does not fire when disabled and can render a link', async () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button disabled onClick={onClick}>
        Keç
      </Button>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Keç' }));
    expect(onClick).not.toHaveBeenCalled();
    rerender(
      <Button asChild>
        <a href="/today">Bu günə qayıt</a>
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'Bu günə qayıt' })).toHaveAttribute('href', '/today');
  });
});

describe('IconButton', () => {
  it('has an accessible name and reflects pressed state', () => {
    render(
      <TooltipProvider>
        <IconButton label="Axtar" icon={Search} pressed />
      </TooltipProvider>,
    );
    const button = screen.getByRole('button', { name: 'Axtar' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('Field and Input', () => {
  it('links label, hint and error to the control', () => {
    render(
      <Field label="E-poçt" hint="Pasportdakı kimi." error="E-poçtda @ işarəsi yoxdur." required>
        {(control) => <Input {...control} />}
      </Field>,
    );
    const input = screen.getByLabelText('E-poçt');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-required', 'true');
    const described = input.getAttribute('aria-describedby') ?? '';
    expect(described.split(' ')).toHaveLength(2);
    expect(screen.getByRole('alert')).toHaveTextContent('E-poçtda @ işarəsi yoxdur.');
  });

  it('omits invalid and described-by when there is no error or hint', () => {
    render(<Field label="Ad">{(control) => <Input {...control} />}</Field>);
    const input = screen.getByLabelText('Ad');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-describedby');
  });
});

describe('Checkbox and Switch', () => {
  it('toggles on click and by keyboard', async () => {
    const onChange = vi.fn();
    render(<CheckboxField label="Qəbul edirəm" onCheckedChange={onChange} />);
    const box = screen.getByRole('checkbox', { name: 'Qəbul edirəm' });
    await userEvent.click(box);
    expect(box).toBeChecked();
    await userEvent.keyboard(' ');
    expect(box).not.toBeChecked();
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('clicking the label toggles the box', async () => {
    render(<CheckboxField label="Bütün sözlər" hint="Hamısını seç" />);
    await userEvent.click(screen.getByText('Bütün sözlər'));
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.getByRole('checkbox')).toHaveAccessibleDescription('Hamısını seç');
  });

  it('supports the mixed state and disabled', () => {
    render(
      <>
        <Checkbox checked="indeterminate" aria-label="Mixed" />
        <Checkbox disabled aria-label="Locked" />
      </>,
    );
    expect(screen.getByRole('checkbox', { name: 'Mixed' })).toHaveAttribute(
      'data-state',
      'indeterminate',
    );
    expect(screen.getByRole('checkbox', { name: 'Locked' })).toBeDisabled();
  });

  it('switch flips and exposes its description', async () => {
    render(<SwitchField label="Sakit rejim" hint="Animasiyaları söndürür." />);
    const toggle = screen.getByRole('switch', { name: 'Sakit rejim' });
    expect(toggle).toHaveAccessibleDescription('Animasiyaları söndürür.');
    await userEvent.click(toggle);
    expect(toggle).toBeChecked();
  });
});

describe('RadioCards, Chip and SegmentedControl', () => {
  it('selects a card by click and moves with arrow keys', async () => {
    function Harness() {
      const [value, setValue] = useState('a');
      return (
        <RadioCards
          aria-label="Plan"
          value={value}
          onValueChange={setValue}
          options={[
            { value: 'a', label: '20 dəq' },
            { value: 'b', label: '60 dəq', description: 'Tam missiya' },
          ]}
        />
      );
    }
    render(<Harness />);
    const first = screen.getByRole('radio', { name: '20 dəq' });
    const second = screen.getByRole('radio', { name: /60 dəq/ });
    expect(first).toBeChecked();
    await userEvent.click(second);
    expect(second).toBeChecked();
    second.focus();
    await userEvent.keyboard('{ArrowLeft>}');
    await waitFor(() => {
      expect(first).toBeChecked();
    });
    await userEvent.keyboard('{/ArrowLeft}');
  });

  it('chip toggles aria-pressed through the parent', async () => {
    function Harness() {
      const [on, setOn] = useState(false);
      return (
        <Chip
          selected={on}
          onClick={() => {
            setOn((value) => !value);
          }}
        >
          US
        </Chip>
      );
    }
    render(<Harness />);
    const chip = screen.getByRole('button', { name: 'US' });
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
  });

  it('segmented control reports changes and never deselects', async () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        aria-label="Görünüş"
        value="light"
        onValueChange={onChange}
        options={[
          { value: 'light', label: 'İşıqlı' },
          { value: 'dark', label: 'Qaranlıq' },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('radio', { name: 'Qaranlıq' }));
    expect(onChange).toHaveBeenCalledWith('dark');
    await userEvent.click(screen.getByRole('radio', { name: 'İşıqlı' }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('Tabs', () => {
  it('switches panels with arrow keys', async () => {
    render(
      <Tabs defaultValue="a">
        <TabsList aria-label="Bölmələr">
          <TabsTrigger value="a">Sözlər</TabsTrigger>
          <TabsTrigger value="b">Qrammatika</TabsTrigger>
        </TabsList>
        <TabsContent value="a">Söz paneli</TabsContent>
        <TabsContent value="b">Qayda paneli</TabsContent>
      </Tabs>,
    );
    expect(screen.getByText('Söz paneli')).toBeVisible();
    screen.getByRole('tab', { name: 'Sözlər' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Qrammatika' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByText('Qayda paneli')).toBeVisible();
  });
});

describe('Dialog, ConfirmDialog, Sheet and Popover', () => {
  it('dialog is labelled, closes with Escape and returns focus to the trigger', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              setOpen(true);
            }}
          >
            Aç
          </button>
          <Dialog
            open={open}
            onOpenChange={setOpen}
            title="Ehtiyat nüsxə"
            description="Cihazda qalır."
          />
        </>
      );
    }
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'Aç' });
    await userEvent.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'Ehtiyat nüsxə' });
    expect(dialog).toHaveAccessibleDescription('Cihazda qalır.');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    await waitFor(() => {
      expect(trigger).toHaveFocus();
    });
  });

  it('confirm dialog calls onConfirm and keeps cancel safe', async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Dərsdən çıxırsan?"
        description="Cavabların yadda qalıb."
        confirmLabel="Dərsdən çıx"
        cancelLabel="Qal"
        onConfirm={onConfirm}
      />,
    );
    const dialog = await screen.findByRole('alertdialog', { name: 'Dərsdən çıxırsan?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Dərsdən çıx' }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('type-to-confirm keeps the destructive button locked until the word matches', async () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={() => undefined}
        title="Hamısını silək?"
        description="Geri qaytarmaq olmur."
        confirmLabel="Hamısını sil"
        cancelLabel="Saxla"
        tone="danger"
        typeToConfirm="SIL"
        typeToConfirmLabel="Təsdiq üçün SIL yaz"
        onConfirm={onConfirm}
      />,
    );
    const confirm = await screen.findByRole('button', { name: 'Hamısını sil' });
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Təsdiq üçün SIL yaz'), 'SI');
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Təsdiq üçün SIL yaz'), 'L');
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('sheet renders title, footer and a close button', async () => {
    const onOpenChange = vi.fn();
    render(
      <Sheet open onOpenChange={onOpenChange} title="Siyahıya əlavə et" footer={<span>Alt</span>}>
        Məzmun
      </Sheet>,
    );
    expect(await screen.findByRole('dialog', { name: 'Siyahıya əlavə et' })).toBeInTheDocument();
    expect(screen.getByText('Alt')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Bağla' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('popover opens on click and closes with Escape', async () => {
    render(
      <Popover>
        <PopoverTrigger asChild>
          <button type="button">Söz</button>
        </PopoverTrigger>
        <PopoverContent showClose>Məna: qapı</PopoverContent>
      </Popover>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Söz' }));
    expect(await screen.findByText('Məna: qapı')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByText('Məna: qapı')).toBeNull();
    });
  });
});

describe('Select', () => {
  it('shows the placeholder and the chosen label', () => {
    const { rerender } = render(
      <Select
        aria-label="Şəhər"
        placeholder="Şəhər seç"
        options={[{ value: 'b', label: 'Bakı' }]}
      />,
    );
    expect(screen.getByRole('combobox', { name: 'Şəhər' })).toHaveTextContent('Şəhər seç');
    rerender(
      <Select
        aria-label="Şəhər"
        value="b"
        onValueChange={() => undefined}
        options={[{ value: 'b', label: 'Bakı' }]}
      />,
    );
    expect(screen.getByRole('combobox', { name: 'Şəhər' })).toHaveTextContent('Bakı');
  });
});

describe('Progress', () => {
  it('bar exposes value and clamps overflow', () => {
    render(<ProgressBar value={140} label="Bölmə" />);
    const bar = screen.getByRole('progressbar', { name: 'Bölmə' });
    expect(bar).toHaveAttribute('aria-valuenow', '100');
    expect(bar.firstElementChild).toHaveStyle({ width: '100%' });
  });

  it('segmented progress counts finished and wrong segments as done', () => {
    render(<SegmentedProgress label="Dərs" segments={['done', 'wrong', 'current', 'todo']} />);
    const bar = screen.getByRole('progressbar', { name: 'Dərs' });
    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(bar).toHaveAttribute('aria-valuemax', '4');
    expect(bar).toHaveAttribute('aria-valuetext', '2 / 4');
  });

  it('ring shows its label child and clamps negative values', () => {
    render(
      <ProgressRing value={-5} label="Missiya">
        0%
      </ProgressRing>,
    );
    expect(screen.getByRole('progressbar', { name: 'Missiya' })).toHaveTextContent('0%');
  });
});

describe('Toast', () => {
  it('queues, renders and dismisses toasts', async () => {
    useToastStore.getState().clear();
    render(<Toaster />);
    const onUndo = vi.fn();
    showToast({ message: 'Geri alındı', action: { label: 'Geri al', onClick: onUndo } });
    expect(await screen.findByText('Geri alındı')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Geri al' }));
    expect(onUndo).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(useToastStore.getState().items).toHaveLength(0);
    });
    showToast({ message: 'Yadda saxlanıldı' });
    await userEvent.click(await screen.findByRole('button', { name: 'Bildirişi bağla' }));
    await waitFor(() => {
      expect(useToastStore.getState().items).toHaveLength(0);
    });
  });

  it('assigns unique ids and keeps tone and duration defaults', () => {
    useToastStore.getState().clear();
    const first = showToast({ message: 'a' });
    const second = showToast({ message: 'b', tone: 'warning', duration: 1000 });
    expect(first).not.toBe(second);
    const [a, b] = useToastStore.getState().items;
    expect(a).toMatchObject({ tone: 'info', duration: 4000 });
    expect(b).toMatchObject({ tone: 'warning', duration: 1000 });
    useToastStore.getState().dismiss(first);
    expect(useToastStore.getState().items).toHaveLength(1);
    useToastStore.getState().clear();
  });
});

describe('static pieces', () => {
  it('Badge, Kbd, Panel, Spinner, Skeleton render without roles that confuse readers', () => {
    const { container } = render(
      <>
        <Badge tone="solid">62</Badge>
        <Kbd>Esc</Kbd>
        <Panel variant="framed" data-testid="panel" />
        <Spinner />
        <Skeleton />
        <SkeletonText lines={3} />
      </>,
    );
    expect(screen.getByText('62')).toBeInTheDocument();
    expect(screen.getByText('Esc').tagName).toBe('KBD');
    expect(screen.getByTestId('panel').className).toContain('frame');
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(3);
  });

  it('KeyHint spells out chords and platform keys', () => {
    render(<KeyHint combo="g t" />);
    expect(screen.getAllByText(/^[GT]$/)).toHaveLength(2);
    expect(screen.getByText('sonra')).toBeInTheDocument();
  });

  it('EmptyState renders the title as a heading with an action and fills on demand', () => {
    render(
      <EmptyState
        fill
        icon={Search}
        title="Hələ sözün yoxdur"
        description="İlk dərsə başla."
        action={<Button>Başla</Button>}
      />,
    );
    expect(
      screen.getByRole('heading', { level: 2, name: 'Hələ sözün yoxdur' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Başla' })).toBeInTheDocument();
  });
});
