const PROGRESS_STORAGE_KEY = 'quietcinema.progress.v1';

export interface PlaybackProgressEntry {
  time: number;
  duration: number;
  updatedAt: number;
}

export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const;

export function clampSeekTime(targetSeconds: number, duration: number): number {
  if (!Number.isFinite(targetSeconds)) return 0;
  if (!Number.isFinite(duration) || duration <= 0) return Math.max(0, targetSeconds);
  return Math.min(Math.max(0, targetSeconds), duration);
}

export function computeBufferedFraction(
  ranges: { start: number; end: number }[],
  currentTime: number,
  duration: number
): number {
  if (!Number.isFinite(duration) || duration <= 0 || ranges.length === 0) return 0;
  let maxEnd = 0;
  for (const r of ranges) {
    if (r.start <= currentTime + 1 && r.end > maxEnd) {
      maxEnd = r.end;
    }
  }
  if (maxEnd === 0) {
    maxEnd = Math.max(...ranges.map((r) => r.end));
  }
  return Math.min(1, Math.max(0, maxEnd / duration));
}

export function selectArchiveMp4Candidates(
  identifier: string,
  files: { name?: string; size?: string | number }[],
  primaryUrl?: string
): string[] {
  const cleanId = encodeURIComponent(identifier);
  const candidates: string[] = [];
  const seen = new Set<string>();

  const pushUrl = (url?: string) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    candidates.push(url);
  };

  if (primaryUrl) {
    pushUrl(primaryUrl);
  }

  const mp4Files = files.filter(
    (f) =>
      typeof f.name === 'string' &&
      f.name.toLowerCase().endsWith('.mp4') &&
      !f.name.includes('__ia_thumb') &&
      !f.name.includes('.thumbs')
  );

  // Prefer higher-bitrate/full MP4 first, then fast 512kb fallback
  const hdOrMain = mp4Files.filter((f) => !f.name!.endsWith('_512kb.mp4'));
  const lowBitrate = mp4Files.filter((f) => f.name!.endsWith('_512kb.mp4'));

  for (const f of [...hdOrMain, ...lowBitrate]) {
    pushUrl(`https://archive.org/download/${cleanId}/${encodeURIComponent(f.name!)}`);
  }

  return candidates;
}

const archiveCandidatesCache = new Map<string, Promise<string[]>>();

export function prefetchArchiveCandidates(
  identifier: string,
  primaryUrl?: string
): Promise<string[]> {
  const key = `${identifier}::${primaryUrl ?? ''}`;
  const existing = archiveCandidatesCache.get(key);
  if (existing) return existing;

  const promise = fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}/files`)
    .then((res) => (res.ok ? res.json() : null))
    .then((json) => {
      const files = Array.isArray(json?.result)
        ? (json.result as { name?: string; size?: string | number }[])
        : [];
      return selectArchiveMp4Candidates(identifier, files, primaryUrl);
    })
    .catch(() => (primaryUrl ? [primaryUrl] : []));

  archiveCandidatesCache.set(key, promise);
  return promise;
}

export function loadAllPlaybackProgress(
  storage?: Pick<Storage, 'getItem'>
): Record<string, PlaybackProgressEntry> {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return {};
  try {
    const raw = target.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, PlaybackProgressEntry>) : {};
  } catch {
    return {};
  }
}

export function loadPlaybackProgress(
  id: string,
  storage?: Pick<Storage, 'getItem'>
): PlaybackProgressEntry | null {
  const map = loadAllPlaybackProgress(storage);
  const entry = map[id];
  if (!entry || !Number.isFinite(entry.time) || entry.time < 5) return null;
  return entry;
}

export function savePlaybackProgress(
  id: string,
  time: number,
  duration: number,
  storage?: Pick<Storage, 'getItem' | 'setItem'>
): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target || !Number.isFinite(time) || !Number.isFinite(duration) || duration <= 0) return;

  try {
    const map = loadAllPlaybackProgress(target);
    const ratio = time / duration;

    // Remove progress if before 5s or effectively finished (>= 96% or within last 15s)
    if (time < 5 || ratio >= 0.96 || duration - time <= 15) {
      delete map[id];
    } else {
      map[id] = { time: Math.floor(time), duration: Math.floor(duration), updatedAt: Date.now() };
      // Bound saved progress records to the 80 most recent items
      const keys = Object.keys(map);
      if (keys.length > 80) {
        keys
          .sort((a, b) => map[a].updatedAt - map[b].updatedAt)
          .slice(0, keys.length - 80)
          .forEach((oldKey) => delete map[oldKey]);
      }
    }

    target.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues
  }
}
