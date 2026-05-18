import { createClient } from '@supabase/supabase-js'

// Service-role client — full DB access, used only server-side
export const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
)

// Build a user-scoped client from the caller's JWT (for RLS-protected ops)
export function userClient(jwt) {
  return createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY,
    { global: { headers: { Authorization: `Bearer ${jwt}` } }, auth: { persistSession: false } }
  )
}
