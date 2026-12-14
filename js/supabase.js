// js/supabase.js - only Supabase, no app logic
let sb = null;
function getSupabase(){
  if(sb) return sb;
  const cfg = window.APP_CONFIG || {};
  if(!cfg.supabaseUrl || !cfg.supabaseKey){
    console.error('Supabase key missing - check Vercel Env Vars');
    return null;
  }
  sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  return sb;
}

async function pushToSupabase(){
  const client = getSupabase();
  if(!client) return alert('Supabase not configured. Check Vercel Env Vars.');
  const acc = JSON.parse(localStorage.getItem('savingsAccounts') || '[]');
  const state = {
    personShots: JSON.parse(localStorage.getItem('savingsPersonShots') || '{}'),
    goals: JSON.parse(localStorage.getItem('savingsGoals') || '[]'),
    announcements: localStorage.getItem('announceText') || '',
    meetingDate: localStorage.getItem('meetingDate') || '',
    auditLogs: JSON.parse(localStorage.getItem('auditLogs') || '[]'),
    adminPass: localStorage.getItem('adminPass') || '1234'
  };
  const up = await client.from('app_state').upsert({id:1, data: state});
  if(up.error) return alert('app_state FAILED: ' + up.error.message);
  let ok = 0, failed = 0, firstError = '';
  for(const r of acc){
    const res = await client.from('savings_records').insert({
      name: r.name, phone: r.phone, amount: r.amount,
      date: r.date, photo: '', ref: r.ref, status: 'verified'
    });
    if(res.error){ failed++; if(!firstError) firstError = res.error.message; }
    else ok++;
  }
  alert('DONE! app_state OK. Records OK: ' + ok + ' Failed: ' + failed + (firstError ? ' - ' + firstError : ''));
}
window.forcePushToSupabase = pushToSupabase;