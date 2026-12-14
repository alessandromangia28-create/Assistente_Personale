import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env, isCloudEnabled } from './env'

export const supabase: SupabaseClient | null = isCloudEnabled
  ? createClient(env.supabaseUrl!, env.supabaseAnonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  : null

/** Client usa-e-getta, senza salvare la sessione: serve per creare una sessione separata per l'app Mac. */
export function createEphemeralClient(): SupabaseClient {
  return createClient(env.supabaseUrl!, env.supabaseAnonKey!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
