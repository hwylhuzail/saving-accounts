// js/app.js - SUPABASE ONLY. No localStorage saving.
let sb = null;
let members = [], savings = [], goals = [], anns = [];

function status(t){ document.getElementById('status').textContent = t; }

async function init(){
  if(!window.APP_CONFIG || !window.APP_CONFIG.supabaseUrl.includes('http')){
    status('ERROR: Put your Supabase URL + anon key in js/config.js'); return;
  }
  sb = window.supabase.createClient(window.APP_CONFIG.supabaseUrl, window.APP_CONFIG.supabaseKey);
  await loadAll();
}

async function loadAll(){
  status('Loading from Supabase...');
  const m = await sb.from('members').select('*').order('created_at');
  const s = await sb.from('savings').select('*').order('created_at', {ascending:false});
  const g = await sb.from('goals').select('*').order('created_at');
  const a = await sb.from('announcements').select('*').order('created_at', {ascending:false});
  if(m.error) { status('Error: '+m.error.message); return; }
  members = m.data || []; savings = s.data || []; goals = g.data || []; anns = a.data || [];
  render();
  status('Loaded • '+members.length+' members • '+savings.length+' savings • Live from Supabase');
}

function memberName(id){ const m = members.find(x=>x.id===id); return m ? m.name : 'Unknown'; }
function memberTotal(id){ return savings.filter(x=>x.member_id===id).reduce((t,x)=> t + (x.type==='withdraw' ? -Number(x.amount) : Number(x.amount)), 0); }

function render(){
  // selects
  const opts = members.map(m=>`<option value="${m.id}">${m.name}</option>`).join('');
  document.getElementById('sMember').innerHTML = opts || '<option>No members yet</option>';
  document.getElementById('gMember').innerHTML = opts || '<option>No members yet</option>';

  // members
  document.getElementById('memberList').innerHTML = members.map(m=>`
    <div class="member"><div><b>${m.name}</b><div class="muted">${m.phone||''} • Total: UGX ${memberTotal(m.id).toLocaleString()}</div></div>
    <button class="sec" style="width:auto" onclick="deleteMember('${m.id}')">Delete</button></div>`).join('') || 'No members yet. Add one above.';

  // goals
  document.getElementById('goalList').innerHTML = goals.map(g=>{
    const saved = Math.max(0, memberTotal(g.member_id));
    const pct = g.target>0 ? Math.min(100, Math.round(saved/Number(g.target)*100)) : 0;
    return `<div class="goal"><b>${g.icon||'🎯'} ${g.title}</b> — ${memberName(g.member_id)}
    <div class="muted">Saved: UGX ${saved.toLocaleString()} / Target: UGX ${Number(g.target).toLocaleString()} • ${g.deadline||''}</div>
    <div class="bar"><div class="fill" style="width:${pct}%"></div></div><div class="muted">${pct}%</div>
    <button class="sec" onclick="deleteGoal('${g.id}')">Delete Goal</button></div>`;
  }).join('') || 'No goals yet.';

  // announcements
  document.getElementById('annList').innerHTML = anns.map(a=>`<div style="border-top:1px solid #e2e8f0;padding:8px 0"><b>${a.title||''}</b><div>${a.message||''}</div><div class="muted">${a.meeting_date||''}</div><button class="sec" onclick="deleteAnn('${a.id}')">Delete</button></div>`).join('');

  // savings
  document.getElementById('saveList').innerHTML = savings.slice(0,50).map(s=>`
    <div class="member"><div><b>${memberName(s.member_id)}</b> • ${s.type} • UGX ${Number(s.amount).toLocaleString()}
    <div class="muted">${s.note||''} • ${new Date(s.created_at).toLocaleString()}</div>
    ${s.receipt_url ? `<img class="receipt" src="${s.receipt_url}">` : ''}
    </div><button class="sec" style="width:auto" onclick="deleteSaving('${s.id}')">Delete</button></div>`).join('') || 'No savings yet.';
}

async function addMember(){
  const name = document.getElementById('mName').value.trim();
  const phone = document.getElementById('mPhone').value.trim();
  if(!name) return alert('Enter name');
  const {error} = await sb.from('members').insert({name, phone});
  if(error) return alert(error.message);
  document.getElementById('mName').value=''; document.getElementById('mPhone').value='';
  await loadAll();
}

async function addSaving(){
  const member_id = document.getElementById('sMember').value;
  const amount = Number(document.getElementById('sAmount').value);
  const type = document.getElementById('sType').value;
  const note = document.getElementById('sNote').value.trim();
  if(!member_id || !amount) return alert('Select member and enter amount');
  status('Uploading receipt + saving...');
  let receipt_url = null;
  const file = document.getElementById('sFile').files[0];
  if(file){
    const path = Date.now() + '_' + file.name.replace(/\s+/g,'_');
    const up = await sb.storage.from('receipts').upload(path, file);
    if(up.error) return alert('Upload failed: '+up.error.message);
    const pub = sb.storage.from('receipts').getPublicUrl(path);
    receipt_url = pub.data.publicUrl;
  }
  const {error} = await sb.from('savings').insert({member_id, amount, type, note, receipt_url});
  if(error) return alert(error.message);
  document.getElementById('sAmount').value=''; document.getElementById('sNote').value=''; document.getElementById('sFile').value='';
  await loadAll();
}

async function addGoal(){
  const member_id = document.getElementById('gMember').value;
  const title = document.getElementById('gTitle').value.trim();
  const target = Number(document.getElementById('gTarget').value);
  const icon = document.getElementById('gIcon').value;
  const deadline = document.getElementById('gDeadline').value || null;
  if(!member_id || !title || !target) return alert('Fill goal title + target');
  const {error} = await sb.from('goals').insert({member_id, title, target, icon, deadline});
  if(error) return alert(error.message);
  document.getElementById('gTitle').value=''; document.getElementById('gTarget').value='';
  await loadAll();
}

async function addAnnouncement(){
  const title = document.getElementById('aTitle').value.trim();
  const message = document.getElementById('aMsg').value.trim();
  const meeting_date = document.getElementById('aDate').value || null;
  if(!message) return alert('Enter message');
  const {error} = await sb.from('announcements').insert({title, message, meeting_date});
  if(error) return alert(error.message);
  document.getElementById('aTitle').value=''; document.getElementById('aMsg').value='';
  await loadAll();
}

async function deleteMember(id){ if(!confirm('Delete this member + all their savings/goals?')) return; await sb.from('members').delete().eq('id', id); await loadAll(); }
async function deleteSaving(id){ if(!confirm('Delete this saving?')) return; await sb.from('savings').delete().eq('id', id); await loadAll(); }
async function deleteGoal(id){ if(!confirm('Delete goal?')) return; await sb.from('goals').delete().eq('id', id); await loadAll(); }
async function deleteAnn(id){ await sb.from('announcements').delete().eq('id', id); await loadAll(); }

init();