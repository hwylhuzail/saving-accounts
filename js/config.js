// js/config.js - ONLY reads the key. Never put real key here.
window.APP_CONFIG = {
  supabaseUrl: (window.__ENV__ && window.__ENV__.SUPABASE_URL) || "",
  supabaseKey: (window.__ENV__ && window.__ENV__.SUPABASE_KEY) || ""
};