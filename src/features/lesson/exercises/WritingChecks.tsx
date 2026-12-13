import '@/i18n/dict/lesson';
import { Check, X } from 'lucide-react';
import type { WritingCheckId, WritingReport } from '@/engine/error-patterns';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';

const CHECK_KEYS: Record<WritingCheckId, { pass: DictKey; fail: DictKey }> = {
  length: { pass: 'check.length', fail: 'check.length.fail' },
  chunks: { pass: 'check.chunks', fail: 'check.chunks.fail' },
  'capital-i': { pass: 'check.capitalI', fail: 'check.capitalI.fail' },
  'sentence-start': { pass: 'check.sentenceStart', fail: 'check.sentenceStart.fail' },
  'sentence-length': { pass: 'check.sentenceLength', fail: 'check.sentenceLength.fail' },
  repetition: { pass: 'check.repetition', fail: 'check.repetition.fail' },
  'spelling-consistency': { pass: 'check.spelling', fail: 'check.spelling.fail' },
  errors: { pass: 'check.errors', fail: 'check.errors.fail' },
};

interface WritingChecksProps {
  report: WritingReport;
  minWords: number;
  maxWords: number;
  written: boolean;
}

export function WritingChecks({ report, minWords, maxWords, written }: WritingChecksProps) {
  const t = useT();
  return (
    <>
      <p className="tabular text-small text-ink-2">
        {t('ex.wordCount', { count: report.words })} ·{' '}
        {t('ex.wordRange', { min: minWords, max: maxWords })}
      </p>
      {written ? (
        <ul className="flex flex-col gap-1" aria-label={t('ex.autoChecks')}>
          {report.checks.map((check) => (
            <li key={check.id} className="flex items-start gap-2 text-small text-ink">
              {check.ok ? (
                <Check
                  size={16}
                  strokeWidth={2.5}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-leaf"
                />
              ) : (
                <X
                  size={16}
                  strokeWidth={2.5}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-brick"
                />
              )}
              <span>
                {t(CHECK_KEYS[check.id][check.ok ? 'pass' : 'fail'])}
                {!check.ok && check.detail && check.id !== 'errors' ? `: ${check.detail}` : ''}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {report.findings.length > 0 ? (
        <ul className="flex flex-col gap-1 rounded-m bg-saffron-soft p-3">
          {report.findings.slice(0, 3).map((finding) => (
            <li key={`${finding.id}-${finding.start}`} className="text-small text-ink">
              <span lang="en" className="font-medium">
                {finding.match}
              </span>
              {': '}
              <span lang="az">{finding.messageAz}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
