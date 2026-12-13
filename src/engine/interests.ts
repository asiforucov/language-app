const GOAL_THEMES: Readonly<Record<string, readonly string[]>> = {
  work: ['business', 'money'],
  travel: ['travel', 'food'],
  study: ['study'],
  fun: ['film', 'games', 'music'],
};

export const PREFERRED_MIN = 4;

export const NO_THEMES: ReadonlySet<string> = new Set();

export function preferredThemes(
  goals: readonly string[],
  interests: readonly string[],
): ReadonlySet<string> {
  return new Set([...interests, ...goals.flatMap((goal) => GOAL_THEMES[goal] ?? [])]);
}

export function themeFit(themes: readonly string[], preferred: ReadonlySet<string>): number {
  return themes.filter((theme) => preferred.has(theme)).length;
}

export function preferFitting<T>(
  items: readonly T[],
  themesOf: (item: T) => readonly string[],
  preferred: ReadonlySet<string>,
  min: number = PREFERRED_MIN,
): readonly T[] {
  const fitting = items.filter((item) => themeFit(themesOf(item), preferred) > 0);
  return fitting.length >= min ? fitting : items;
}
