// js/supabase.js - MERGE SAFE. Phone with data wins over empty cloud.
let sbClient = null;
let isSyncing = false;
let pushTimer = null;
let cloudHasData = false;
let cloudCount = 0;
let lastPushOk = false;

function getCfg(){ return window.APP_CONFIG || {}; }
function initSupabase(){
  try{
    const cfg = getCfg();
    if(!cfg.supabaseUrl || !cfg.supabaseKey) return null;
    if(!window.supabase) return null;
    if(sbClient) return sbClient;
    sbClient = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
    return sbClient;
  }catch(e){ console.log('init fail', e); return null; }
}

async function loadFromSupabase(){
  const client = initSupabase();
  if(!client) return false;
  if(isSyncing) return false;
  isSyncing = true;
  try{
    const { data, error } = await client.from('app_state').select('data').eq('id', 1).maybeSingle();
    if(error) throw error;
    const phoneCount = (window.data || []).length;
    // Cloud empty?
    if(!data || !data.data || !Array.isArray(data.data.savingsAccounts) || data.data.savingsAccounts.length === 0){
      cloudHasData = false; cloudCount = 0;
      // CRITICAL FIX: if phone has data and cloud is empty, PUSH phone, do NOT overwrite phone
      if(phoneCount > 0){
        console.log('Cloud empty, phone has ' + phoneCount + ' - pushing phone to cloud');
        isSyncing = false;
        await pushToSupabase(true);
        return true;
      }
      // Both empty, nothing to do
      return true;
    }
    // Cloud has data
    const s = data.data;
    const cloudArr = s.savingsAccounts || [];
    cloudHasData = cloudArr.length > 0;
    cloudCount = cloudArr.length;
    // If phone has data and cloud has DIFFERENT data, keep the one with more records
    // Do NOT overwrite phone with cloud if phone has more
    if(phoneCount > 0 && phoneCount >= cloudArr.length){
      console.log('Phone has ' + phoneCount + ', cloud has ' + cloudArr.length + ' - keeping phone, pushing it');
      isSyncing = false;
      await pushToSupabase(true);
      return true;
    }
    // Only here: cloud has more than phone, pull cloud
    if(Array.isArray(s.savingsAccounts)) window.data = s.savingsAccounts;
    if(s.savingsPersonShots) window.personShots = s.savingsPersonShots;
    if(Array.isArray(s.savingsGoals)) window.goals = s.savingsGoals;
    if(typeof s.announceText === 'string') window.announcements = s.announceText;
    if(typeof s.meetingDate === 'string') window.meetingDate = s.meetingDate;
    if(Array.isArray(s.auditLogs)) window.auditLogs = s.auditLogs;
    if(typeof saveLocal === 'function') saveLocal();
    if(typeof show === 'function') show();
    return true;
  }catch(e){ console.log('load fail', e); }
  finally{ isSyncing = false; }
  return false;
}

async function pushToSupabase(silent){
  const client = initSupabase();
  if(!client){ if(!silent) alert('Supabase not configured. Check js/config.js'); return false; }
  const phoneCount = (window.data || []).length;
  if(phoneCount === 0 && cloudHasData){
    console.log('BLOCKED empty push over cloud ' + cloudCount);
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
    lastPushOk = true;
    if(phoneCount > 0){ cloudHasData = true; cloudCount = phoneCount; }
    console.log('PUSH OK: ' + phoneCount);
    return true;
  }catch(e){
    lastPushOk = false;
    console.log('PUSH FAIL', e.message || e);
    if(!silent) alert('Push FAILED: ' + (e.message || e) + '\nCheck Supabase > Table Editor > app_state > RLS is OFF or policy allows insert/update.');
    return false;
  }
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
})();

async function restoreFromCloud(){
  if(!confirm('Restore from Supabase cloud? This will replace this phone with cloud data.')) return;
  const ok = await loadFromSupabase();
  alert(ok ? 'Restored: ' + (window.data||[]).length + ' records' : 'Restore failed.');
}
async function forcePush(){
  const found = (window.data||[]).length;
  if(found === 0 && cloudHasData){ alert('BLOCKED: phone 0, cloud ' + cloudCount + '. Pulling cloud back.'); await loadFromSupabase(); return; }
  if(!confirm('Force Push ' + found + ' records to Supabase?')) return;
  const ok = await pushToSupabase(false);
  alert(ok ? 'DONE! Records: ' + found : 'Push FAILED.');
}
window.forcePush = forcePush;
window.restoreFromCloud = restoreFromCloud;
window.loadFromSupabase = loadFromSupabase;
window.pushToSupabase = pushToSupabase;

document.addEventListener('DOMContentLoaded', function(){
  setTimeout(function(){
    loadFromSupabase().then(function(){
      try{
        const client = initSupabase();
        if(client) client.channel('app_state_live3').on('postgres_changes', { event: '*', schema: 'public', table: 'app_state' }, function(){ loadFromSupabase(); }).subscribe();
      }catch(e){}
      setInterval(function(){ loadFromSupabase(); }, 5000);
      const dl = document.getElementById('sec-downloads');
      if(dl && !document.getElementById('restoreCloudBtn')){
        const b = document.createElement('button');
        b.id = 'restoreCloudBtn';
        b.innerText = 'Restore From Cloud (After Clear Cache)';
        b.style.cssText = 'width:100%;margin:8px 0;padding:12px;background:#2563eb;color:#fff;border:none;border-radius:10px;font-weight:bold';
        b.onclick = restoreFromCloud;
        dl.prepend(b);
      }
    });
  }, 300);
});