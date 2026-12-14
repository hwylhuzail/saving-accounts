// js/supabase.js - LIVE + CACHE-CLEAR SAFE. No key here. Key only in js/config.js
let sbClient = null;
let isSyncing = false;
let pushTimer = null;
let cloudHasData = false;
let cloudCount = 0;

function getCfg(){ return window.APP_CONFIG || {}; }
function initSupabase(){
  try{
    const cfg = getCfg();
    if(!cfg.supabaseUrl || !cfg.supabaseKey) return null;
    if(!window.supabase) return null;
    if(sbClient) return sbClient;
    sbClient = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
    return sbClient;
  }catch(e){ return null; }
}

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
      const arr = Array.isArray(s.savingsAccounts) ? s.savingsAccounts : [];
      cloudCount = arr.length;
      cloudHasData = arr.length > 0;
      // Only overwrite phone if cloud has data OR phone is also empty and cloud is empty
      // Never overwrite a phone that has data with an empty cloud
      const phoneCount = (window.data || []).length;
      if(arr.length > 0 || phoneCount === 0){
        if(Array.isArray(s.savingsAccounts)) window.data = s.savingsAccounts;
        if(s.savingsPersonShots) window.personShots = s.savingsPersonShots;
        if(Array.isArray(s.savingsGoals)) window.goals = s.savingsGoals;
        if(typeof s.announceText === 'string') window.announcements = s.announceText;
        if(typeof s.meetingDate === 'string') window.meetingDate = s.meetingDate;
        if(Array.isArray(s.auditLogs)) window.auditLogs = s.auditLogs;
        if(typeof saveLocal === 'function') saveLocal();
        if(typeof show === 'function') show();
      }
      return true;
    }
  }catch(e){ console.log('load fail', e); }
  finally{ isSyncing = false; }
  return false;
}

async function pushToSupabase(silent){
  const client = initSupabase();
  if(!client) return false;
  const phoneCount = (window.data || []).length;
  // CACHE-CLEAR PROTECTION: never push empty phone over cloud that has data
  if(phoneCount === 0 && cloudHasData){
    console.log('BLOCKED: phone empty, cloud has ' + cloudCount + ' - not overwriting cloud');
    if(!silent) alert('Blocked: This phone is empty after clear cache. Not overwriting cloud. Pulling cloud data back...');
    await loadFromSupabase();
    return false;
  }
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
    if(phoneCount > 0){ cloudHasData = true; cloudCount = phoneCount; }
    return true;
  }catch(e){ console.log('push fail', e); return false; }
}

function schedulePush(){
  clearTimeout(pushTimer);
  pushTimer = setTimeout(function(){ pushToSupabase(true); }, 800);
}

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
      // If phone just cleared and cloud has data, do not let saveLocal create empty cloud push
      origLocal();
      schedulePush();
    };
  }
})();

// Manual restore button - pulls cloud back even if phone is empty
async function restoreFromCloud(){
  if(!confirm('Restore from Supabase cloud? This will replace this phone with cloud data.')) return;
  const ok = await loadFromSupabase();
  alert(ok ? 'Restored from cloud: ' + (window.data || []).length + ' records' : 'Restore failed. Check internet / Supabase.');
}

async function forcePush(){
  const found = (window.data || []).length;
  if(found === 0 && cloudHasData){
    alert('BLOCKED: This phone has 0, but cloud has ' + cloudCount + '. I will pull cloud back instead of deleting it.');
    await loadFromSupabase();
    return;
  }
  if(!confirm('Force Push ' + found + ' records from THIS phone to Supabase? This will OVERWRITE Supabase.')) return;
  const ok = await pushToSupabase(false);
  alert(ok ? 'DONE! app_state OK. Records OK: ' + found + ' Failed: 0' : 'Push FAILED.');
  await loadFromSupabase();
}
window.forcePush = forcePush;
window.restoreFromCloud = restoreFromCloud;
window.loadFromSupabase = loadFromSupabase;
window.pushToSupabase = pushToSupabase;

// On open: FIRST pull from cloud, THEN show. This is what makes clear-cache safe.
document.addEventListener('DOMContentLoaded', function(){
  setTimeout(function(){
    loadFromSupabase().then(function(){
      try{
        const client = initSupabase();
        if(client){
          client.channel('app_state_live2').on('postgres_changes', { event: '*', schema: 'public', table: 'app_state' }, function(){ loadFromSupabase(); }).subscribe();
        }
      }catch(e){}
      setInterval(function(){ loadFromSupabase(); }, 5000);
      // Add Restore button if Downloads section exists
      const dl = document.getElementById('sec-downloads');
      if(dl && !document.getElementById('restoreCloudBtn')){
        const b = document.createElement('button');
        b.id = 'restoreCloudBtn';
        b.innerText = 'Restore From Cloud (After Clear Cache)';
        b.className = 'btn-blue';
        b.style.cssText = 'width:100%;margin:8px 0;padding:12px;background:#2563eb;color:#fff;border:none;border-radius:10px;font-weight:bold';
        b.onclick = restoreFromCloud;
        dl.prepend(b);
      }
    });
  }, 300);
});