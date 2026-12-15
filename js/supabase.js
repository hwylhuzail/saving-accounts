// js/supabase.js - DOUBLE-LOAD SAFE. Must load AFTER app.js, only once.
if(!window.__SB_LOADED){
window.__SB_LOADED = true;
var sbClient = null;
var isSyncing = false;
var pushTimer = null;
var cloudHasData = false;
var cloudCount = 0;

function getCfg(){ return window.APP_CONFIG || {}; }
function initSupabase(){
  try{
    var cfg = getCfg();
    if(!cfg.supabaseUrl || !cfg.supabaseKey) return null;
    if(!window.supabase) return null;
    if(sbClient) return sbClient;
    sbClient = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
    return sbClient;
  }catch(e){ console.log('init fail', e); return null; }
}

async function loadFromSupabase(){
  var client = initSupabase();
  if(!client) return false;
  if(isSyncing) return false;
  isSyncing = true;
  try{
    var res = await client.from('app_state').select('data').eq('id', 1).maybeSingle();
    if(res.error) throw res.error;
    var phoneCount = (window.data || []).length;
    if(!res.data || !res.data.data || !Array.isArray(res.data.data.savingsAccounts) || res.data.data.savingsAccounts.length === 0){
      cloudHasData = false; cloudCount = 0;
      if(phoneCount > 0){
        isSyncing = false;
        await pushToSupabase(true);
        return true;
      }
      return true;
    }
    var s = res.data.data;
    var cloudArr = s.savingsAccounts || [];
    cloudHasData = cloudArr.length > 0;
    cloudCount = cloudArr.length;
    if(phoneCount > 0 && phoneCount >= cloudArr.length){
      isSyncing = false;
      await pushToSupabase(true);
      return true;
    }
    if(Array.isArray(s.savingsAccounts)) window.data = s.savingsAccounts;
    if(s.savingsPersonShots) window.personShots = s.savingsPersonShots;
    if(Array.isArray(s.savingsGoals)) window.goals = s.savingsGoals;
    if(typeof s.announceText === 'string') window.announcements = s.announceText;
    if(typeof s.meetingDate === 'string') window.meetingDate = s.meetingDate;
    if(Array.isArray(s.auditLogs)) window.auditLogs = s.auditLogs;
    if(s.adminPass) window.adminPass = s.adminPass;
    if(typeof saveLocal === 'function') saveLocal();
    if(typeof show === 'function') show();
    return true;
  }catch(e){ console.log('load fail', e); }
  finally{ isSyncing = false; }
  return false;
}

async function pushToSupabase(silent){
  var client = initSupabase();
  if(!client){ if(!silent) alert('Supabase not configured. Check js/config.js'); return false; }
  var phoneCount = (window.data || []).length;
  if(phoneCount === 0 && cloudHasData){
    await loadFromSupabase();
    return false;
  }
  try{
    var payload = {
      savingsAccounts: window.data || [],
      savingsPersonShots: window.personShots || {},
      savingsGoals: window.goals || [],
      announceText: window.announcements || '',
      meetingDate: window.meetingDate || '',
      auditLogs: window.auditLogs || [],
      adminPass: window.adminPass || '1234'
    };
    var r = await client.from('app_state').upsert({ id: 1, data: payload, updated_at: new Date().toISOString() });
    if(r.error) throw r.error;
    if(phoneCount > 0){ cloudHasData = true; cloudCount = phoneCount; }
    console.log('PUSH OK: ' + phoneCount);
    return true;
  }catch(e){
    console.log('PUSH FAIL', e.message || e);
    if(!silent) alert('Push FAILED: ' + (e.message || e));
    return false;
  }
}

function schedulePush(){
  clearTimeout(pushTimer);
  pushTimer = setTimeout(function(){ pushToSupabase(true); }, 800);
}

function wrapSaveAll(){
  if(window.__saveAllWrapped) return;
  var orig = window.saveAll;
  if(typeof orig !== 'function') return;
  window.__saveAllWrapped = true;
  window.saveAll = async function(){ await orig(); schedulePush(); };
}
wrapSaveAll();
setTimeout(wrapSaveAll, 500);
setTimeout(wrapSaveAll, 1500);

async function restoreFromCloud(){
  if(!confirm('Restore from Supabase cloud? This will replace this phone with cloud data.')) return;
  var ok = await loadFromSupabase();
  alert(ok ? 'Restored: ' + (window.data||[]).length + ' records' : 'Restore failed.');
}
async function forcePush(){
  var found = (window.data||[]).length;
  if(found === 0 && cloudHasData){ alert('BLOCKED: phone 0, cloud ' + cloudCount + '. Pulling cloud back.'); await loadFromSupabase(); return; }
  if(!confirm('Force Push ' + found + ' records to Supabase?')) return;
  var ok = await pushToSupabase(false);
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
        var client = initSupabase();
        if(client) client.channel('app_state_live4').on('postgres_changes', { event: '*', schema: 'public', table: 'app_state' }, function(){ loadFromSupabase(); }).subscribe();
      }catch(e){}
      setInterval(function(){ loadFromSupabase(); }, 5000);
    });
  }, 300);
});
}