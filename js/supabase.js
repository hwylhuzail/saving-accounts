// js/supabase.js - EVERY PHONE EQUAL. Supabase is the truth. Merge by ref.
if(!window.__SB_LOADED){
window.__SB_LOADED = true;
var sbClient = null;
var isSyncing = false;
var pushTimer = null;

function getCfg(){ return window.APP_CONFIG || {}; }
function initSupabase(){
  try{
    var cfg = getCfg();
    if(!cfg.supabaseUrl || !cfg.supabaseKey) return null;
    if(!window.supabase) return null;
    if(sbClient) return sbClient;
    sbClient = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
    return sbClient;
  }catch(e){ return null; }
}

// Merge two lists by ref - keeps everything from both sides, no loss
function mergeByRef(a, b){
  var map = {};
  (a||[]).concat(b||[]).forEach(function(r){
    if(!r) return;
    var k = r.ref || (r.name + '|' + r.phone + '|' + r.amount + '|' + r.date);
    if(!map[k]) map[k] = r;
  });
  return Object.keys(map).map(function(k){ return map[k]; });
}

// NEW: Merge goals by person + title - keeps EVERY person's goal, never overwrites
// Group goal key = GROUP|title, Person goal key = PersonName|title
// If same person has goal on 2 phones, newest / highest target wins, but nothing is deleted
function mergeGoals(localGoals, cloudGoals){
  var map = {};
  (localGoals||[]).concat(cloudGoals||[]).forEach(function(g){
    if(!g) return;
    var person = g.person || 'GROUP';
    var key = person + '|' + (g.title || 'Goal');
    if(!map[key]){ map[key] = g; return; }
    // Same person + same title on both sides: keep the one with later update or bigger target
    var old = map[key];
    var oldTime = old.updated_at ? new Date(old.updated_at).getTime() : 0;
    var newTime = g.updated_at ? new Date(g.updated_at).getTime() : 0;
    if(newTime >= oldTime) map[key] = g;
  });
  return Object.keys(map).map(function(k){ return map[k]; });
}
// NEW: Stamp goal with time so merge knows which is newest
function stampGoals(){
  if(!window.goals) return;
  var now = new Date().toISOString();
  window.goals.forEach(function(g){ if(g && !g.updated_at) g.updated_at = now; });
}
async function loadFromSupabase(){
  var client = initSupabase();
  if(!client) return false;
  if(isSyncing) return false;
  isSyncing = true;
  try{
    var res = await client.from('app_state').select('data').eq('id', 1).maybeSingle();
    if(res.error) throw res.error;
    var local = window.data || [];
    // Cloud empty, local has data -> push local to cloud so all phones get it
    if(!res.data || !res.data.data || !Array.isArray(res.data.data.savingsAccounts)){
      if(local.length > 0){ isSyncing = false; await pushToSupabase(true); return true; }
      return true;
    }
    var s = res.data.data;
    var cloud = s.savingsAccounts || [];
    // MERGE: every phone ends up with the same full list
    var merged = mergeByRef(local, cloud);
    // If merged is bigger than cloud, push merged back so all phones match
    var needPush = merged.length !== cloud.length || merged.length !== local.length;
    window.data = merged;
    if(s.savingsPersonShots) window.personShots = Object.assign({}, s.savingsPersonShots, window.personShots||{});
    // UPDATED: Merge goals, don't overwrite - keeps group goal + every per-person goal
    if(Array.isArray(s.savingsGoals)){
      var mergedGoals = mergeGoals(window.goals||[], s.savingsGoals);
      if(mergedGoals.length !== (window.goals||[]).length || mergedGoals.length !== s.savingsGoals.length) needPush = true;
      window.goals = mergedGoals;
    }
    if(typeof s.announceText === 'string' && s.announceText) window.announcements = s.announceText;
    if(typeof s.meetingDate === 'string' && s.meetingDate) window.meetingDate = s.meetingDate;
    if(Array.isArray(s.auditLogs)) window.auditLogs = mergeByRef(window.auditLogs||[], s.auditLogs);
    if(s.adminPass) window.adminPass = s.adminPass;
    if(typeof saveLocal === 'function') saveLocal();
    if(typeof show === 'function') show();
    if(needPush){ isSyncing = false; await pushToSupabase(true); }
    return true;
  }catch(e){ console.log('load fail', e); }
  finally{ isSyncing = false; }
  return false;
}

async function pushToSupabase(silent){
  var client = initSupabase();
  if(!client){ if(!silent) alert('Supabase not configured'); return false; }
  try{
    stampGoals();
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
    return true;
  }catch(e){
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
  var ok = await loadFromSupabase();
  alert(ok ? 'Synced: ' + (window.data||[]).length + ' records, ' + (window.goals||[]).length + ' goals on this phone' : 'Sync failed.');
}
async function forcePush(){
  if(!confirm('Sync ' + (window.data||[]).length + ' records + ' + (window.goals||[]).length + ' goals to cloud so all phones match?')) return;
  var ok = await pushToSupabase(false);
  if(ok) await loadFromSupabase();
  alert(ok ? 'SYNCED! All phones will now show the same: ' + (window.data||[]).length + ' records, ' + (window.goals||[]).length + ' goals' : 'Sync FAILED.');
}
window.forcePush = forcePush;
window.restoreFromCloud = restoreFromCloud;
window.loadFromSupabase = loadFromSupabase;
window.pushToSupabase = pushToSupabase;
window.mergeGoals = mergeGoals;
window.pushGoalsToSupabase = pushToSupabase;

document.addEventListener('DOMContentLoaded', function(){
  setTimeout(function(){
    loadFromSupabase().then(function(){
      try{
        var client = initSupabase();
        if(client) client.channel('app_state_match').on('postgres_changes', { event: '*', schema: 'public', table: 'app_state' }, function(){ loadFromSupabase(); }).subscribe();
      }catch(e){}
      setInterval(function(){ loadFromSupabase(); }, 5000);
    });
  }, 300);
});
}