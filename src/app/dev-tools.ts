export async function loadDevTools(search: string): Promise<void> {
  if (import.meta.env.DEV || import.meta.env.VITE_DEV_TOOLS === '1') {
    const { getDatabase } = await import('@/data/db');
    const { applyFixtureFromUrl } = await import('@/dev/fixtures');
    await applyFixtureFromUrl(search, (await getDatabase()).db);
    const { installDevApi } = await import('@/dev/dev-api');
    await installDevApi();
  }
}

export const DEV_TOOLS = import.meta.env.DEV || import.meta.env.VITE_DEV_TOOLS === '1';
