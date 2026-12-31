"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const dailyFeedParser_1 = require("./utils/dailyFeedParser");
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // Refresh daily / every 6 hours
const REELS_CACHE_TTL_MS = 3 * 60 * 60 * 1000; // Refresh reels & live cams every 3 hours
let memoryCache = null;
let reelsMemoryCache = null;
async function fetchXmlUrl(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            headers: {
                'User-Agent': 'QuietCinema/1.0',
                Accept: 'application/atom+xml, application/xml, text/xml',
            },
        });
        if (!res.ok)
            return null;
        return await res.text();
    }
    catch (_a) {
        return null;
    }
    finally {
        clearTimeout(timer);
    }
}
async function fetchJsonSafe(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            headers: {
                'User-Agent': 'QuietCinema/1.0',
                Accept: 'application/json',
            },
        });
        if (!res.ok)
            return null;
        return (await res.json());
    }
    catch (_a) {
        return null;
    }
    finally {
        clearTimeout(timer);
    }
}
async function fetchChannelXml(channelId) {
    return fetchXmlUrl(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`);
}
async function resolveHandleToChannelId(handle) {
    var _a, _b;
    const cleanHandle = handle.startsWith('@') ? handle : `@${handle}`;
    if (!/^@[a-zA-Z0-9._-]+$/.test(cleanHandle))
        return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
        const res = await fetch(`https://www.youtube.com/${encodeURIComponent(cleanHandle)}`, {
            signal: controller.signal,
            headers: { 'User-Agent': 'Mozilla/5.0' },
        });
        if (!res.ok)
            return null;
        const html = await res.text();
        const match = (_a = html.match(/"externalId":"(UC[a-zA-Z0-9_-]{22})"/)) !== null && _a !== void 0 ? _a : html.match(/channel_id=(UC[a-zA-Z0-9_-]{22})/);
        return (_b = match === null || match === void 0 ? void 0 : match[1]) !== null && _b !== void 0 ? _b : null;
    }
    catch (_c) {
        return null;
    }
    finally {
        clearTimeout(timer);
    }
}
async function buildDailyFeed() {
    const cinemaChannels = dailyFeedParser_1.DAILY_FEED_CHANNELS.filter((c) => c.category === 'free' || c.category === 'trailer' || c.category === 'ads');
    const results = await Promise.all(cinemaChannels.map(async (channel) => {
        const xml = await fetchChannelXml(channel.channelId);
        if (!xml)
            return { channel, items: [] };
        return { channel, items: (0, dailyFeedParser_1.parseYouTubeAtomFeed)(xml, channel, 5) };
    }));
    const freeGroups = [];
    const trailerGroups = [];
    const adGroups = [];
    for (const { channel, items } of results) {
        if (items.length === 0)
            continue;
        if (channel.category === 'free') {
            freeGroups.push(items);
        }
        else if (channel.category === 'ads') {
            adGroups.push(items);
        }
        else {
            trailerGroups.push(items);
        }
    }
    return {
        updatedAt: new Date().toISOString(),
        freeReleases: (0, dailyFeedParser_1.interleaveAndSortDailyItems)(freeGroups, 24),
        trailers: (0, dailyFeedParser_1.interleaveAndSortDailyItems)(trailerGroups, 20),
        advertisements: (0, dailyFeedParser_1.interleaveAndSortDailyItems)(adGroups, 24),
        expiresAt: Date.now() + CACHE_TTL_MS,
    };
}
async function buildReelsAndCamsFeed() {
    var _a, _b, _c, _d, _e;
    const camAndReelChannels = dailyFeedParser_1.DAILY_FEED_CHANNELS.filter((c) => c.category === 'cam' || c.category === 'reels');
    const ytPromise = Promise.all(camAndReelChannels.map(async (channel) => {
        const xml = await fetchChannelXml(channel.channelId);
        if (!xml)
            return { channel, items: [] };
        return { channel, items: (0, dailyFeedParser_1.parseYouTubeAtomFeed)(xml, channel, 5) };
    }));
    const dmFunPromise = fetchJsonSafe('https://api.dailymotion.com/videos?fields=id,title,duration,thumbnail_720_url,owner.screenname,created_time&channel=fun&language=en&country=us&sort=trending&limit=6&family_filter=true');
    const dmAnimalsPromise = fetchJsonSafe('https://api.dailymotion.com/videos?fields=id,title,duration,thumbnail_720_url,owner.screenname,created_time&channel=animals&language=en&country=us&sort=trending&limit=6&family_filter=true');
    const dmTravelPromise = fetchJsonSafe('https://api.dailymotion.com/videos?fields=id,title,duration,thumbnail_720_url,owner.screenname,created_time&channel=travel&language=en&country=us&sort=trending&limit=6&family_filter=true');
    const ptMainPromise = fetchJsonSafe('https://peertube.tv/api/v1/videos?sort=-trending&count=6&nsfw=false');
    const ptTilvidsPromise = fetchJsonSafe('https://tilvids.com/api/v1/videos?sort=-trending&count=5&nsfw=false');
    const [ytResults, dmFun, dmAnimals, dmTravel, ptMain, ptTilvids] = await Promise.all([
        ytPromise,
        dmFunPromise,
        dmAnimalsPromise,
        dmTravelPromise,
        ptMainPromise,
        ptTilvidsPromise,
    ]);
    const camGroups = [];
    const reelGroups = [];
    for (const { channel, items } of ytResults) {
        if (items.length === 0)
            continue;
        if (channel.category === 'cam') {
            camGroups.push(items);
        }
        else {
            reelGroups.push(items);
        }
    }
    if ((_a = dmFun === null || dmFun === void 0 ? void 0 : dmFun.list) === null || _a === void 0 ? void 0 : _a.length) {
        reelGroups.push((0, dailyFeedParser_1.parseDailymotionVideos)(dmFun.list, 'Fun', 5));
    }
    if ((_b = dmAnimals === null || dmAnimals === void 0 ? void 0 : dmAnimals.list) === null || _b === void 0 ? void 0 : _b.length) {
        reelGroups.push((0, dailyFeedParser_1.parseDailymotionVideos)(dmAnimals.list, 'Animals', 5));
    }
    if ((_c = dmTravel === null || dmTravel === void 0 ? void 0 : dmTravel.list) === null || _c === void 0 ? void 0 : _c.length) {
        reelGroups.push((0, dailyFeedParser_1.parseDailymotionVideos)(dmTravel.list, 'Travel', 5));
    }
    if ((_d = ptMain === null || ptMain === void 0 ? void 0 : ptMain.data) === null || _d === void 0 ? void 0 : _d.length) {
        reelGroups.push((0, dailyFeedParser_1.parsePeerTubeVideos)(ptMain.data, 'https://peertube.tv', 'Open Web', 4));
    }
    if ((_e = ptTilvids === null || ptTilvids === void 0 ? void 0 : ptTilvids.data) === null || _e === void 0 ? void 0 : _e.length) {
        reelGroups.push((0, dailyFeedParser_1.parsePeerTubeVideos)(ptTilvids.data, 'https://tilvids.com', 'Open Web', 4));
    }
    return {
        updatedAt: new Date().toISOString(),
        liveCams: (0, dailyFeedParser_1.interleaveAndSortDailyItems)(camGroups, 20),
        reels: (0, dailyFeedParser_1.interleaveAndSortDailyItems)(reelGroups, 32),
        expiresAt: Date.now() + REELS_CACHE_TTL_MS,
    };
}
function createApp() {
    const app = (0, express_1.default)();
    app.get('/api/health', (_req, res) => {
        res.json({ ok: true, uptime: Math.round(process.uptime()) });
    });
    app.get('/api/daily-cinema', async (req, res) => {
        const forceRefresh = req.query.refresh === '1';
        if (!forceRefresh && memoryCache && Date.now() < memoryCache.expiresAt) {
            res.setHeader('Cache-Control', 'public, max-age=1800');
            res.json({
                updatedAt: memoryCache.updatedAt,
                freeReleases: memoryCache.freeReleases,
                trailers: memoryCache.trailers,
                advertisements: memoryCache.advertisements,
            });
            return;
        }
        const fresh = await buildDailyFeed();
        if (fresh.freeReleases.length > 0 ||
            fresh.trailers.length > 0 ||
            fresh.advertisements.length > 0) {
            memoryCache = fresh;
        }
        const payload = memoryCache !== null && memoryCache !== void 0 ? memoryCache : fresh;
        res.setHeader('Cache-Control', 'public, max-age=1800');
        res.json({
            updatedAt: payload.updatedAt,
            freeReleases: payload.freeReleases,
            trailers: payload.trailers,
            advertisements: payload.advertisements,
        });
    });
    app.get('/api/reels-cams', async (req, res) => {
        const forceRefresh = req.query.refresh === '1';
        if (!forceRefresh && reelsMemoryCache && Date.now() < reelsMemoryCache.expiresAt) {
            res.setHeader('Cache-Control', 'public, max-age=900');
            res.json({
                updatedAt: reelsMemoryCache.updatedAt,
                liveCams: reelsMemoryCache.liveCams,
                reels: reelsMemoryCache.reels,
            });
            return;
        }
        const fresh = await buildReelsAndCamsFeed();
        if (fresh.liveCams.length > 0 || fresh.reels.length > 0) {
            reelsMemoryCache = fresh;
        }
        const payload = reelsMemoryCache !== null && reelsMemoryCache !== void 0 ? reelsMemoryCache : fresh;
        res.setHeader('Cache-Control', 'public, max-age=900');
        res.json({
            updatedAt: payload.updatedAt,
            liveCams: payload.liveCams,
            reels: payload.reels,
        });
    });
    app.get('/api/pull-collection', async (req, res) => {
        var _a, _b, _c, _d;
        const rawInput = typeof req.query.input === 'string' ? req.query.input.trim() : '';
        const mode = req.query.mode === 'reels' ? 'reels' : 'ads';
        if (!rawInput || rawInput.length > 300) {
            res.status(400).json({ error: 'Please paste a YouTube video, playlist, or channel link.' });
            return;
        }
        const target = (0, dailyFeedParser_1.extractYouTubeTarget)(rawInput);
        if (target.type === 'unknown') {
            res.status(400).json({
                error: 'Unrecognized link. Paste a YouTube video, playlist, channel URL, or @handle.',
            });
            return;
        }
        try {
            if (target.type === 'video') {
                const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${target.value}`)}&format=json`;
                const oembedRes = await fetch(oembedUrl);
                if (!oembedRes.ok) {
                    res.status(404).json({ error: 'Could not find that YouTube video.' });
                    return;
                }
                const meta = (await oembedRes.json());
                const isReels = mode === 'reels';
                const item = {
                    id: `pulled-${target.value}`,
                    title: meta.title || (isReels ? 'Live / Reel' : 'YouTube Commercial'),
                    year: new Date().getFullYear(),
                    runtime: isReels ? 'Reel' : 'YouTube Ad',
                    genres: isReels ? ['Reels', 'Live Cam'] : ['Collection', 'YouTube'],
                    rating: 'Pulled',
                    director: meta.author_name || 'YouTube',
                    synopsis: `Pulled directly from ${meta.author_name || 'YouTube'}.`,
                    posterImage: `https://i.ytimg.com/vi/${target.value}/mqdefault.jpg`,
                    posterPalette: { bgFrom: '#1C2128', bgTo: '#0E0F12', accent: '#D4A373', motif: 'frame' },
                    streamKind: 'youtube',
                    youtubeId: target.value,
                    sourceLabel: meta.author_name || 'YouTube',
                    isDailyFresh: true,
                };
                res.json({ items: [item], label: meta.author_name || item.title });
                return;
            }
            let feedUrl = '';
            let sourceLabel = 'YouTube Collection';
            if (target.type === 'playlist') {
                feedUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(target.value)}`;
            }
            else if (target.type === 'channel') {
                feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(target.value)}`;
            }
            else if (target.type === 'handle') {
                const cid = await resolveHandleToChannelId(target.value);
                if (!cid) {
                    res.status(404).json({ error: `Could not resolve YouTube channel ${target.value}.` });
                    return;
                }
                sourceLabel = `${target.value} · YouTube`;
                feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(cid)}`;
            }
            const xml = await fetchXmlUrl(feedUrl);
            if (!xml) {
                res.status(404).json({ error: 'Could not pull videos from that YouTube collection.' });
                return;
            }
            const authorMatch = (_b = (_a = xml.match(/<author>\s*<name>([^<]+)<\/name>/)) === null || _a === void 0 ? void 0 : _a[1]) === null || _b === void 0 ? void 0 : _b.trim();
            const feedTitleMatch = (_d = (_c = xml.match(/<title>([^<]+)<\/title>/)) === null || _c === void 0 ? void 0 : _c[1]) === null || _d === void 0 ? void 0 : _d.trim();
            if (authorMatch)
                sourceLabel = `${authorMatch}`;
            else if (feedTitleMatch)
                sourceLabel = feedTitleMatch;
            const isReels = mode === 'reels';
            const items = (0, dailyFeedParser_1.parseYouTubeAtomFeed)(xml, {
                channelId: target.value,
                label: sourceLabel,
                category: isReels ? 'reels' : 'ads',
                defaultGenre: isReels ? 'Reels' : 'Collection',
                runtimeLabel: isReels ? 'Reel' : 'YouTube Ad',
                includeShorts: isReels,
            }, 12);
            res.json({ items, label: sourceLabel });
        }
        catch (_e) {
            res.status(500).json({ error: 'Unable to pull that collection right now.' });
        }
    });
    // In production, serve the built SPA (used when running the standalone server).
    if (process.env.NODE_ENV === 'production') {
        const distDir = path_1.default.resolve(__dirname, '..', 'dist');
        app.use(express_1.default.static(distDir));
        app.get('*', (_req, res) => {
            const indexHtml = path_1.default.join(distDir, 'index.html');
            if (fs_1.default.existsSync(indexHtml)) {
                res.sendFile(indexHtml);
            }
            else {
                res.status(404).send('Not found');
            }
        });
    }
    return app;
}
process.on('unhandledRejection', (err) => {
    console.error('Unhandled rejection:', err);
});
process.on('uncaughtException', (err) => {
    console.error('Uncaught exception:', err);
});
exports.app = createApp();
//# sourceMappingURL=app.js.map