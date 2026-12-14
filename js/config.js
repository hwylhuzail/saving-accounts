// js/config.js - reads key injected by Vercel, never hardcode real key here
window.APP_CONFIG = {
  supabaseUrl: window.__ENV__?.SUPABASE_URL || "",
  supabaseKey: window.__ENV__?.SUPABASE_KEY || ""
};