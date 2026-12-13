import { createContext, useContext, useEffect } from 'react';
import type { DictKey } from '@/i18n/dictionary';

export interface StepGate {
  label: DictKey;
  run: () => void;
}

interface GateApi {
  setGate: (gate: StepGate | null) => void;
}

export const StepGateContext = createContext<GateApi>({ setGate: () => undefined });

export function useStepGate(gate: StepGate | null): void {
  const { setGate } = useContext(StepGateContext);
  useEffect(() => {
    setGate(gate);
    return () => {
      setGate(null);
    };
  }, [gate, setGate]);
}
