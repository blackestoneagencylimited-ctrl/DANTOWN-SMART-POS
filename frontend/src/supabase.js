import { supabase, supabaseUrl, supabasePublishableKey } from "./lib/supabase";

export { supabase };

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabasePublishableKey
);
