import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

// Returns null if env vars aren't set yet — callers must guard with `if (supabase)`
export const supabase = url && anonKey ? createClient(url, anonKey) : null
