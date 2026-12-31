"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DAILY_FEED_CHANNELS = void 0;
exports.extractYouTubeTarget = extractYouTubeTarget;
exports.decodeXmlEntities = decodeXmlEntities;
exports.cleanCinemaTitle = cleanCinemaTitle;
exports.parseYouTubeAtomFeed = parseYouTubeAtomFeed;
exports.parseDailymotionVideos = parseDailymotionVideos;
exports.parsePeerTubeVideos = parsePeerTubeVideos;
exports.interleaveAndSortDailyItems = interleaveAndSortDailyItems;
exports.DAILY_FEED_CHANNELS = [
    // Free Contemporary Indie, Sci-Fi, Docs & Full Movies (Watch Free)
    {
        channelId: 'UCTMt7iMWa7jy0fNXIktwyLA',
        label: 'Omeleto · Free Indie',
        category: 'free',
        defaultGenre: 'Indie',
        runtimeLabel: 'Short Film',
    },
    {
        channelId: 'UC7sDT8jZ76VLV1u__krUutA',
        label: 'DUST · Free Sci-Fi',
        category: 'free',
        defaultGenre: 'Sci-Fi',
        runtimeLabel: 'Sci-Fi Film',
    },
    {
        channelId: 'UCMOB6uDg7e-h8OuCw8dK2_Q',
        label: 'ALTER · Free Suspense',
        category: 'free',
        defaultGenre: 'Thriller',
        runtimeLabel: 'Short Film',
    },
    {
        channelId: 'UCeihXBww7ckKsKDF3JX13gA',
        label: 'NFB · Free Cinema',
        category: 'free',
        defaultGenre: 'Documentary',
        runtimeLabel: 'Free Film',
    },
    {
        channelId: 'UCpYHEAhSUx1hBn2SkvXvTrg',
        label: 'NOWNESS · Arthouse',
        category: 'free',
        defaultGenre: 'Arthouse',
        runtimeLabel: 'Short Film',
    },
    {
        channelId: 'UC8IHAQMuiJdY6ALuhG7iU8Q',
        label: 'FilmRise · Full Movie',
        category: 'free',
        defaultGenre: 'Drama',
        runtimeLabel: 'Full Feature',
        requireFullMovieKeyword: true,
    },
    {
        channelId: 'UCpHaAKu74UHvcYCi2g_PvBQ',
        label: 'Shout! · Full Movie',
        category: 'free',
        defaultGenre: 'Classic',
        runtimeLabel: 'Full Feature',
        requireFullMovieKeyword: true,
    },
    // Contemporary Official Trailers & Discovery (Explore & Trailers)
    {
        channelId: 'UCuPivVjnfNo4mb3Oog_frZg',
        label: 'A24 · New Release',
        category: 'trailer',
        defaultGenre: 'Indie',
        runtimeLabel: 'Trailer',
    },
    {
        channelId: 'UCpy5dRhZd-JbZP4NsrnLt1w',
        label: 'NEON · New Release',
        category: 'trailer',
        defaultGenre: 'Arthouse',
        runtimeLabel: 'Trailer',
    },
    {
        channelId: 'UCb6-VM5UQ4Czj_d3m9EPGfg',
        label: 'MUBI · Curated',
        category: 'trailer',
        defaultGenre: 'Arthouse',
        runtimeLabel: 'Spotlight',
    },
    {
        channelId: 'UCAP57cF-FSjJKzzXg7ntPlQ',
        label: 'Criterion · Curated',
        category: 'trailer',
        defaultGenre: 'Classic',
        runtimeLabel: 'Preview',
    },
    {
        channelId: 'UCi8e0iOVk1fEOogdfu4YgfA',
        label: 'New Theatrical Trailer',
        category: 'trailer',
        defaultGenre: 'New Release',
        runtimeLabel: 'Trailer',
    },
    // Advertisements: Old & New Commercial Collections, Brand Films & Retro TV Spots
    {
        channelId: 'UCX24ezZojznO0a6GR-DMhIQ',
        label: 'Commercial Break · New TV Ads',
        category: 'ads',
        defaultGenre: 'Modern Ads',
        runtimeLabel: 'Ad Block',
    },
    {
        channelId: 'UCsoiFs_IAf8uMoXd7vj3_Gg',
        label: 'Commercial Vault · 80s & 90s',
        category: 'ads',
        defaultGenre: 'Retro',
        runtimeLabel: 'Retro Ads',
    },
    {
        channelId: 'UCE_M8A5yxnLfW0KghEeajjw',
        label: 'Apple · Brand Films',
        category: 'ads',
        defaultGenre: 'Brand Film',
        runtimeLabel: 'Brand Spot',
    },
    {
        channelId: 'UCUFgkRb0ZHc4Rpq15VRCICA',
        label: 'Nike · Campaigns',
        category: 'ads',
        defaultGenre: 'Brand Film',
        runtimeLabel: 'Campaign',
    },
    {
        channelId: 'UCXCL8r6J5DrXUZ-XTW5S26w',
        label: 'Classic TV Commercials',
        category: 'ads',
        defaultGenre: 'Vintage',
        runtimeLabel: 'Vintage Ad',
    },
    {
        channelId: 'UCWwgaK7x0_FR1goeSRazfsQ',
        label: 'Samsung · Global Campaigns',
        category: 'ads',
        defaultGenre: 'Modern Ads',
        runtimeLabel: 'Brand Spot',
    },
    // Live Video Cam Feeds (24/7 Webcams: Cities, Oceans, Wildlife, Space, Rail)
    {
        channelId: 'UC2WMV4vCYurHdHPd9pCqYSg',
        label: 'SkylineWebcams',
        category: 'cam',
        defaultGenre: 'Live Cam',
        runtimeLabel: 'Live Cam',
    },
    {
        channelId: 'UC6qrG3W8SMK0jior2olka3g',
        label: 'EarthCam',
        category: 'cam',
        defaultGenre: 'City Cam',
        runtimeLabel: 'Live Cam',
    },
    {
        channelId: 'UCSyg9cb3Iq-NtlbxqNB9wGw',
        label: 'Explore Oceans',
        category: 'cam',
        defaultGenre: 'Ocean Cam',
        runtimeLabel: 'Live Cam',
    },
    {
        channelId: 'UCnM5iMGiKsZg-iOlIO2ZkdQ',
        label: 'Monterey Bay Aquarium',
        category: 'cam',
        defaultGenre: 'Ocean Cam',
        runtimeLabel: 'Live Cam',
    },
    {
        channelId: 'UCZXZQxS3d6NpR-eH_gdDwYA',
        label: 'Cornell Bird Cams',
        category: 'cam',
        defaultGenre: 'Wildlife',
        runtimeLabel: 'Live Cam',
    },
    {
        channelId: 'UC1tBnbs03VJ34oLD8cmJSVw',
        label: 'WebcamTaxi',
        category: 'cam',
        defaultGenre: 'City Cam',
        runtimeLabel: 'Live Cam',
    },
    {
        channelId: 'UCOIkT9bq-1N2BvrsBjhNlag',
        label: 'Virtual Railfan',
        category: 'cam',
        defaultGenre: 'Rail Cam',
        runtimeLabel: 'Live Cam',
    },
    {
        channelId: 'UCLA_DiR1FfKNvjuUpBHmylQ',
        label: 'NASA',
        category: 'cam',
        defaultGenre: 'Space',
        runtimeLabel: 'Space Feed',
    },
    // Popular Reels & Feel-Good Fun Shorts (YouTube Reels + Shorts)
    {
        channelId: 'UCq8DICunczvLuJJq414110A',
        label: 'Zach King',
        category: 'reels',
        defaultGenre: 'Magic',
        runtimeLabel: 'Reel',
        includeShorts: true,
    },
    {
        channelId: 'UCINb0wqPz-A0dV9nARjJlOQ',
        label: 'The Dodo',
        category: 'reels',
        defaultGenre: 'Animals',
        runtimeLabel: 'Reel',
        includeShorts: true,
    },
    {
        channelId: 'UCblfuW_4rakIf2h6aqANefA',
        label: 'Red Bull',
        category: 'reels',
        defaultGenre: 'Action',
        runtimeLabel: 'Reel',
        includeShorts: true,
    },
    {
        channelId: 'UCUK0HBIBWgM2c4vsPhkYY4w',
        label: 'The Slow Mo Guys',
        category: 'reels',
        defaultGenre: 'Science',
        runtimeLabel: 'Reel',
        includeShorts: true,
    },
    {
        channelId: 'UCwmZiChSryoWQCZMIQezgTg',
        label: 'BBC Earth',
        category: 'reels',
        defaultGenre: 'Nature',
        runtimeLabel: 'Reel',
        includeShorts: true,
    },
    {
        channelId: 'UCpVm7bg6pXKo1Pr6k5kxG9A',
        label: 'National Geographic',
        category: 'reels',
        defaultGenre: 'Travel',
        runtimeLabel: 'Reel',
        includeShorts: true,
    },
    {
        channelId: 'UCsXVk37bltHxD1rDPwtNM8Q',
        label: 'Kurzgesagt',
        category: 'reels',
        defaultGenre: 'Science',
        runtimeLabel: 'Reel',
        includeShorts: true,
    },
];
function extractYouTubeTarget(rawInput) {
    const input = rawInput.trim();
    if (!input)
        return { type: 'unknown', value: '' };
    if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
        return { type: 'video', value: input };
    }
    if (/^UC[a-zA-Z0-9_-]{22}$/.test(input)) {
        return { type: 'channel', value: input };
    }
    if (/^@[a-zA-Z0-9._-]+$/.test(input)) {
        return { type: 'handle', value: input };
    }
    try {
        const url = new URL(input.startsWith('http') ? input : `https://${input}`);
        const host = url.hostname.toLowerCase();
        if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
            const id = url.pathname.replace(/^\/+/, '').split('/')[0];
            if (/^[a-zA-Z0-9_-]{11}$/.test(id))
                return { type: 'video', value: id };
        }
        if (host.includes('youtube.com')) {
            const listId = url.searchParams.get('list');
            const vId = url.searchParams.get('v');
            if (vId && /^[a-zA-Z0-9_-]{11}$/.test(vId) && !url.pathname.includes('/playlist')) {
                return { type: 'video', value: vId };
            }
            if (listId && /^[a-zA-Z0-9_-]{10,}$/.test(listId)) {
                return { type: 'playlist', value: listId };
            }
            const shortsMatch = url.pathname.match(/^\/shorts\/([a-zA-Z0-9_-]{11})/);
            if (shortsMatch)
                return { type: 'video', value: shortsMatch[1] };
            const liveMatch = url.pathname.match(/^\/live\/([a-zA-Z0-9_-]{11})/);
            if (liveMatch)
                return { type: 'video', value: liveMatch[1] };
            const channelMatch = url.pathname.match(/^\/channel\/(UC[a-zA-Z0-9_-]{22})/);
            if (channelMatch)
                return { type: 'channel', value: channelMatch[1] };
            const handleMatch = url.pathname.match(/^\/(@[a-zA-Z0-9._-]+)/);
            if (handleMatch)
                return { type: 'handle', value: handleMatch[1] };
        }
    }
    catch (_a) {
        // Not a URL
    }
    return { type: 'unknown', value: input };
}
const FEED_PALETTES = [
    { bgFrom: '#1C2128', bgTo: '#0E0F12', accent: '#D4A373', motif: 'horizon' },
    { bgFrom: '#231D1A', bgTo: '#0E0F12', accent: '#D4A373', motif: 'arch' },
    { bgFrom: '#1A2220', bgTo: '#0E0F12', accent: '#D4A373', motif: 'circle' },
    { bgFrom: '#211D26', bgTo: '#0E0F12', accent: '#D4A373', motif: 'frame' },
];
function decodeXmlEntities(input) {
    return input
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&apos;/g, "'")
        .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
        .trim();
}
function cleanCinemaTitle(rawTitle) {
    let title = decodeXmlEntities(rawTitle);
    title = title
        .replace(/\s*\|\s*(Omeleto|DUST|ALTER|NOWNESS|NFB|MUBI|A24|NEON|Shout!\s*Studios|FilmRise)\b.*$/i, '')
        .replace(/\s*\|\s*(Official\s*(HD\s*)?(Movie\s*)?(Trailer|Teaser)|Teaser|Sci-Fi Short Film|Horror Short Film|Short Film|FULL MOVIE|Full Movie).*$/i, '')
        .replace(/\s*-\s*Official\s*(Movie\s*)?(Trailer|Teaser).*$/i, '')
        .replace(/\s*\((Official\s*)?(Trailer|Teaser|HD|4K)\)\s*$/i, '')
        .replace(/\s+#\w+/g, '')
        .replace(/^🔴\s*/u, '')
        .trim();
    return title || decodeXmlEntities(rawTitle);
}
function inferGenres(title, description, defaultGenre, category) {
    const text = `${title} ${description}`.toLowerCase();
    const genres = new Set([defaultGenre]);
    if (category === 'ads') {
        if (/\b(195\d|196\d|197\d|50s|60s|70s|vintage|retro)\b/.test(text))
            genres.add('Vintage');
        if (/\b(198\d|199\d|80s|90s)\b/.test(text))
            genres.add('Retro');
        if (/\b(202[4-9]|super bowl|holiday|campaign|film)\b/.test(text))
            genres.add('Brand Film');
        if (genres.size === 1)
            genres.add('Commercials');
        return Array.from(genres).slice(0, 2);
    }
    if (category === 'cam') {
        genres.add('Live Cam');
        if (/\b(ocean|reef|aquarium|underwater|shark|otter|jelly)\b/.test(text))
            genres.add('Ocean Cam');
        if (/\b(bird|eagle|owl|bear|africa|wildlife|safari)\b/.test(text))
            genres.add('Wildlife');
        if (/\b(space|iss|nasa|earth|moon)\b/.test(text))
            genres.add('Space');
        if (/\b(train|rail)\b/.test(text))
            genres.add('Rail Cam');
        return Array.from(genres).slice(0, 2);
    }
    if (category === 'reels') {
        genres.add('Reels');
        if (/\b(dog|cat|puppy|kitten|animal|wildlife|monkey)\b/.test(text))
            genres.add('Animals');
        if (/\b(travel|city|world|ocean|mountain)\b/.test(text))
            genres.add('Travel');
        if (/\b(magic|illusion)\b/.test(text))
            genres.add('Magic');
        if (/\b(science|slow mo|experiment|space)\b/.test(text))
            genres.add('Science');
        return Array.from(genres).slice(0, 2);
    }
    if (/\bsci-?fi\b|\bfuture\b|\bspace\b|\brobot\b/.test(text))
        genres.add('Sci-Fi');
    if (/\bhorror\b|\bhaunt\b|\bghost\b/.test(text))
        genres.add('Horror');
    if (/\bcomedy\b|\bfunny\b|\bsatire\b/.test(text))
        genres.add('Comedy');
    if (/\bdocumentary\b|\bdoc\b/.test(text))
        genres.add('Documentary');
    if (/\banimated\b|\banimation\b/.test(text))
        genres.add('Animation');
    if (/\bromance\b|\blove\b/.test(text))
        genres.add('Romance');
    if (genres.size === 1)
        genres.add('Drama');
    return Array.from(genres).slice(0, 2);
}
function parseYouTubeAtomFeed(xml, channel, limit = 6) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k;
    const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
    const items = [];
    for (const match of entries) {
        const entryXml = match[1];
        const videoId = (_b = (_a = entryXml.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)) === null || _a === void 0 ? void 0 : _a[1]) === null || _b === void 0 ? void 0 : _b.trim();
        const rawTitle = (_c = entryXml.match(/<title>([^<]+)<\/title>/)) === null || _c === void 0 ? void 0 : _c[1];
        const linkHref = (_e = (_d = entryXml.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/)) === null || _d === void 0 ? void 0 : _d[1]) !== null && _e !== void 0 ? _e : '';
        const published = (_h = (_g = (_f = entryXml.match(/<published>([^<]+)<\/published>/)) === null || _f === void 0 ? void 0 : _f[1]) === null || _g === void 0 ? void 0 : _g.trim()) !== null && _h !== void 0 ? _h : '';
        const rawDesc = (_k = (_j = entryXml.match(/<media:description>([\s\S]*?)<\/media:description>/)) === null || _j === void 0 ? void 0 : _j[1]) !== null && _k !== void 0 ? _k : '';
        if (!videoId || !rawTitle)
            continue;
        const isShort = linkHref.includes('/shorts/') || /#shorts\b/i.test(rawTitle);
        if (!channel.includeShorts && isShort)
            continue;
        if (channel.requireFullMovieKeyword && !/\bfull\s+movie\b/i.test(rawTitle)) {
            continue;
        }
        if (channel.category === 'trailer' &&
            /\b(closet picks|reacts|podcast|q&a|interview)\b/i.test(rawTitle)) {
            continue;
        }
        // Skip paid sponsored shorts in reels
        if (channel.category === 'reels' && /\bpaid content for\b/i.test(rawTitle)) {
            continue;
        }
        const title = cleanCinemaTitle(rawTitle);
        const decodedDesc = decodeXmlEntities(rawDesc)
            .replace(/https?:\/\/\S+/g, '')
            .replace(/^SUBSCRIBE?(?:\s+to\s+[^:.\n]+)?[:.\-!]?\s*/i, '')
            .replace(/Subscribe\s+to\s+(?:DUST|ALTER|Omeleto|A24|MUBI|NEON|NOWNESS|NFB)\s+on\s+YouTube[:.\-!\s]*(?:🪐|🔥|🎬|✨)?\s*/gi, '')
            .replace(/\s+/g, ' ')
            .trim();
        const synopsis = decodedDesc.length > 20
            ? decodedDesc.slice(0, 200) + (decodedDesc.length > 200 ? '…' : '')
            : `Curated from ${channel.label.split('·')[0].trim()}.`;
        const pubYear = published ? Number.parseInt(published.slice(0, 4), 10) : new Date().getFullYear();
        const year = Number.isFinite(pubYear) ? pubYear : new Date().getFullYear();
        const palette = FEED_PALETTES[items.length % FEED_PALETTES.length];
        const isLiveCam = channel.category === 'cam' || /\b(live|webcam|cam)\b/i.test(rawTitle);
        items.push({
            id: `daily-${videoId}`,
            title,
            year,
            runtime: isShort ? 'Reel' : channel.runtimeLabel,
            genres: inferGenres(rawTitle, decodedDesc, channel.defaultGenre, channel.category),
            rating: isLiveCam ? 'LIVE' : 'New',
            synopsis,
            posterImage: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
            posterPalette: palette,
            streamKind: 'youtube',
            youtubeId: videoId,
            sourceLabel: channel.label,
            publishedAt: published || undefined,
            isDailyFresh: true,
            isLiveCam: channel.category === 'cam' ? true : undefined,
        });
        if (items.length >= limit)
            break;
    }
    return items;
}
function formatShortDuration(sec) {
    if (!sec || sec <= 0)
        return 'Reel';
    if (sec < 60)
        return `${Math.round(sec)}s`;
    const mins = Math.round(sec / 60);
    return `${mins}m`;
}
function parseDailymotionVideos(list, genreLabel, limit = 6) {
    const items = [];
    for (const raw of list) {
        if (!(raw === null || raw === void 0 ? void 0 : raw.id) || !(raw === null || raw === void 0 ? void 0 : raw.title))
            continue;
        const year = raw.created_time
            ? new Date(raw.created_time * 1000).getUTCFullYear()
            : new Date().getFullYear();
        const publishedAt = raw.created_time
            ? new Date(raw.created_time * 1000).toISOString()
            : undefined;
        const palette = FEED_PALETTES[items.length % FEED_PALETTES.length];
        items.push({
            id: `dm-${raw.id}`,
            title: decodeXmlEntities(raw.title),
            year: Number.isFinite(year) ? year : new Date().getFullYear(),
            runtime: formatShortDuration(raw.duration),
            genres: [genreLabel, 'Reels'],
            rating: 'Daily',
            synopsis: `Popular ${genreLabel.toLowerCase()} clip from ${raw['owner.screenname'] || 'Dailymotion'}.`,
            posterImage: raw.thumbnail_720_url,
            posterPalette: palette,
            streamKind: 'embed',
            embedUrl: `https://www.dailymotion.com/embed/video/${encodeURIComponent(raw.id)}`,
            externalUrl: `https://www.dailymotion.com/video/${encodeURIComponent(raw.id)}`,
            sourceLabel: `${raw['owner.screenname'] || 'Dailymotion'} · Dailymotion`,
            publishedAt,
            isDailyFresh: true,
        });
        if (items.length >= limit)
            break;
    }
    return items;
}
function parsePeerTubeVideos(list, defaultHost, genreLabel = 'Open Web', limit = 6) {
    var _a, _b;
    const items = [];
    for (const raw of list) {
        if (!(raw === null || raw === void 0 ? void 0 : raw.uuid) || !(raw === null || raw === void 0 ? void 0 : raw.name) || !(raw === null || raw === void 0 ? void 0 : raw.embedPath))
            continue;
        let origin = defaultHost.replace(/\/+$/, '');
        try {
            if (raw.url)
                origin = new URL(raw.url).origin;
        }
        catch (_c) {
            // keep defaultHost
        }
        const thumbPath = raw.previewPath || raw.thumbnailPath;
        const posterImage = thumbPath ? `${origin}${thumbPath}` : undefined;
        const year = raw.publishedAt
            ? Number.parseInt(raw.publishedAt.slice(0, 4), 10)
            : new Date().getFullYear();
        const palette = FEED_PALETTES[items.length % FEED_PALETTES.length];
        items.push({
            id: `pt-${raw.uuid}`,
            title: raw.name.trim(),
            year: Number.isFinite(year) ? year : new Date().getFullYear(),
            runtime: formatShortDuration(raw.duration),
            genres: [genreLabel, 'Reels'],
            rating: 'Open',
            synopsis: `Independent open-web video shared via ${((_a = raw.channel) === null || _a === void 0 ? void 0 : _a.displayName) || 'PeerTube'}.`,
            posterImage,
            posterPalette: palette,
            streamKind: 'embed',
            embedUrl: `${origin}${raw.embedPath}`,
            externalUrl: raw.url || `${origin}/videos/watch/${raw.uuid}`,
            sourceLabel: `${((_b = raw.channel) === null || _b === void 0 ? void 0 : _b.displayName) || 'PeerTube'} · Open Web`,
            publishedAt: raw.publishedAt,
            isDailyFresh: true,
        });
        if (items.length >= limit)
            break;
    }
    return items;
}
function interleaveAndSortDailyItems(groups, maxItems = 24) {
    const seenIds = new Set();
    const sortedGroups = groups.map((g) => [...g].sort((a, b) => {
        const timeA = a.publishedAt ? Date.parse(a.publishedAt) : 0;
        const timeB = b.publishedAt ? Date.parse(b.publishedAt) : 0;
        return timeB - timeA;
    }));
    const combined = [];
    const maxLen = Math.max(0, ...sortedGroups.map((g) => g.length));
    for (let i = 0; i < maxLen; i++) {
        for (const group of sortedGroups) {
            const item = group[i];
            if (item && !seenIds.has(item.id)) {
                seenIds.add(item.id);
                combined.push(item);
                if (combined.length >= maxItems)
                    return combined;
            }
        }
    }
    return combined;
}
//# sourceMappingURL=dailyFeedParser.js.map