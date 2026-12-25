export interface ViewerComment {
  id: string;
  author: string;
  text: string;
  likes: number;
  mentionsBrand: boolean;
}

export interface SponsorReportData {
  videoId: string;
  videoUrl: string;
  title: string;
  channelTitle: string;
  thumbnail: string;
  publishedAt: string;
  views: number;
  likes: number;
  comments: number;
  engagementRate: number;
  effectiveCpm: number;
  guaranteeProgress: number;
  channelBaselineViews: number | null;
  vsBaselinePercent: number | null;
  notableComments: ViewerComment[];
}

export function extractVideoId(url: string): string | null {
  const regex =
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

async function fetchChannelBaseline(
  channelId: string,
  currentVideoId: string,
  apiKey: string
): Promise<number | null> {
  try {
    const chRes = await fetch(
      `https://www.googleapis.com/youtube/v3/channels?part=contentDetails&id=${channelId}&key=${apiKey}`,
      { cache: "no-store" }
    );
    if (!chRes.ok) return null;
    const chData = await chRes.json();
    const uploadsId =
      chData.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
    if (!uploadsId) return null;

    const plRes = await fetch(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&playlistId=${uploadsId}&maxResults=12&key=${apiKey}`,
      { cache: "no-store" }
    );
    if (!plRes.ok) return null;
    const plData = await plRes.json();

    const otherIds: string[] = (plData.items || [])
      .map((i: { contentDetails?: { videoId?: string } }) => i.contentDetails?.videoId)
      .filter((id: string | undefined): id is string => Boolean(id && id !== currentVideoId))
      .slice(0, 10);

    if (otherIds.length === 0) return null;

    const statsRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${otherIds.join(",")}&key=${apiKey}`,
      { cache: "no-store" }
    );
    if (!statsRes.ok) return null;
    const statsData = await statsRes.json();

    const viewCounts: number[] = (statsData.items || [])
      .map((v: { statistics?: { viewCount?: string } }) => Number(v.statistics?.viewCount || 0))
      .filter((n: number) => n > 0);

    if (viewCounts.length === 0) return null;
    const avg = viewCounts.reduce((a, b) => a + b, 0) / viewCounts.length;
    return Math.round(avg);
  } catch {
    return null;
  }
}

async function fetchTopComments(
  videoId: string,
  brandName: string,
  apiKey: string
): Promise<ViewerComment[]> {
  try {
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${videoId}&order=relevance&maxResults=25&textFormat=plainText&key=${apiKey}`,
      { cache: "no-store" }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const needle = brandName.trim().toLowerCase();

    const parsed: ViewerComment[] = (data.items || [])
      .map((item: {
        id: string;
        snippet?: {
          topLevelComment?: {
            snippet?: {
              authorDisplayName?: string;
              textDisplay?: string;
              likeCount?: number;
            };
          };
        };
      }) => {
        const s = item.snippet?.topLevelComment?.snippet;
        const text = (s?.textDisplay || "").replace(/\s+/g, " ").trim();
        return {
          id: item.id,
          author: s?.authorDisplayName || "Viewer",
          text: text.length > 220 ? text.slice(0, 217) + "..." : text,
          likes: Number(s?.likeCount || 0),
          mentionsBrand: Boolean(needle && text.toLowerCase().includes(needle)),
        };
      })
      .filter((c: ViewerComment) => c.text.length > 15);

    parsed.sort((a, b) => {
      if (a.mentionsBrand !== b.mentionsBrand) return a.mentionsBrand ? -1 : 1;
      return b.likes - a.likes;
    });

    return parsed.slice(0, 5);
  } catch {
    return [];
  }
}

export async function fetchYouTubeReport(
  videoUrl: string,
  dealValue: number,
  guaranteedViews: number,
  brandName: string
): Promise<SponsorReportData> {
  const videoId = extractVideoId(videoUrl);
  if (!videoId) {
    throw new Error("Invalid YouTube URL. Please paste a valid video link.");
  }

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    throw new Error("Missing YOUTUBE_API_KEY in environment variables.");
  }

  const endpoint = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${videoId}&key=${apiKey}`;
  const res = await fetch(endpoint, { cache: "no-store" });

  if (!res.ok) {
    throw new Error("Failed to fetch data from YouTube API.");
  }

  const data = await res.json();
  const item = data.items?.[0];

  if (!item) {
    throw new Error("Video not found or is set to private.");
  }

  const views = Number(item.statistics.viewCount || 0);
  const likes = Number(item.statistics.likeCount || 0);
  const comments = Number(item.statistics.commentCount || 0);
  const channelId = item.snippet.channelId;

  const [channelBaselineViews, notableComments] = await Promise.all([
    fetchChannelBaseline(channelId, videoId, apiKey),
    fetchTopComments(videoId, brandName, apiKey),
  ]);

  const engagementRate = views > 0 ? ((likes + comments) / views) * 100 : 0;
  const effectiveCpm = views > 0 ? (dealValue / views) * 1000 : 0;
  const guaranteeProgress =
    guaranteedViews > 0 ? (views / guaranteedViews) * 100 : 0;
  const vsBaselinePercent =
    channelBaselineViews && channelBaselineViews > 0
      ? Number(
          (((views - channelBaselineViews) / channelBaselineViews) * 100).toFixed(1)
        )
      : null;

  return {
    videoId,
    videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
    title: item.snippet.title,
    channelTitle: item.snippet.channelTitle,
    thumbnail:
      item.snippet.thumbnails.maxres?.url ||
      item.snippet.thumbnails.high?.url ||
      item.snippet.thumbnails.medium?.url,
    publishedAt: item.snippet.publishedAt,
    views,
    likes,
    comments,
    engagementRate: Number(engagementRate.toFixed(2)),
    effectiveCpm: Number(effectiveCpm.toFixed(2)),
    guaranteeProgress: Number(guaranteeProgress.toFixed(1)),
    channelBaselineViews,
    vsBaselinePercent,
    notableComments,
  };
}
