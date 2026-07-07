import 'server-only';

/**
 * Notion integration — Phase 4.
 * Plan: query the client's request-tracker database (data_connections
 * account_ref = Notion database id, credentials = internal integration token
 * or MCP connection) and upsert rows into client_requests with
 * source='notion'. Until then the team maintains client_requests manually
 * from the admin area, and the dashboard widget reads the same table — so
 * enabling the sync later requires no UI change.
 */
export async function syncClientRequests(_clientId: string): Promise<{ synced: number }> {
  return { synced: 0 }; // not configured yet
}
