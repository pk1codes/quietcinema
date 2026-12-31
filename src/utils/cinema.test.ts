import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADVERTISEMENT_CLASSICS,
  EXPLORE_TRAILERS,
  WATCH_FREE_MOVIES,
} from '../data/catalog';
import {
  buildArchiveSearchUrl,
  buildYouTubeEmbedUrl,
  filterMovies,
  formatCountdown,
  formatPlaybackTime,
  getRelatedMovies,
  loadCustomAdCollections,
  loadWatchlistItems,
  normalizeArchiveDocs,
  saveCustomAdCollections,
  saveWatchlistItems,
  toggleWatchlistItem,
} from './cinema';

test('starter catalog has 9+ Watch Free films and acclaimed Explore trailers', () => {
  assert.ok(WATCH_FREE_MOVIES.length >= 9, 'Watch Free must have at least 9 films');
  assert.ok(EXPLORE_TRAILERS.length >= 6, 'Explore must have curated trailer films');
  for (const movie of WATCH_FREE_MOVIES) {
    assert.equal(movie.streamKind, 'video');
    assert.ok(movie.videoUrl && movie.videoUrl.startsWith('https://'));
  }
  for (const trailer of EXPLORE_TRAILERS) {
    assert.equal(trailer.streamKind, 'youtube');
    assert.ok(trailer.youtubeId && trailer.youtubeId.length > 5);
  }
});

test('filterMovies matches title, director, year, and genre case-insensitively', () => {
  const byTitle = filterMovies(WATCH_FREE_MOVIES, 'sintel', 'All');
  assert.equal(byTitle.length, 1);
  assert.equal(byTitle[0].id, 'sintel');

  const byGenre = filterMovies(WATCH_FREE_MOVIES, '', 'Silent');
  assert.ok(byGenre.length >= 3);
  assert.ok(byGenre.every((m) => m.genres.includes('Silent')));

  const byDirector = filterMovies(WATCH_FREE_MOVIES, 'keaton', 'All');
  assert.equal(byDirector[0].id, 'the-general');
});

test('getRelatedMovies excludes current film and prioritizes shared genres', () => {
  const current = WATCH_FREE_MOVIES.find((m) => m.id === 'nosferatu')!;
  const related = getRelatedMovies(current, WATCH_FREE_MOVIES, 4);
  assert.equal(related.length, 4);
  assert.ok(related.every((m) => m.id !== current.id));
  assert.ok(
    related[0].genres.includes('Silent') || related[0].genres.includes('Horror'),
    'First related film should share a genre'
  );
});

test('formatPlaybackTime and formatCountdown handle seconds cleanly', () => {
  assert.equal(formatPlaybackTime(0), '0:00');
  assert.equal(formatPlaybackTime(65), '1:05');
  assert.equal(formatPlaybackTime(3661), '1:01:01');
  assert.equal(formatCountdown(900), '15:00');
  assert.equal(formatCountdown(5), '00:05');
});

test('buildYouTubeEmbedUrl uses privacy-enhanced youtube-nocookie domain', () => {
  const url = buildYouTubeEmbedUrl('kA244xewjcI');
  assert.ok(url.startsWith('https://www.youtube-nocookie.com/embed/kA244xewjcI?'));
});

test('buildArchiveSearchUrl and normalizeArchiveDocs construct valid Archive.org queries', () => {
  const url = buildArchiveSearchUrl('Metropolis');
  assert.ok(url.startsWith('https://archive.org/advancedsearch.php?'));
  assert.ok(url.includes('Metropolis'));

  const normalized = normalizeArchiveDocs([
    {
      identifier: 'SampleFilm1925',
      title: ['Sample Film'],
      year: '1925',
      description: '<p>A restored silent gem.</p>',
      creator: 'Archive Director',
      subject: 'Silent; Drama',
    },
  ]);

  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].id, 'archive-SampleFilm1925');
  assert.equal(normalized[0].title, 'Sample Film');
  assert.equal(normalized[0].year, 1925);
  assert.equal(normalized[0].synopsis, 'A restored silent gem.');
  assert.equal(normalized[0].archiveUrl, 'https://archive.org/details/SampleFilm1925');
});

test('watchlist toggle and storage persistence round-trip', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  const sample = WATCH_FREE_MOVIES[0];
  const added = toggleWatchlistItem([], sample);
  assert.equal(added.length, 1);
  saveWatchlistItems(added, mockStorage);

  const loaded = loadWatchlistItems(mockStorage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, sample.id);

  const removed = toggleWatchlistItem(loaded, sample);
  assert.equal(removed.length, 0);
});

test('advertisement classics and ads Archive.org query + storage round-trip', () => {
  assert.ok(ADVERTISEMENT_CLASSICS.length >= 6);
  for (const ad of ADVERTISEMENT_CLASSICS) {
    assert.equal(ad.streamKind, 'video');
    assert.ok(ad.videoUrl?.startsWith('https://archive.org/download/'));
  }

  const adsUrl = buildArchiveSearchUrl('soda', 12, 'ads');
  assert.ok(adsUrl.includes('classic_tv_commercials'));
  assert.ok(adsUrl.includes('soda'));

  const noirUrl = buildArchiveSearchUrl('', 20, 'noir');
  assert.ok(noirUrl.includes('film_noir'));

  const silentUrl = buildArchiveSearchUrl('chaplin', 20, 'silent');
  assert.ok(silentUrl.includes('silent_films'));
  assert.ok(silentUrl.includes('chaplin'));

  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };
  saveCustomAdCollections([ADVERTISEMENT_CLASSICS[0]], mockStorage);
  const loaded = loadCustomAdCollections(mockStorage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, ADVERTISEMENT_CLASSICS[0].id);
});
