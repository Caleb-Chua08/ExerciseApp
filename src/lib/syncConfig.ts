/**
 * Supabase sync settings — values from Supabase → Project Settings → API.
 * Leave any value empty to disable automatic sync; the manual
 * "Save progress file" flow keeps working either way.
 */
export const SUPABASE_URL = 'https://berjbtiobrjjrlbuawty.supabase.co'
/** Publishable/anon key — safe for browsers, NOT the service_role key. */
export const SUPABASE_ANON_KEY = 'sb_publishable_vj5LS_n1d3EyY4C45Bys4g_4Q94r2Wu'

/**
 * Scopes the single synced row both devices agree on. The value below is a
 * freshly generated random code — keep it as-is unless you want your own.
 */
export const SHARE_CODE = 'a7f3d9c2e5b14f68d0a3c8e27b5f19d4'
