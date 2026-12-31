import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampSeekTime,
  computeBufferedFraction,
  loadPlaybackProgress,
  savePlaybackProgress,
  selectArchiveMp4Candidates,
} from './playerUtils';

test('clampSeekTime bounds seek targets cleanly within duration', () => {
  assert.equal(clampSeekTime(-10, 120), 0);
  assert.equal(clampSeekTime(45, 120), 45);
  assert.equal(clampSeekTime(200, 120), 120);
  assert.equal(clampSeekTime(Number.NaN, 120), 0);
});

test('computeBufferedFraction reads contiguous buffer ahead of playhead', () => {
  const ranges = [
    { start: 0, end: 30 },
    { start: 50, end: 80 },
  ];
  assert.equal(computeBufferedFraction(ranges, 12, 100), 0.3);
  assert.equal(computeBufferedFraction(ranges, 55, 100), 0.8);
  assert.equal(computeBufferedFraction([], 10, 100), 0);
});

test('selectArchiveMp4Candidates prioritizes primary + HD MP4 + 512kb fallback without duplicates', () => {
  const primary = 'https://archive.org/download/Sintel/sintel-2048-stereo.mp4';
  const files = [
    { name: 'sintel_thumb.jpg' },
    { name: 'Sintel_512kb.mp4' },
    { name: 'sintel-2048-stereo.mp4' },
    { name: 'sintel-1024-stereo.mp4' },
  ];
  const candidates = selectArchiveMp4Candidates('Sintel', files, primary);
  assert.equal(candidates[0], primary);
  assert.ok(candidates.includes('https://archive.org/download/Sintel/sintel-1024-stereo.mp4'));
  assert.ok(candidates[candidates.length - 1].endsWith('Sintel_512kb.mp4'));
  assert.equal(new Set(candidates).size, candidates.length);
});

test('savePlaybackProgress and loadPlaybackProgress handle resume and auto-clear on completion', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  savePlaybackProgress('sintel', 180, 900, mockStorage);
  const loaded = loadPlaybackProgress('sintel', mockStorage);
  assert.ok(loaded);
  assert.equal(loaded!.time, 180);

  // Near completion clears saved timestamp cleanly
  savePlaybackProgress('sintel', 892, 900, mockStorage);
  assert.equal(loadPlaybackProgress('sintel', mockStorage), null);
});
