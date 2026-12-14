// js/supabase.js - LIVE SYNC. No key here. Key only in js/config.js
let sbClient = null;
let isSyncing = false;
let pushTimer = null;

function getCfg(){
  return window.APP_CONFIG || {};
}
function initSupabase(){
  try{
    const cfg = getCfg();
    if(!cfg.supabaseUrl || !cfg.supabaseKey) return null;
    if(!window.supabase) return null;
    if(sbClient) return sbClient;
    sbClient = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
    return sbClient;
  }catch(e){ console.log('supabase init fail', e); return null; }
}

// Pull from cloud -> overwrite phone, then show
async function loadFromSupabase(){
  const client = initSupabase();
  if(!client) return false;
  if(isSyncing) return false;
  isSyncing = true;
  try{
    const { data, error } = await client.from('app_state').select('data').eq('id', 1).maybeSingle();
    if(error) throw error;
    if(data && data.data){
      const s = data.data;
      if(Array.isArray(s.savingsAccounts)) window.data = s.savingsAccounts;
      if(s.savingsPersonShots) window.personShots = s.savingsPersonShots;
      if(Array.isArray(s.savingsGoals)) window.goals = s.savingsGoals;
      if(typeof s.announceText === 'string') window.announcements = s.announceText;
      if(typeof s.meetingDate === 'string') window.meetingDate = s.meetingDate;
      if(Array.isArray(s.auditLogs)) window.auditLogs = s.auditLogs;
      if(typeof saveLocal === 'function') saveLocal();
      if(typeof show === 'function') show();
      return true;
    }
  }catch(e){ console.log('load fail', e); }
  finally{ isSyncing = false; }
  return false;
}

// Push phone -> cloud
async function pushToSupabase(silent){
  const client = initSupabase();
  if(!client) return false;
  try{
    const payload = {
      savingsAccounts: window.data || [],
      savingsPersonShots: window.personShots || {},
      savingsGoals: window.goals || [],
      announceText: window.announcements || '',
      meetingDate: window.meetingDate || '',
      auditLogs: window.auditLogs || [],
      adminPass: window.adminPass || '1234'
    };
    const { error } = await client.from('app_state').upsert({ id: 1, data: payload, updated_at: new Date().toISOString() });
    if(error) throw error;
    if(!silent) console.log('pushed live');
    return true;
  }catch(e){ console.log('push fail', e); return false; }
}

function schedulePush(){
  clearTimeout(pushTimer);
  pushTimer = setTimeout(function(){ pushToSupabase(true); }, 800);
}

// Auto-push when app saves
(function wrapSaveAll(){
  const orig = window.saveAll;
  window.saveAll = async function(){
    if(typeof orig === 'function') await orig();
    else if(typeof saveLocal === 'function') saveLocal();
    schedulePush();
  };
  const origLocal = window.saveLocal;
  if(origLocal){
    window.saveLocal = function(){
      origLocal();
      schedulePush();
    };
  }
})();

async function forcePush(){
  const found = (window.data || []).length;
  if(!confirm('Force Push ' + found + ' records from THIS phone to Supabase? This will OVERWRITE Supabase with this phone. Continue?')) return;
  if(found === 0){
    if(!confirm('WARNING: This phone has 0 records. Pushing will OVERWRITE Supabase with 0 and DELETE cloud data. Are you REALLY sure?')) return;
  }
  const ok = await pushToSupabase(false);
  alert(ok ? 'DONE! app_state OK. Records OK: ' + found + ' Failed: 0' : 'Push FAILED. Check Supabase grants.');
  await loadFromSupabase();
}
window.forcePush = forcePush;
window.loadFromSupabase = loadFromSupabase;
window.pushToSupabase = pushToSupabase;

// Live: pull on open, poll every 5 sec, realtime if available
document.addEventListener('DOMContentLoaded', function(){
  setTimeout(function(){
    loadFromSupabase().then(function(){
      // Realtime - any other phone saves, this phone updates
      try{
        const client = initSupabase();
        if(client){
          client.channel('app_state_live').on('postgres_changes', { event: '*', schema: 'public', table: 'app_state' }, function(){ loadFromSupabase(); }).subscribe();
        }
      }catch(e){}
      // Polling backup - if realtime fails, poll still works
      setInterval(function(){ loadFromSupabase(); }, 5000);
    });
  }, 500);
});