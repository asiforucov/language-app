import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildContent, writeContent } from './build';

const dirs: string[] = [];

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), 'build-'));
  dirs.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

describe('content build', () => {
  const root = join(process.cwd(), 'tests', 'fixtures', 'golden-content');

  it('plans chunks per level and per unit with hashed file names', () => {
    const { manifest, files } = buildContent(root);
    expect(Object.keys(manifest.chunks)).toEqual(
      expect.arrayContaining(['core', 'unit.u-a1-01', 'words.a0', 'words.a1', 'chunks.a1', 'grammar.a1', 'stories.a1', 'dialogues.a1', 'minimal-pairs', 'resources']),
    );
    expect(Object.keys(manifest.chunks)).not.toContain('words.a2');
    for (const info of Object.values(manifest.chunks)) expect(info.file).toMatch(/^[a-z0-9.-]+\.[0-9a-f]{10}\.json$/);
    expect(files).toHaveLength(Object.keys(manifest.chunks).length);
  });

  it('is deterministic', () => {
    expect(buildContent(root).manifest).toEqual(buildContent(root).manifest);
  });

  it('writes chunk files and the manifest', () => {
    const out = temp();
    const built = buildContent(root);
    writeContent(built, out);
    expect(existsSync(join(out, 'manifest.json'))).toBe(true);
    const manifest = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8')) as { version: string };
    expect(manifest.version).toBe(built.manifest.version);
    for (const file of built.files) expect(existsSync(join(out, file.name))).toBe(true);
  });

  it('refuses to build content with errors', () => {
    const copy = temp();
    cpSync(root, copy, { recursive: true });
    writeFileSync(join(copy, 'words/a1/broken.json'), '{ nope');
    expect(() => buildContent(copy)).toThrow(/Content has 1 error/);
  });
});
