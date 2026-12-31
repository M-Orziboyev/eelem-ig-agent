import { config, requireEnv } from "../config.js";
import { graph } from "./graph.js";

/**
 * Qisqa muddatli User token -> 60 kunlik long-lived User token,
 * so'ng Page token (muddatsiz) va unga ulangan IG Business akkaunt ID sini topadi.
 */
export async function exchangeToken(shortLivedUserToken: string) {
  const { META_APP_ID, META_APP_SECRET } = requireEnv("META_APP_ID", "META_APP_SECRET");
  const ll = await graph<{ access_token: string; expires_in?: number }>(
    "GET",
    "oauth/access_token",
    {
      grant_type: "fb_exchange_token",
      client_id: META_APP_ID,
      client_secret: META_APP_SECRET,
      fb_exchange_token: shortLivedUserToken,
    },
    { token: "" },
  );

  const pages = await graph<{
    data: { id: string; name: string; access_token: string; instagram_business_account?: { id: string; username?: string } }[];
  }>("GET", "me/accounts", { fields: "id,name,access_token,instagram_business_account{id,username}" }, { token: ll.access_token });

  return {
    longLivedUserToken: ll.access_token,
    expiresInDays: ll.expires_in ? Math.round(ll.expires_in / 86400) : undefined,
    pages: pages.data.map((p) => ({
      pageId: p.id,
      pageName: p.name,
      pageToken: p.access_token, // long-lived user tokendan olingani uchun muddatsiz
      igUserId: p.instagram_business_account?.id,
      igUsername: p.instagram_business_account?.username,
    })),
  };
}

export async function checkToken() {
  const { META_APP_ID, META_APP_SECRET, IG_ACCESS_TOKEN } = requireEnv("META_APP_ID", "META_APP_SECRET", "IG_ACCESS_TOKEN");
  const r = await graph(
    "GET",
    "debug_token",
    { input_token: IG_ACCESS_TOKEN },
    { token: `${META_APP_ID}|${META_APP_SECRET}` },
  );
  const d = r.data;
  const ig = config.IG_USER_ID ? await graph("GET", config.IG_USER_ID, { fields: "id,username,name" }) : undefined;
  return {
    valid: d.is_valid,
    type: d.type,
    scopes: d.scopes,
    expiresAt: d.expires_at ? (d.expires_at === 0 ? "never" : new Date(d.expires_at * 1000).toISOString()) : "never",
    igAccount: ig,
  };
}
