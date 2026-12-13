export type Severity = 'error' | 'warning';

export interface Issue {
  severity: Severity;
  code: string;
  file: string;
  path?: string;
  message: string;
}

export function issue(
  severity: Severity,
  code: string,
  file: string,
  message: string,
  path?: string,
): Issue {
  return path === undefined ? { severity, code, file, message } : { severity, code, file, message, path };
}
