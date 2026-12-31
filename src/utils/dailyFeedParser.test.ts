import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanCinemaTitle,
  DAILY_FEED_CHANNELS,
  extractYouTubeTarget,
  interleaveAndSortDailyItems,
  parseDailymotionVideos,
  parsePeerTubeVideos,
  parseYouTubeAtomFeed,
} from './dailyFeedParser';

const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <yt:videoId>short123</yt:videoId>
    <title>Quick Teaser #Shorts</title>
    <link rel="alternate" href="https://www.youtube.com/shorts/short123"/>
    <published>2026-12-30T12:00:00+00:00</published>
    <media:group>
      <media:description>Vertical teaser clip.</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>filmABC99</yt:videoId>
    <title>Set Menu | Omeleto</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=filmABC99"/>
    <published>2026-12-31T08:00:00+00:00</published>
    <media:group>
      <media:description>A quiet late-night conversation between two chefs shifts the course of their evening. https://omeleto.com</media:description>
    </media:group>
  </entry>
</feed>`;

test('cleanCinemaTitle removes noisy channel suffixes and trailer tags', () => {
  assert.equal(cleanCinemaTitle('Set Menu | Omeleto'), 'Set Menu');
  assert.equal(cleanCinemaTitle('Lola | Sci-Fi Short Film | DUST'), 'Lola');
  assert.equal(cleanCinemaTitle('Past Lives | Official Trailer HD | A24'), 'Past Lives');
});

test('parseYouTubeAtomFeed filters out /shorts/ and parses valid releases', () => {
  const channel = DAILY_FEED_CHANNELS[0];
  const items = parseYouTubeAtomFeed(SAMPLE_XML, channel);
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'daily-filmABC99');
  assert.equal(items[0].title, 'Set Menu');
  assert.equal(items[0].streamKind, 'youtube');
  assert.equal(items[0].youtubeId, 'filmABC99');
  assert.equal(items[0].isDailyFresh, true);
  assert.ok(!items[0].synopsis.includes('https://'));
});

test('interleaveAndSortDailyItems deduplicates and interleaves newest from each channel', () => {
  const ch0 = parseYouTubeAtomFeed(
    SAMPLE_XML.replace('2026-12-31T08:00:00+00:00', '2026-12-20T08:00:00+00:00'),
    DAILY_FEED_CHANNELS[0]
  );
  const ch1 = parseYouTubeAtomFeed(
    SAMPLE_XML.replace('filmABC99', 'filmNEW01').replace('Set Menu', 'Lola'),
    DAILY_FEED_CHANNELS[1]
  );
  const merged = interleaveAndSortDailyItems([ch0, ch1], 10);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'daily-filmABC99');
  assert.equal(merged[1].id, 'daily-filmNEW01');
});

test('extractYouTubeTarget handles video, playlist, channel, handle, and invalid inputs', () => {
  assert.deepEqual(extractYouTubeTarget('https://www.youtube.com/watch?v=1iZjJGRR0RY'), {
    type: 'video',
    value: '1iZjJGRR0RY',
  });
  assert.deepEqual(extractYouTubeTarget('https://youtu.be/Ww5IWOMVar4?t=12'), {
    type: 'video',
    value: 'Ww5IWOMVar4',
  });
  assert.deepEqual(
    extractYouTubeTarget('https://www.youtube.com/playlist?list=PL1234567890abcdef'),
    {
      type: 'playlist',
      value: 'PL1234567890abcdef',
    }
  );
  assert.deepEqual(extractYouTubeTarget('https://www.youtube.com/@Coca-Cola'), {
    type: 'handle',
    value: '@Coca-Cola',
  });
  assert.deepEqual(extractYouTubeTarget('@Nike'), {
    type: 'handle',
    value: '@Nike',
  });
  assert.deepEqual(extractYouTubeTarget('https://example.com/not-youtube'), {
    type: 'unknown',
    value: 'https://example.com/not-youtube',
  });
  assert.ok(DAILY_FEED_CHANNELS.some((c) => c.category === 'ads'));
  assert.ok(DAILY_FEED_CHANNELS.some((c) => c.category === 'cam'));
  assert.ok(DAILY_FEED_CHANNELS.some((c) => c.category === 'reels'));
});

test('reels includeShorts, Dailymotion, and PeerTube parsers normalize multi-source feeds', () => {
  const reelChannel = DAILY_FEED_CHANNELS.find((c) => c.category === 'reels')!;
  const reelsItems = parseYouTubeAtomFeed(SAMPLE_XML, reelChannel);
  assert.equal(reelsItems.length, 2);
  assert.equal(reelsItems[0].runtime, 'Reel');

  const dmItems = parseDailymotionVideos(
    [
      {
        id: 'xc9tg6y',
        title: 'Kitten joins construction crew',
        duration: 41,
        thumbnail_720_url: 'https://s2.dmcdn.net/v/test/x720',
        created_time: 1798629471,
        'owner.screenname': 'AnimalFun',
      },
    ],
    'Animals'
  );
  assert.equal(dmItems.length, 1);
  assert.equal(dmItems[0].streamKind, 'embed');
  assert.equal(dmItems[0].runtime, '41s');
  assert.ok(dmItems[0].embedUrl?.includes('dailymotion.com/embed/video/xc9tg6y'));

  const ptItems = parsePeerTubeVideos(
    [
      {
        uuid: '8aa4d363',
        name: 'Solarus Release',
        url: 'https://tilvids.com/videos/watch/8aa4d363',
        embedPath: '/videos/embed/dV6Yxxed',
        previewPath: '/lazy-static/previews/123.jpg',
        duration: 130,
        publishedAt: '2026-12-30T10:00:00Z',
        channel: { displayName: 'TILvids' },
      },
    ],
    'https://tilvids.com'
  );
  assert.equal(ptItems.length, 1);
  assert.equal(ptItems[0].streamKind, 'embed');
  assert.equal(ptItems[0].embedUrl, 'https://tilvids.com/videos/embed/dV6Yxxed');
  assert.equal(ptItems[0].posterImage, 'https://tilvids.com/lazy-static/previews/123.jpg');
});
