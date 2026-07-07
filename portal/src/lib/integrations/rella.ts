import 'server-only';

/**
 * Rella integration — Phase 4.
 * Plan: pull scheduled posts from Rella's API/MCP for clients whose
 * social_planner section is enabled, and upsert into scheduled_posts with
 * source='rella' (platform, scheduled_at, caption, media_url, status).
 * Until then the team can enter posts manually; the Social Planner section
 * reads the same table either way.
 */
export async function syncScheduledPosts(_clientId: string): Promise<{ synced: number }> {
  return { synced: 0 }; // not configured yet
}
