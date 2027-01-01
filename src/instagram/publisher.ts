import { requireEnv } from "../config.js";
import { graph, GraphApiError } from "./graph.js";

export interface PublishResult {
  containerId: string;
  mediaId: string;
  permalink?: string;
}

type StatusCode = "EXPIRED" | "ERROR" | "FINISHED" | "IN_PROGRESS" | "PUBLISHED";

/** 24 soatlik oynada nechta post qilinganini qaytaradi (limit: 100 / 24h). */
export async function publishingQuota(): Promise<{ used: number; total: number }> {
  const { IG_USER_ID } = requireEnv("IG_USER_ID");
  const r = await graph("GET", `${IG_USER_ID}/content_publishing_limit`, { fields: "quota_usage,config" });
  const d = r.data?.[0] ?? {};
  return { used: d.quota_usage ?? 0, total: d.config?.quota_total ?? 100 };
}

/** 1-qadam: Reels konteyner yaratish. */
export async function createReelContainer(videoUrl: string, caption: string): Promise<string> {
  const { IG_USER_ID } = requireEnv("IG_USER_ID", "IG_ACCESS_TOKEN");
  const r = await graph<{ id: string }>("POST", `${IG_USER_ID}/media`, {
    media_type: "REELS",
    video_url: videoUrl,
    caption,
    share_to_feed: "true",
  });
  return r.id;
}

/** 2-qadam: FINISHED bo'lguncha polling (har 10s, maks ~10 daqiqa). */
export async function waitForContainer(
  containerId: string,
  onTick?: (status: string, attempt: number) => void,
  { intervalMs = 10_000, maxAttempts = 60 } = {},
): Promise<void> {
  for (let i = 1; i <= maxAttempts; i++) {
    const r = await graph<{ status_code: StatusCode; status?: string }>("GET", containerId, {
      fields: "status_code,status",
    });
    onTick?.(r.status_code, i);
    if (r.status_code === "FINISHED" || r.status_code === "PUBLISHED") return;
    if (r.status_code === "ERROR" || r.status_code === "EXPIRED") {
      throw new Error(`Konteyner ${r.status_code}: ${r.status ?? "sabab noma'lum"}`);
    }
    await new Promise((res) => setTimeout(res, intervalMs));
  }
  throw new Error(`Konteyner ${maxAttempts} urinishda FINISHED bo'lmadi`);
}

/** Konteyner allaqachon nashr qilinganmi (oldingi urinish javobi yo'qolgan bo'lishi mumkin). */
export async function isContainerPublished(containerId: string): Promise<boolean> {
  const r = await graph<{ status_code: StatusCode }>("GET", containerId, { fields: "status_code" });
  return r.status_code === "PUBLISHED";
}

/** 3-qadam: nashr qilish. */
export async function publishContainer(containerId: string): Promise<string> {
  const { IG_USER_ID } = requireEnv("IG_USER_ID");
  // 9007 ("media not ready") graph() ichida retry qilinadi
  const r = await graph<{ id: string }>("POST", `${IG_USER_ID}/media_publish`, { creation_id: containerId }, { retries: 6 });
  return r.id;
}

export async function getPermalink(mediaId: string): Promise<string | undefined> {
  try {
    const r = await graph<{ permalink?: string }>("GET", mediaId, { fields: "permalink" });
    return r.permalink;
  } catch {
    return undefined;
  }
}

export async function publishReel(
  videoUrl: string,
  caption: string,
  onProgress?: (msg: string) => void,
  onContainer?: (containerId: string) => void,
): Promise<PublishResult> {
  const quota = await publishingQuota().catch(() => undefined);
  if (quota && quota.used >= quota.total) {
    throw new GraphApiError(`24 soatlik post limiti tugagan (${quota.used}/${quota.total})`, 429);
  }
  onProgress?.("Konteyner yaratilmoqda…");
  const containerId = await createReelContainer(videoUrl, caption);
  onContainer?.(containerId);
  onProgress?.(`Konteyner ${containerId}: Instagram videoni qayta ishlamoqda…`);
  await waitForContainer(containerId, (s, i) => {
    if (i % 3 === 0) onProgress?.(`Status: ${s} (${i})`);
  });
  onProgress?.("Nashr qilinmoqda…");
  const mediaId = await publishContainer(containerId);
  const permalink = await getPermalink(mediaId);
  return { containerId, mediaId, permalink };
}
