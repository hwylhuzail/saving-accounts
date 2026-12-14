// js/supabase.js - ONLY Supabase. No app logic here.
let sbClient = null;
function getSupabase(){
  if(sbClient) return sbClient;
  const cfg = window.APP_CONFIG || {};
  if(!cfg.supabaseUrl || !cfg.supabaseKey){
    alert('Supabase not configured. Set SUPABASE_URL + SUPABASE_KEY in Vercel Env Vars, then Redeploy.');
    return null;
  }
  sbClient = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  return sbClient;
}
async function pushToSupabase(){
  const client = getSupabase();
  if(!client) return;
  let acc = [];
  try{ acc = JSON.parse(localStorage.getItem('savingsAccounts') || '[]'); }catch(e){ acc = []; }
  alert('Found in this phone: ' + acc.length + ' records. Pushing now, do not close.');
  const state = {
    personShots: JSON.parse(localStorage.getItem('savingsPersonShots') || '{}'),
    goals: JSON.parse(localStorage.getItem('savingsGoals') || '[]'),
    announcements: localStorage.getItem('announceText') || '',
    meetingDate: localStorage.getItem('meetingDate') || '',
    auditLogs: JSON.parse(localStorage.getItem('auditLogs') || '[]'),
    adminPass: localStorage.getItem('adminPass') || '1234'
  };
  const up = await client.from('app_state').upsert({id:1, data: state, updated_at: new Date().toISOString()});
  if(up.error) return alert('app_state FAILED: ' + up.error.message);
  alert('app_state OK! Now pushing ' + acc.length + ' records...');
  let ok = 0, failed = 0, firstError = '';
  for(const r of acc){
    const res = await client.from('savings_records').insert({name:r.name, phone:r.phone, amount:r.amount, date:r.date, photo:'', ref:r.ref, status:'verified'});
    if(res.error){ failed++; if(!firstError) firstError = res.error.message; }
    else ok++;
  }
  alert('DONE! app_state OK. Records OK: ' + ok + ' Failed: ' + failed + (firstError ? ' - ' + firstError : ''));
}
window.forcePushToSupabase = pushToSupabase;
document.addEventListener('DOMContentLoaded', function(){
  const btn = document.getElementById('forcePushBtn');
  if(btn) btn.addEventListener('click', pushToSupabase);
});