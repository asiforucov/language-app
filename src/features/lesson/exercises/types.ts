import type { CheckResult, Response } from '@/engine/answer-check';

export interface ViewProps<E> {
  exercise: E;
  result: CheckResult | null;
  hintLevel: number;
  onResponse: (response: Response | null) => void;
  onSubmit: () => void;
}
