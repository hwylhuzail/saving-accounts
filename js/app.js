const ADMIN_PIN = "1234";
let sb = null, members=[], savings=[], goals=[], anns=[];
let role = sessionStorage.getItem('role') || '';
let myId = sessionStorage.getItem('myId') || '';

function status(t){ document.getElementById('status').textContent = t; }
function showAdminLogin(){ document.getElementById('adminLogin').classList.remove('hidden'); }

function loginAdmin(){
  if(document.getElementById('adminPin').value === ADMIN_PIN){
    role='admin'; sessionStorage.setItem('role','admin'); applyRole(); status('Welcome');
  } else alert('Wrong PIN');
}
function loginMember(){
  const id = document.getElementById('memberLoginSelect').value;
  if(!id) return alert('Select your name');
  role='member'; myId=id; sessionStorage.setItem('role','member'); sessionStorage.setItem('myId',id);
  applyRole();
}
function logout(){ role=''; myId=''; sessionStorage.clear(); applyRole(); }
function applyRole(){
  const isAdmin = role==='admin', isMember = role==='member';
  document.getElementById('loginCard').classList.toggle('hidden', isAdmin||isMember);
  document.getElementById('logoutBtn').classList.toggle('hidden', !(isAdmin||isMember));
  document.getElementById('adminArea').classList.toggle('hidden', !isAdmin);
  document.getElementById('memberTitle').textContent = isMember ? 'My Total' : 'Members & Totals';
  render();
}

async function init(){
  if(!window.APP_CONFIG || !window.APP_CONFIG.supabaseUrl || !window.APP_CONFIG.supabaseUrl.includes('http')){
    status('Please refresh the page.'); return;
  }
  try{
    sb = window.supabase.createClient(window.APP_CONFIG.supabaseUrl, window.APP_CONFIG.supabaseKey);
    await loadAll();
  }catch(e){ status('Please refresh the page.'); }
}
async function loadAll(){
  status('Loading...');
  const m = await sb.from('members').select('*').order('created_at');
  const s = await sb.from('savings').select('*').order('created_at',{ascending:false});
  const g = await sb.from('goals').select('*').order('created_at');
  const a = await sb.from('announcements').select('*').order('created_at',{ascending:false});
  if(m.error){ status('Please refresh the page.'); return; }
  members=m.data||[]; savings=s.data||[]; goals=g.data||[]; anns=a.data||[];
  document.getElementById('memberLoginSelect').innerHTML = members.map(x=>`<option value="${x.id}">${x.name}</option>`).join('') || '<option value="">No members yet</option>';
  applyRole();
  status(role==='admin' ? 'Welcome' : role==='member' ? 'Welcome, '+memberName(myId) : 'Please login above');
}
function memberName(id){ const m=members.find(x=>x.id===id); return m?m.name:'Unknown'; }
function memberTotal(id){ return savings.filter(x=>x.member_id===id).reduce((t,x)=>t+(x.type==='withdraw'?-Number(x.amount):Number(x.amount)),0); }
function visibleMembers(){ return role==='member' ? members.filter(m=>m.id===myId) : members; }
function visibleSavings(){ return role==='member' ? savings.filter(s=>s.member_id===myId) : savings; }
function visibleGoals(){ return role==='member' ? goals.filter(g=>g.member_id===myId) : goals; }

function render(){
  if(!members) return;
  const opts = members.map(m=>`<option value="${m.id}">${m.name}</option>`).join('');
  const sm=document.getElementById('sMember'); if(sm) sm.innerHTML=opts||'<option>No members</option>';
  const gm=document.getElementById('gMember'); if(gm) gm.innerHTML=opts||'<option>No members</option>';
  document.getElementById('memberList').innerHTML = visibleMembers().map(m=>`
    <div class="member"><div><b>${m.name}</b><div class="muted">${role==='admin'?m.phone||'':''} • Total: UGX ${memberTotal(m.id).toLocaleString()}</div></div>
    ${role==='admin'?`<button class="sec" style="width:auto" onclick="deleteMember('${m.id}')">Delete</button>`:''}</div>`).join('') || 'No data yet.';
  document.getElementById('goalList').innerHTML = visibleGoals().map(g=>{
    const saved=Math.max(0,memberTotal(g.member_id)); const pct=g.target>0?Math.min(100,Math.round(saved/Number(g.target)*100)):0;
    return `<div class="goal"><b>${g.icon||'🎯'} ${g.title}</b> — ${role==='member'?'You':memberName(g.member_id)}
    <div class="muted">Saved: UGX ${saved.toLocaleString()} / Target: UGX ${Number(g.target).toLocaleString()} • ${g.deadline||''}</div>
    <div class="bar"><div class="fill" style="width:${pct}%"></div></div><div class="muted">${pct}%</div>
    ${role==='admin'?`<button class="sec" onclick="deleteGoal('${g.id}')">Delete Goal</button>`:''}</div>`;
  }).join('') || 'No goals yet.';
  document.getElementById('annList').innerHTML = anns.map(a=>`<div style="border-top:1px solid #e2e8f0;padding:8px 0"><b>${a.title||''}</b><div>${a.message||''}</div><div class="muted">${a.meeting_date||''}</div>${role==='admin'?`<button class="sec" onclick="deleteAnn('${a.id}')">Delete</button>`:''}</div>`).join('') || 'No announcements.';
  const grouped={};
  visibleSavings().slice(0,100).forEach(s=>{ if(!grouped[s.member_id]) grouped[s.member_id]=[]; grouped[s.member_id].push(s); });
  document.getElementById('saveList').innerHTML = Object.keys(grouped).map(mid=>{
    const list=grouped[mid];
    return `<div class="person-block"><b>${role==='member'?'You':memberName(mid)}</b> • Total: UGX ${memberTotal(mid).toLocaleString()}
    <div class="scroll-row">${list.map(s=>`
      <div class="receipt-card"><b>${s.type} • UGX ${Number(s.amount).toLocaleString()}</b>
      <div class="muted">${s.note||''} • ${new Date(s.created_at).toLocaleString()}</div>
      ${s.receipt_url?`<img class="receipt" src="${s.receipt_url}">`:`<div class="muted">No receipt</div>`}
      ${role==='admin'?`<button class="sec" onclick="deleteSaving('${s.id}')">Delete</button>`:''}</div>`).join('')}
    </div></div>`;
  }).join('') || 'No savings yet.';
}
async function addMember(){
  const name=document.getElementById('mName').value.trim(); const phone=document.getElementById('mPhone').value.trim();
  if(!name) return alert('Enter name');
  const {error}=await sb.from('members').insert({name,phone}); if(error) return alert('Could not save. Try again.');
  document.getElementById('mName').value=''; document.getElementById('mPhone').value=''; await loadAll();
}
async function addSaving(){
  const member_id=document.getElementById('sMember').value; const amount=Number(document.getElementById('sAmount').value);
  const type=document.getElementById('sType').value; const note=document.getElementById('sNote').value.trim();
  if(!member_id||!amount) return alert('Select member + amount');
  status('Saving...');
  let receipt_url=null; const file=document.getElementById('sFile').files[0];
  if(file){
    const path=Date.now()+'_'+file.name.replace(/\s+/g,'_');
    const up=await sb.storage.from('receipts').upload(path,file);
    if(up.error) return alert('Could not upload photo. Try again.');
    receipt_url=sb.storage.from('receipts').getPublicUrl(path).data.publicUrl;
  }
  const {error}=await sb.from('savings').insert({member_id,amount,type,note,receipt_url});
  if(error) return alert('Could not save. Try again.');
  document.getElementById('sAmount').value=''; document.getElementById('sNote').value=''; document.getElementById('sFile').value=''; await loadAll();
}
async function addGoal(){
  const member_id=document.getElementById('gMember').value; const title=document.getElementById('gTitle').value.trim();
  const target=Number(document.getElementById('gTarget').value); const icon=document.getElementById('gIcon').value; const deadline=document.getElementById('gDeadline').value||null;
  if(!member_id||!title||!target) return alert('Fill goal + target');
  const {error}=await sb.from('goals').insert({member_id,title,target,icon,deadline}); if(error) return alert('Could not save. Try again.');
  document.getElementById('gTitle').value=''; document.getElementById('gTarget').value=''; await loadAll();
}
async function addAnnouncement(){
  const title=document.getElementById('aTitle').value.trim(); const message=document.getElementById('aMsg').value.trim(); const meeting_date=document.getElementById('aDate').value||null;
  if(!message) return alert('Enter message');
  const {error}=await sb.from('announcements').insert({title,message,meeting_date}); if(error) return alert('Could not save. Try again.');
  document.getElementById('aTitle').value=''; document.getElementById('aMsg').value=''; await loadAll();
}
async function deleteMember(id){ if(!confirm('Delete member + all their data?')) return; await sb.from('members').delete().eq('id',id); await loadAll(); }
async function deleteSaving(id){ if(!confirm('Delete saving?')) return; await sb.from('savings').delete().eq('id',id); await loadAll(); }
async function deleteGoal(id){ if(!confirm('Delete goal?')) return; await sb.from('goals').delete().eq('id',id); await loadAll(); }
async function deleteAnn(id){ await sb.from('announcements').delete().eq('id',id); await loadAll(); }
init();