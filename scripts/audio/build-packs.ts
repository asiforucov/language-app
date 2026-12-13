import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { emptyManifest, mergePack, parseManifest, type PackManifest } from '@/audio/manifest';
import { collectPlans, PLACEMENT_UNIT } from './collect';
import {
  normalizeLoudness,
  packClips,
  SAMPLE_RATE,
  samplesToMs,
  toInt16,
  trimSilence,
} from './pcm';
import type { PackPlan } from './plan';

const ROOT = process.cwd();
const OUT = join(ROOT, 'public', 'audio');
const CACHE = join(ROOT, 'data-raw', 'audio-cache');
const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const MODEL_LABEL = 'Kokoro-82M-v1.0 q8';
const PROCESS_VERSION = 1;

interface Options {
  levels: string[];
  units: string[];
  placement: boolean;
  toolkits: boolean;
  lexicon: boolean;
  all: boolean;
  dry: boolean;
  force: boolean;
}

function parseArgs(argv: readonly string[]): Options {
  const options: Options = {
    levels: [],
    units: [],
    placement: false,
    toolkits: false,
    lexicon: false,
    all: false,
    dry: false,
    force: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const value = argv[index + 1] ?? '';
    if (flag === '--level') {
      options.levels = value.split(',').map((level) => level.toUpperCase());
      index += 1;
    } else if (flag === '--units') {
      options.units = value.split(',');
      index += 1;
    } else if (flag === '--placement') options.placement = true;
    else if (flag === '--toolkits') options.toolkits = true;
    else if (flag === '--lexicon') options.lexicon = true;
    else if (flag === '--all') options.all = true;
    else if (flag === '--dry') options.dry = true;
    else if (flag === '--force') options.force = true;
  }
  return options;
}

function cachePath(voice: string, text: string): string {
  const hash = createHash('sha1')
    .update(`${PROCESS_VERSION}|${MODEL_LABEL}|${voice}|${text}`)
    .digest('hex')
    .slice(0, 24);
  return join(CACHE, `${hash}.pcm`);
}

function readCached(path: string): Int16Array | null {
  if (!existsSync(path)) return null;
  const bytes = readFileSync(path);
  return new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}

function writePcm(path: string, pcm: Int16Array): void {
  writeFileSync(path, new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength));
}

function encodeMp3(pcm: Int16Array, target: string): void {
  const result = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      's16le',
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      '1',
      '-i',
      'pipe:0',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '48k',
      '-ac',
      '1',
      target,
    ],
    { input: new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength), maxBuffer: 1 << 28 },
  );
  if (result.status !== 0) {
    throw new Error(`ffmpeg failed: ${result.stderr.toString() || String(result.error)}`);
  }
}

type Generator = (voice: string, text: string) => Promise<Int16Array>;

async function createGenerator(): Promise<Generator> {
  const { KokoroTTS } = await import('kokoro-js');
  const tts = await KokoroTTS.from_pretrained(MODEL, { dtype: 'q8', device: 'cpu' });
  const known = new Set(Object.keys(tts.voices));
  return async (voice, text) => {
    const found = Object.keys(tts.voices).find((candidate) => candidate === voice);
    if (!found || !known.has(voice)) throw new Error(`Unknown Kokoro voice ${voice}`);
    const audio = await tts.generate(text, { voice: found as never, speed: 1 });
    if (audio.sampling_rate !== SAMPLE_RATE) {
      throw new Error(`Unexpected sampling rate ${audio.sampling_rate}`);
    }
    return toInt16(normalizeLoudness(trimSilence(audio.audio)));
  };
}

function loadManifest(): PackManifest {
  const path = join(OUT, 'manifest.json');
  if (!existsSync(path)) return emptyManifest(MODEL_LABEL);
  return parseManifest(JSON.parse(readFileSync(path, 'utf8'))) ?? emptyManifest(MODEL_LABEL);
}

function saveManifest(manifest: PackManifest): void {
  writeFileSync(join(OUT, 'manifest.json'), `${JSON.stringify(manifest)}\n`);
}

function describe(plans: readonly PackPlan[]): void {
  let clips = 0;
  let chars = 0;
  for (const plan of plans) {
    const planChars = plan.clips.reduce((sum, clip) => sum + clip.text.length, 0);
    clips += plan.clips.length;
    chars += planChars;
    console.log(
      `${plan.id.padEnd(16)} ${String(plan.clips.length).padStart(5)} clips ${String(planChars).padStart(7)} chars`,
    );
  }
  const minutes = Math.round(chars / 15 / 2.3 / 60);
  console.log(`total ${clips} clips, ${chars} chars, about ${minutes} minutes of generation`);
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const { units, toolkits, lexicon, plans } = collectPlans(join(ROOT, 'content'));

  const wanted = new Set<string>();
  for (const unit of units) {
    if (options.all || options.units.includes(unit.id) || options.levels.includes(unit.level)) {
      wanted.add(unit.id);
    }
  }
  if (options.all || options.placement) wanted.add(PLACEMENT_UNIT);
  if (options.all || options.toolkits) for (const id of toolkits) wanted.add(id);
  if (options.all || options.lexicon) for (const id of lexicon) wanted.add(id);
  const selected = plans.filter((plan) => wanted.has(plan.unit) && plan.clips.length > 0);
  if (selected.length === 0) {
    console.log(
      'Nothing selected. Use --level A1, --units u-a1-01,u-a1-02, --placement, --toolkits, --lexicon or --all.',
    );
    return;
  }
  describe(selected);
  if (options.dry) return;

  mkdirSync(OUT, { recursive: true });
  mkdirSync(CACHE, { recursive: true });
  let generate: Generator | null = null;
  let manifest = loadManifest();
  const started = Date.now();
  let made = 0;

  for (const plan of selected) {
    const parts: { key: string; pcm: Int16Array }[] = [];
    for (const clip of plan.clips) {
      const path = cachePath(clip.voice, clip.text);
      let pcm = options.force ? null : readCached(path);
      if (!pcm) {
        generate ??= await createGenerator();
        pcm = await generate(clip.voice, clip.text);
        writePcm(path, pcm);
        made += 1;
        if (made % 25 === 0) {
          console.log(
            `  generated ${made} new clips, ${Math.round((Date.now() - started) / 1000)} s`,
          );
        }
      }
      parts.push({ key: clip.key, pcm });
    }
    const { pcm, index } = packClips(parts);
    const hash = createHash('sha1')
      .update(new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength))
      .digest('hex')
      .slice(0, 8);
    const file = `${plan.id}.${hash}.mp3`;
    for (const old of readdirSync(OUT)) {
      if (old.startsWith(`${plan.id}.`) && old.endsWith('.mp3') && old !== file)
        rmSync(join(OUT, old));
    }
    encodeMp3(pcm, join(OUT, file));
    manifest = mergePack(
      { ...manifest, model: MODEL_LABEL },
      { id: plan.id, unit: plan.unit, accent: plan.accent, file, ms: samplesToMs(pcm.length) },
      index,
    );
    saveManifest(manifest);
    console.log(
      `${plan.id}: ${plan.clips.length} clips, ${Math.round(samplesToMs(pcm.length) / 1000)} s -> ${file}`,
    );
  }
  console.log(`done in ${Math.round((Date.now() - started) / 1000)} s, ${made} new clips`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
