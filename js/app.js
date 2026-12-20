// js/app.js - ONLY app logic. No Supabase key here. No forcePush here.
// Data lives in localStorage. Supabase push lives in js/supabase.js.

let data = [];
let personShots = {};
let goals = [];
let announcements = '';
let meetingDate = '';
let auditLogs = [];
let adminPass = '1234';
let isAdmin = false;
let editingIndex = -1;
let chartObj = null;
let currentGoalPerson = '';

function safeParse(v, fallback){
  try{ const p = JSON.parse(v); return p == null ? fallback : p; }catch(e){ return fallback; }
}
function loadAll(){
  data = safeParse(localStorage.getItem('savingsAccounts'), []);
  personShots = safeParse(localStorage.getItem('savingsPersonShots'), {});
  goals = safeParse(localStorage.getItem('savingsGoals'), []);
  auditLogs = safeParse(localStorage.getItem('auditLogs'), []);
  announcements = localStorage.getItem('announceText') || 'Please always ask for a receipt photo after saving. Your screenshot is your proof. If your total looks wrong, tell Admin immediately.';
  meetingDate = localStorage.getItem('meetingDate') || '';
  adminPass = localStorage.getItem('adminPass') || '1234';
}
function saveLocal(){
  localStorage.setItem('savingsAccounts', JSON.stringify(data));
  localStorage.setItem('savingsPersonShots', JSON.stringify(personShots));
  localStorage.setItem('savingsGoals', JSON.stringify(goals));
  localStorage.setItem('auditLogs', JSON.stringify(auditLogs));
  localStorage.setItem('announceText', announcements);
  localStorage.setItem('meetingDate', meetingDate);
  localStorage.setItem('adminPass', adminPass);
}
async function saveAll(){ saveLocal(); }

// === NEW: BADGES + MEMBER IDS + ECO - calculated only, never overwrites saved data ===
function getMemberIds(){
  const ids = {};
  let n = 0;
  data.forEach(function(r){
    if(r && r.name && !ids[r.name]){
      n++;
      ids[r.name] = 'NS-' + String(n).padStart(3,'0');
    }
  });
  return ids;
}
function getBadge(rank, total){
  if(rank === 0) return 'GOLD';
  if(rank === 1) return 'SILVER';
  return 'BRONZE';
}
function getEco(total){
  if(total >= 50000) return 'Sprout';
  if(total >= 20000) return 'Seedling';
  return 'Seedling';
}
function getBadgeColor(badge){
  if(badge === 'GOLD') return '#f59e0b';
  if(badge === 'SILVER') return '#94a3b8';
  return '#d97706';
}

// === NEW: PER-PERSON GOALS + REAL SVG ICONS ===
const GOAL_ICONS = {
  house: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-6h6v6"/></svg>',
  boda: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M5.5 17.5L9 9h5l3 8.5M9 9L12 3h3l-1 6"/></svg>',
  school: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3L1 8l11 5 11-5-11-5z"/><path d="M6 10v6c0 1.5 2.7 3 6 3s6-1.5 6-3v-6"/><path d="M22 8v6"/></svg>',
  business: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="14" rx="1"/><path d="M3 11h18M7 21v-6h10v6M7 7V3h10v4"/></svg>',
  land: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18M6 20V8l6-4 6 4v12"/><path d="M10 20v-6h4v6"/></svg>',
  phone: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></svg>',
  fees: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18H6z"/><path d="M9 7h6M9 11h6M9 15h3"/></svg>',
  wedding: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/></svg>',
  target: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>',
  money: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/></svg>'
};
function escName(s){ return String(s||'').replace(/'/g,"\\'"); }
function getPersonTotal(name){
  return data.reduce(function(sum,r){ return sum + (r && r.name===name ? (Number(r.amount)||0) : 0); }, 0);
}
function getGoalForPerson(name){
  return goals.find(function(g){ return g && g.person === name; }) || null;
}
function getGroupGoal(){
  return goals.find(function(g){ return g && !g.person; }) || null;
}
function goalIconSVG(icon){ return GOAL_ICONS[icon] || GOAL_ICONS.target; }
function renderPersonGoalHTML(name){
  const g = getGoalForPerson(name);
  const saved = getPersonTotal(name);
  if(!g){
    return '<div style="margin-top:8px;background:#f1f5f9;padding:8px;border-radius:10px"><small>🎯 No personal goal yet</small><br>' + (isAdmin ? '<button type="button" class="btn-blue" onclick="openPersonGoalModal(\''+escName(name)+'\')">+ Add Goal</button>' : '<small>Ask Admin to add your goal</small>') + '</div>';
  }
  const pct = g.target > 0 ? Math.min(100, Math.round(saved / g.target * 100)) : 0;
  const left = Math.max(0, Number(g.target||0) - saved);
  return '<div style="margin-top:8px;background:#ecfdf5;border:1px solid #bbf7d0;padding:10px;border-radius:12px">'
    + '<div style="display:flex;gap:8px;align-items:center;color:#065f46"><span style="display:flex">'+goalIconSVG(g.icon)+'</span><div style="flex:1"><b>'+(g.title||'Goal')+'</b><br><small>'+fmt(saved)+' / '+fmt(g.target)+' • '+pct+'% • Left: '+fmt(left)+(g.deadline ? ' • By: '+g.deadline : '')+'</small>'
    + '<div style="height:8px;background:#d1fae5;border-radius:99px;margin-top:6px;overflow:hidden"><div style="height:100%;width:'+pct+'%;background:#16a34a;border-radius:99px"></div></div></div></div>'
    + (isAdmin ? '<div style="margin-top:6px"><button type="button" class="btn-blue" onclick="openPersonGoalModal(\''+escName(name)+'\')">Edit Goal</button> <button type="button" class="btn-red" onclick="deletePersonGoal(\''+escName(name)+'\')">Delete Goal</button></div>' : '') + '</div>';
}
function openPersonGoalModal(name){
  if(!isAdmin) return alert('Admin only');
  currentGoalPerson = name;
  const g = getGoalForPerson(name);
  const t = document.getElementById('personGoalTitle'); if(t) t.value = g ? g.title : '';
  const tg = document.getElementById('personGoalTarget'); if(tg) tg.value = g ? g.target : '';
  const ic = document.getElementById('personGoalIcon'); if(ic) ic.value = g ? g.icon : 'target';
  const dl = document.getElementById('personGoalDeadline'); if(dl) dl.value = g ? (g.deadline||'') : '';
  const nm = document.getElementById('personGoalName'); if(nm) nm.innerText = name;
  const m = document.getElementById('personGoalModal'); if(m) m.classList.remove('hidden');
}
function closePersonGoalModal(){ const m = document.getElementById('personGoalModal'); if(m) m.classList.add('hidden'); }
function savePersonGoal(){
  if(!isAdmin) return alert('Admin only');
  const title = (document.getElementById('personGoalTitle').value || '').trim();
  const target = Number(document.getElementById('personGoalTarget').value || 0);
  const icon = document.getElementById('personGoalIcon').value || 'target';
  const deadline = document.getElementById('personGoalDeadline').value || '';
  if(!currentGoalPerson) return alert('No person selected');
  if(!title) return alert('Type goal title');
  if(!target || target < 1000) return alert('Target must be 1,000+ UGX');
  const existing = getGoalForPerson(currentGoalPerson);
  if(existing){ existing.title=title; existing.target=target; existing.icon=icon; existing.deadline=deadline; }
  else { goals.push({person: currentGoalPerson, title: title, target: target, icon: icon, deadline: deadline}); }
  saveAll(); closePersonGoalModal(); show();
  alert('Goal saved for ' + currentGoalPerson);
}
function deletePersonGoal(name){
  if(!isAdmin) return alert('Admin only');
  if(!confirm('Delete goal for ' + name + '? Savings will NOT be deleted.')) return;
  goals = goals.filter(function(g){ return !(g && g.person === name); });
  saveAll(); show();
}

// === NAV ===
function toggleMenu(){
  const m = document.getElementById('sideMenu');
  const o = document.getElementById('menuOverlay');
  if(!m) return;
  const open = m.classList.contains('open');
  if(open){ m.classList.remove('open'); if(o) o.classList.remove('show'); }
  else { m.classList.add('open'); if(o) o.classList.add('show'); }
}
function goTo(sec){
  ['dashboard','add','members','records','downloads','about'].forEach(function(s){
    const e = document.getElementById('sec-'+s);
    if(e) e.classList.add('hidden');
  });
  const target = document.getElementById('sec-'+sec);
  if(target) target.classList.remove('hidden');
  const menu = document.getElementById('sideMenu');
  if(menu) menu.classList.remove('open');
  const ov = document.getElementById('menuOverlay');
  if(ov) ov.classList.remove('show');
  window.scrollTo({top:0, behavior:'smooth'});
  show();
}
function toggleDark(){ document.body.classList.toggle('dark'); }
function logout(){
  isAdmin = false;
  const main = document.getElementById('main');
  const login = document.getElementById('loginScreen');
  if(main) main.classList.add('hidden');
  if(login) login.classList.remove('hidden');
  const badge = document.getElementById('modeBadge');
  if(badge) badge.innerText = 'MEMBER MODE';
  show();
}
function enterAsMember(){
  isAdmin = false;
  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('main').classList.remove('hidden');
  const badge = document.getElementById('modeBadge');
  if(badge) badge.innerText = 'MEMBER MODE';
  goTo('dashboard');
}
function login(){
  const v = (document.getElementById('passInput').value || '').trim();
  if(v === adminPass){
    isAdmin = true;
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('main').classList.remove('hidden');
    const badge = document.getElementById('modeBadge');
    if(badge) badge.innerText = 'ADMIN MODE';
    const addBtn = document.getElementById('addMemberBtn');
    if(addBtn) addBtn.classList.remove('hidden');
    const af = document.getElementById('announceForm');
    if(af) af.classList.remove('hidden');
    alert('Welcome Admin');
    goTo('dashboard');
  } else {
    alert('Wrong password');
  }
}
function changeAdminPass(){
  if(!isAdmin) return alert('Admin only');
  const np = (document.getElementById('newPassInput').value || '').trim();
  if(!np) return alert('Type new password');
  adminPass = np;
  saveAll();
  alert('Password changed');
}
// === ADD / EDIT ===
function openAddForm(){
  if(!isAdmin){ alert('Admin only. Login as Admin first to add savings.'); return; }
  goTo('add');
  editingIndex = -1;
  const ft = document.getElementById('formTitle'); if(ft) ft.innerText = 'Add New Saving';
  const sb = document.getElementById('saveBtn'); if(sb) sb.innerText = 'Save Record';
  const cb = document.getElementById('cancelEditBtn'); if(cb) cb.classList.add('hidden');
  ['name','phone','amount'].forEach(function(id){ const el = document.getElementById(id); if(el) el.value = ''; });
  const d = document.getElementById('date'); if(d) d.valueAsDate = new Date();
  const p = document.getElementById('photo'); if(p) p.value = '';
  setTimeout(function(){ const n = document.getElementById('name'); if(n) n.focus(); }, 200);
}
function addMoneyToPerson(name, phone){
  openAddForm();
  setTimeout(function(){
    if(document.getElementById('name')) document.getElementById('name').value = name || '';
    if(document.getElementById('phone')) document.getElementById('phone').value = phone || '';
    const ft = document.getElementById('formTitle'); if(ft) ft.innerText = 'Add Money to: ' + name;
    const sb = document.getElementById('saveBtn'); if(sb) sb.innerText = 'Add Money to ' + name;
  }, 100);
}
function cancelEdit(){
  editingIndex = -1;
  const ft = document.getElementById('formTitle'); if(ft) ft.innerText = 'Add New Saving';
  const sb = document.getElementById('saveBtn'); if(sb) sb.innerText = 'Save Record';
  const cb = document.getElementById('cancelEditBtn'); if(cb) cb.classList.add('hidden');
  ['name','phone','amount'].forEach(function(id){ const el = document.getElementById(id); if(el) el.value = ''; });
}
function readPhotoFile(file){
  return new Promise(function(resolve){
    if(!file){ resolve(''); return; }
    const reader = new FileReader();
    reader.onload = function(){
      const img = new Image();
      img.onload = function(){
        const maxW = 800;
        let w = img.width, h = img.height;
        if(w > maxW){ h = Math.round(h * maxW / w); w = maxW; }
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', 0.6));
      };
      img.onerror = function(){ resolve(reader.result || ''); };
      img.src = reader.result;
    };
    reader.onerror = function(){ resolve(''); };
    reader.readAsDataURL(file);
  });
}
async function saveRecord(){
  if(!isAdmin) return alert('Admin only');
  const name = (document.getElementById('name').value || '').trim();
  const phone = (document.getElementById('phone').value || '').trim();
  const amount = Number(document.getElementById('amount').value || 0);
  const dateVal = document.getElementById('date').value || new Date().toISOString().slice(0,10);
  if(!name) return alert('Type Full Name');
  if(!phone) return alert('Type Phone Number');
  if(!amount || amount < 1000) return alert('Minimum is 1,000 UGX');
  const file = document.getElementById('photo').files[0];
  let photo = '';
  if(file) photo = await readPhotoFile(file);
  else if(editingIndex >= 0) photo = data[editingIndex].photo || '';
  if(editingIndex >= 0){
    const old = data[editingIndex];
    data[editingIndex] = {name, phone, amount, date: dateVal, photo, ref: old.ref || ('REF-' + Date.now())};
    auditLogs.push({action:'Edited', name, amount, date: new Date().toISOString()});
  } else {
    data.push({name, phone, amount, date: dateVal, photo, ref: 'REF-' + Date.now() + '-' + Math.floor(Math.random()*1000)});
    auditLogs.push({action:'Added', name, amount, date: new Date().toISOString()});
  }
  await saveAll();
  cancelEdit();
  show();
  alert('Saved: ' + name + ' - ' + amount.toLocaleString() + ' UGX');
  goTo('dashboard');
}
function editRecord(idx){
  if(!isAdmin) return alert('Admin only');
  editingIndex = idx;
  const r = data[idx];
  if(!r) return;
  goTo('add');
  document.getElementById('name').value = r.name || '';
  document.getElementById('phone').value = r.phone || '';
  document.getElementById('amount').value = r.amount || '';
  document.getElementById('date').value = r.date || '';
  const ft = document.getElementById('formTitle'); if(ft) ft.innerText = 'Edit Saving';
  const sb = document.getElementById('saveBtn'); if(sb) sb.innerText = 'Update Record';
  const cb = document.getElementById('cancelEditBtn'); if(cb) cb.classList.remove('hidden');
}
function deleteRecord(idx){
  if(!isAdmin) return alert('Admin only');
  if(!confirm('Delete this record?')) return;
  const r = data[idx];
  auditLogs.push({action:'Deleted', name: r ? r.name : '', amount: r ? r.amount : 0, date: new Date().toISOString()});
  data.splice(idx, 1);
  saveAll();
  show();
}
function registerMember(){
  if(!isAdmin) return alert('Admin only');
  const n = (document.getElementById('newMemberName').value || '').trim();
  const p = (document.getElementById('newMemberPhone').value || '').trim();
  if(!n || !p) return alert('Type name and phone');
  data.push({name:n, phone:p, amount:0, date: new Date().toISOString().slice(0,10), photo:'', ref:'MEMBER-' + Date.now()});
  saveAll();
  document.getElementById('newMemberName').value = '';
  document.getElementById('newMemberPhone').value = '';
  show();
  alert('Member registered: ' + n);
}
function deleteMember(name){
  if(!isAdmin) return alert('Admin only');
  if(!confirm('Delete ALL records for ' + name + '?')) return;
  data = data.filter(function(r){ return r.name !== name; });
  goals = goals.filter(function(g){ return !(g && g.person === name); });
  delete personShots[name];
  saveAll();
  show();
}

// === GOALS / ANNOUNCE ===
function saveGoal(){
  if(!isAdmin) return alert('Admin only');
  const target = Number(document.getElementById('goalTarget').value || 0);
  const title = (document.getElementById('newGoalTitle').value || 'Group Savings Goal').trim();
  if(!target) return alert('Type target');
  // UPDATED: keep per-person goals, only replace group goal
  goals = goals.filter(function(g){ return g && g.person; });
  goals.push({title: title, target: target});
  saveAll();
  show();
}
function saveAnnouncement(){
  if(!isAdmin) return alert('Admin only');
  const a = document.getElementById('announceInput').value || '';
  const m = document.getElementById('meetingInput').value || '';
  if(a) announcements = a;
  if(m) meetingDate = m;
  saveAll();
  show();
  alert('Saved');
}
// === DISPLAY ===
function fmt(n){ return (Number(n) || 0).toLocaleString() + ' UGX'; }
function filteredRecords(){
  let list = data.slice();
  const df = document.getElementById('dateFilter') ? document.getElementById('dateFilter').value : 'all';
  const minA = document.getElementById('minAmount') ? Number(document.getElementById('minAmount').value || 0) : 0;
  const q = document.getElementById('search2') ? (document.getElementById('search2').value || '').toLowerCase() : '';
  const now = new Date();
  if(df === 'week'){
    const start = new Date(now); start.setDate(now.getDate() - 7);
    list = list.filter(function(r){ return new Date(r.date) >= start; });
  }
  if(df === 'month'){
    list = list.filter(function(r){ const d = new Date(r.date); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); });
  }
  if(df === 'lastmonth'){
    const lm = new Date(now.getFullYear(), now.getMonth()-1, 1);    const end = new Date(now.getFullYear(), now.getMonth(), 1);
    list = list.filter(function(r){ const d = new Date(r.date); return d >= lm && d < end; });
  }
  if(minA) list = list.filter(function(r){ return Number(r.amount) >= minA; });
  if(q) list = list.filter(function(r){ return (r.name||'').toLowerCase().includes(q) || String(r.phone||'').includes(q) || String(r.ref||'').toLowerCase().includes(q); });
  return list;
}
function show(){
  try{
    const per = {};
    let grand = 0;
    const todayStr = new Date().toISOString().slice(0,10);
    let today = 0, week = 0, month = 0, year = 0;
    const now = new Date();
    const weekStart = new Date(now); weekStart.setDate(now.getDate() - 7);
    data.forEach(function(r){
      if(!r) return;
      const a = Number(r.amount) || 0;
      grand += a;
      if(r.name){
        if(!per[r.name]) per[r.name] = {total:0, phone:r.phone||'', count:0};
        per[r.name].total += a; per[r.name].phone = r.phone||''; per[r.name].count++;
      }
      if(r.date === todayStr) today += a;
      const d = new Date(r.date);
      if(d >= weekStart) week += a;
      if(d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) month += a;
      if(d.getFullYear() === now.getFullYear()) year += a;
    });
    const names = Object.keys(per);
    const ids = getMemberIds();
    const setText = function(id, txt){ const el = document.getElementById(id); if(el) el.innerText = txt; };
    setText('grandTotal', fmt(grand));
    setText('memberCount', names.length + ' Members • ' + data.length + ' Deposits');
    setText('statMembers', names.length);
    setText('statDeposits', data.length);
    setText('statShots', Object.keys(personShots).length);
    setText('statToday', fmt(today));
    setText('statWeek', fmt(week));
    setText('statMonth', fmt(month));
    setText('statYear', fmt(year));
    setText('statAvg', names.length ? fmt(Math.round(grand / names.length)) : '0 UGX');
    let topName = '—', topVal = 0;
    names.forEach(function(n){ if(per[n].total > topVal){ topVal = per[n].total; topName = n; } });
    setText('statTop', topName);
    setText('announceText', announcements);
    setText('meetingText', meetingDate || 'Not set');
    setText('landingTotal', fmt(grand));
    setText('landingMembers', names.length);
    setText('landingToday', fmt(today));
    setText('landingMeetingText', meetingDate || 'Not set yet');
    const groupGoal = getGroupGoal();
    if(groupGoal){
      const pct = Math.min(100, Math.round(grand / groupGoal.target * 100));
      const gb = document.getElementById('goalBar'); if(gb) gb.style.width = pct + '%';
      const lb = document.getElementById('landingGoalBar'); if(lb) lb.style.width = pct + '%';
      setText('goalText', groupGoal.title + ': ' + fmt(grand) + ' / ' + fmt(groupGoal.target) + ' (' + pct + '%)');
      setText('landingGoalText', groupGoal.title + ': ' + fmt(grand) + ' / ' + fmt(groupGoal.target) + ' (' + pct + '%)');
      const gl = document.getElementById('goalsList'); if(gl) gl.innerHTML = '<p>' + groupGoal.title + ' — ' + fmt(groupGoal.target) + '</p>';
    } else if(goals[0] && !goals[0].person){
      const pct = Math.min(100, Math.round(grand / goals[0].target * 100));
      const gb = document.getElementById('goalBar'); if(gb) gb.style.width = pct + '%';
      const lb = document.getElementById('landingGoalBar'); if(lb) lb.style.width = pct + '%';
      setText('goalText', goals[0].title + ': ' + fmt(grand) + ' / ' + fmt(goals[0].target) + ' (' + pct + '%)');
      setText('landingGoalText', goals[0].title + ': ' + fmt(grand) + ' / ' + fmt(goals[0].target) + ' (' + pct + '%)');
      const gl = document.getElementById('goalsList'); if(gl) gl.innerHTML = '<p>' + goals[0].title + ' — ' + fmt(goals[0].target) + '</p>';
    }
    if(meetingDate){
      const diff = Math.ceil((new Date(meetingDate) - new Date()) / (1000*60*60*24));
      setText('landingCountdown', diff >= 0 ? diff + ' days to meeting' : 'Meeting day passed');
      const ap = document.getElementById('landingAnnouncePreview'); if(ap) ap.innerText = announcements;
    }
    const sorted = names.sort(function(a,b){ return per[b].total - per[a].total; });
    // UPDATED: Per-person cards now show ID + Badge + Eco + Per-person Goal with SVG
    const perHtml = sorted.map(function(n, i){
      const p = per[n];
      const badge = getBadge(i, p.total);
      const eco = getEco(p.total);
      const color = getBadgeColor(badge);
      return '<div class="card" style="margin:6px 0"><b style="cursor:pointer" onclick="showProfile(\'' + n.replace(/'/g,"\\'") + '\')">' + n + ' - ' + badge + ' | Eco: ' + eco + '</b> • ' + (p.phone||'') + '<br><small>' + (ids[n]||'') + ' | ' + fmt(p.total) + ' • ' + p.count + ' deposits</small>' + renderPersonGoalHTML(n) + '<br><button type="button" class="btn-green" onclick="addMoneyToPerson(\'' + n.replace(/'/g,"\\'") + '\',\'' + (p.phone||'') + '\')">Add Money</button> ' + (isAdmin ? '<button type="button" class="btn-red" onclick="deleteMember(\'' + n.replace(/'/g,"\\'") + '\')">Delete Member</button>' : '') + '</div>';
    }).join('') || '<p class="center-note">No members yet.</p>';
    const pp = document.getElementById('perPerson'); if(pp) pp.innerHTML = perHtml;
    const pp2 = document.getElementById('perPerson2'); if(pp2) pp2.innerHTML = perHtml;
    // NEW: Top Savers with rank circle + badge + Eco + progress bar like screenshot
    const lbEl = document.getElementById('leaderboard');
    if(lbEl) lbEl.innerHTML = sorted.map(function(n,i){
      const badge = getBadge(i, per[n].total);
      const eco = getEco(per[n].total);
      const color = getBadgeColor(badge);
      return '<div style="display:flex;align-items:center;gap:10px;padding:10px;background:#0f3d2e;border-radius:12px;margin:6px 0;color:#fff">'
        + '<span style="width:32px;height:32px;border-radius:50%;background:' + color + ';color:#fff;display:flex;align-items:center;justify-content:center;font-weight:bold">' + (i+1) + '</span>'
        + '<div style="flex:1"><b>' + n + ' - ' + badge + ' | Eco: ' + eco + '</b><br><small>' + (ids[n]||'') + ' | ' + fmt(per[n].total) + '</small>'
        + '<div style="height:6px;background:#ffffff33;border-radius:99px;margin-top:6px"><i style="display:block;height:6px;width:' + Math.min(100, Math.round(per[n].total/70000*100)) + '%;background:' + color + ';border-radius:99px"></i></div></div></div>';
    }).join('') || '<p>No savers yet.</p>';
    const top3 = document.getElementById('landingTop3');
    if(top3) top3.innerHTML = sorted.slice(0,3).map(function(n,i){
      const badge = getBadge(i, per[n].total);
      return '<p><b>' + (i+1) + '. ' + n + ' - ' + badge + ' | Eco: ' + getEco(per[n].total) + '</b><br><small>' + (ids[n]||'') + ' | ' + fmt(per[n].total) + '</small></p>';
    }).join('') || '<p class="center-note">No savers yet.</p>';
    const af = document.getElementById('activityFeed');
    if(af) af.innerHTML = data.slice(-5).reverse().map(function(r){ return '<p>' + r.name + ' saved ' + fmt(r.amount) + ' • ' + r.date + '</p>'; }).join('') || '<p>No activity yet.</p>';
    const la = document.getElementById('landingActivity');
    if(la) la.innerHTML = data.slice(-3).reverse().map(function(r){ return '<p>' + r.name + ' saved ' + fmt(r.amount) + ' • ' + r.date + '</p>'; }).join('') || '<p class="center-note">No activity yet.</p>';
    const listEl = document.getElementById('list');
    if(listEl){
      const qSearch = document.getElementById('search') ? (document.getElementById('search').value || '').toLowerCase() : '';
      let rows = filteredRecords();
      if(qSearch) rows = rows.filter(function(r){ return (r.name||'').toLowerCase().includes(qSearch) || String(r.phone||'').includes(qSearch); });
      listEl.innerHTML = rows.map(function(r){
        const idx = data.indexOf(r);
        return '<tr><td>' + (r.photo ? '<img src="' + r.photo + '" style="width:48px;height:48px;object-fit:cover;border-radius:8px;cursor:pointer" onclick="viewPhoto(' + idx + ')">' : '—') + '</td><td>' + (r.name||'') + '<br><small>' + (r.phone||'') + '</small></td><td>' + fmt(r.amount) + '</td><td>' + (r.date||'') + '</td><td>' + (r.ref||'') + '</td><td>' + (isAdmin ? '<button type="button" class="btn-blue" onclick="editRecord(' + idx + ')">Edit</button> <button type="button" class="btn-red" onclick="deleteRecord(' + idx + ')">Del</button>' : '—') + '</td></tr>';
      }).join('') || '<tr><td colspan="6">No records.</td></tr>';
    }
    const rs = document.getElementById('reportSummary');
    if(rs) rs.innerHTML = '<p>Total: <b>' + fmt(grand) + '</b><br>Members: <b>' + names.length + '</b><br>Deposits: <b>' + data.length + '</b></p>';
    drawChart();
    updateLanding();
  }catch(e){ console.log('show error', e); }
}
function drawChart(){
  try{
    const c = document.getElementById('growthChart');
    if(!c || typeof Chart === 'undefined') return;
    const byMonth = {};
    data.forEach(function(r){ const k = String(r.date||'').slice(0,7); if(k) byMonth[k] = (byMonth[k]||0) + (Number(r.amount)||0); });
    const labels = Object.keys(byMonth).sort();
    const vals = labels.map(function(k){ return byMonth[k]; });
    if(chartObj) chartObj.destroy();
    chartObj = new Chart(c, {type:'bar', data:{labels:labels, datasets:[{label:'UGX', data:vals, backgroundColor:'#16a34a'}]}, options:{responsive:true, plugins:{legend:{display:false}}}});
  }catch(e){}
}
function updateLanding(){
  try{
    if(typeof data === 'undefined') return;
    let grand = 0;
    const per = {};
    const todayStr = new Date().toISOString().slice(0,10);
    let today = 0;
    data.forEach(function(r){ if(!r) return; const a = Number(r.amount)||0; grand += a; if(r.name) per[r.name] = (per[r.name]||0)+a; if(r.date===todayStr) today += a; });
    const setText = function(id, txt){ const el = document.getElementById(id); if(el) el.innerText = txt; };
    setText('landingTotal', fmt(grand));
    setText('landingMembers', Object.keys(per).length);
    setText('landingToday', fmt(today));
  }catch(e){}
}
function findMyTotal(){
  try{
    const qRaw = (document.getElementById('findInput').value||'').trim();
    const q = qRaw.toLowerCase();
    const box = document.getElementById('findResult');
    if(!q){ box.innerHTML='<small style="color:#64748b">Your total will show here.</small>'; return; }
    const ids = getMemberIds();
    let total = 0, found = null, count = 0, foundId = '';
    data.forEach(function(r){ if(!r||!r.name) return; const mid = ids[r.name]||''; if(r.name.toLowerCase().includes(q) || String(r.phone||'').includes(q) || mid.toLowerCase() === q){ total += Number(r.amount)||0; found = r.name; foundId = mid; count++; } });
    box.innerHTML = found ? '<b>'+found+'</b><br><small>'+foundId+'</small><br><b style="color:#0f7a4d">'+fmt(total)+'</b> • '+count+' deposits' : '<small>No member found.</small>';
  }catch(e){}
}
function shareWhatsApp(){
  const txt = 'Join Nakawuka Ssakabusolo Savings! Save from 1,000 UGX, receipt = proof. See totals live: https://hwylhuzail.github.io/saving-accounts/';
  window.open('https://wa.me/?text='+encodeURIComponent(txt),'_blank');
}
function referMember(){ shareWhatsApp(); }
// === PROFILE / VIEWER ===
function showProfile(name){
  const recs = data.filter(function(r){ return r.name === name; });
  const total = recs.reduce(function(s,r){ return s + (Number(r.amount)||0); }, 0);
  const m = document.getElementById('profileModal');
  if(!m) return;
  const ids = getMemberIds();
  const sortedNames = Object.keys((function(){ const p={}; data.forEach(function(r){ if(r&&r.name) p[r.name]=(p[r.name]||0)+(Number(r.amount)||0); }); return p; })()).sort(function(a,b){ const p={}; data.forEach(function(r){ if(r&&r.name) p[r.name]=(p[r.name]||0)+(Number(r.amount)||0); }); return p[b]-p[a]; });
  const rank = sortedNames.indexOf(name);
  const badge = rank >= 0 ? getBadge(rank, total) : 'BRONZE';
  const eco = getEco(total);
  document.getElementById('profileName').innerText = name + ' - ' + badge + ' | Eco: ' + eco;
  document.getElementById('profilePhone').innerText = (recs[0] ? recs[0].phone : '') + ' • ' + (ids[name]||'');
  document.getElementById('profileTotal').innerText = 'Total: ' + fmt(total) + ' • ' + recs.length + ' deposits • Rank #' + (rank+1);
  document.getElementById('profileHistory').innerHTML = recs.map(function(r){ return '<p>' + r.date + ' — ' + fmt(r.amount) + ' • ' + (r.ref||'') + '</p>'; }).join('');
  const pg = document.getElementById('profileGoal');
  if(pg) pg.innerHTML = renderPersonGoalHTML(name);
  const shots = personShots[name] || [];
  document.getElementById('profileShots').innerHTML = shots.map(function(s){ return '<img src="' + s + '" style="width:80px;height:80px;object-fit:cover;border-radius:8px;margin:4px">'; }).join('');
  const btn = document.getElementById('profileStatementBtn');
  if(btn) btn.onclick = function(){ printStatement(name); };
  m.classList.remove('hidden');
}
function closeProfile(){ const m = document.getElementById('profileModal'); if(m) m.classList.add('hidden'); }
function closeReceipt(){ const m = document.getElementById('receiptModal'); if(m) m.classList.add('hidden'); }
function viewPhoto(idx){
  const r = data[idx]; if(!r || !r.photo) return;
  const v = document.getElementById('imgViewer');
  const img = document.getElementById('viewerImg');
  if(img) img.src = r.photo;
  if(v) v.style.display = 'block';
}
function closeViewer(){ const v = document.getElementById('imgViewer'); if(v) v.style.display = 'none'; }
function printLastReceipt(){
  if(!data.length) return alert('No records');
  const r = data[data.length-1];
  const w = window.open('', '_blank');
  w.document.write('<h2>Nakawuka Ssakabusolo - Receipt</h2><p>Name: ' + r.name + '</p><p>Phone: ' + r.phone + '</p><p>Amount: ' + fmt(r.amount) + '</p><p>Date: ' + r.date + '</p><p>Ref: ' + r.ref + '</p>' + (r.photo ? '<img src="' + r.photo + '" style="max-width:300px">' : ''));
  w.document.close(); w.print();
}
function printStatement(name){
  const recs = data.filter(function(r){ return r.name === name; });
  const total = recs.reduce(function(s,r){ return s + (Number(r.amount)||0); }, 0);
  const w = window.open('', '_blank');
  w.document.write('<h2>Statement - ' + name + '</h2><p>Total: ' + fmt(total) + '</p>' + recs.map(function(r){ return '<p>' + r.date + ' — ' + fmt(r.amount) + ' • ' + (r.ref||'') + '</p>'; }).join(''));
  w.document.close(); w.print();
}
// === DOWNLOADS ===
function downloadCSV(){
  let csv = 'Name,Phone,Amount,Date,Ref\n';
  data.forEach(function(r){ csv += '"' + (r.name||'') + '","' + (r.phone||'') + '",' + (r.amount||0) + ',' + (r.date||'') + ',' + (r.ref||'') + '\n'; });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv'}));
  a.download = 'savings.csv'; a.click();
}
function downloadPDF(){
  try{
    const { jsPDF } = window.jspdf;    const doc = new jsPDF();
    doc.text('Nakawuka Ssakabusolo - Savings Report', 10, 10);
    let y = 20;
    let grand = 0;
    data.forEach(function(r){ grand += Number(r.amount)||0; doc.text((r.name||'') + ' - ' + fmt(r.amount) + ' - ' + (r.date||''), 10, y); y += 8; if(y > 280){ doc.addPage(); y = 10; } });
    doc.text('TOTAL: ' + fmt(grand), 10, y+10);
    doc.save('savings-report.pdf');
  }catch(e){ alert('PDF failed, use CSV instead'); }
}
function exportBackup(){
  const backup = {savingsAccounts:data, savingsPersonShots:personShots, savingsGoals:goals, announceText:announcements, meetingDate:meetingDate, auditLogs:auditLogs, adminPass:adminPass, exportedAt:new Date().toISOString()};
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(backup)], {type:'application/json'}));
  a.download = 'savings-backup-' + new Date().toISOString().slice(0,10) + '.json'; a.click();
}
function compressAllOldScreenshots(){
  if(!isAdmin) return alert('Admin only');
  let changed = 0;
  data.forEach(function(r){ if(r.photo && r.photo.length > 50000){ r.photo = ''; changed++; } });
  saveAll(); show();
  alert('Compressed / cleared ' + changed + ' large photos. Money safe.');
}
async function deleteAllScreenshotsSite(){
  if(!isAdmin) return alert('Admin only');
  if(!confirm('Delete ALL screenshots from site? Money will NOT be deleted.')) return;
  personShots = {};
  data.forEach(function(r){ r.photo = ''; });
  saveAll(); show();
  alert('All screenshots removed. Money safe.');
}
async function deleteAllRecordsSite(){
  if(!isAdmin) return alert('Admin only');
  if(prompt('Type DELETE to delete ALL records:') !== 'DELETE') return alert('Cancelled');
  if(!confirm('Delete ALL records? Money + screenshots gone. Cannot be undone unless you have a backup.')) return;
  data = []; personShots = {};
  saveAll(); show();
  alert('All records deleted from site.');
}
// === RESTORE ===
document.addEventListener('DOMContentLoaded', function(){
  const picker = document.getElementById('restorePicker');
  if(picker){
    picker.addEventListener('change', function(){
      const f = picker.files[0]; if(!f) return;
      const reader = new FileReader();
      reader.onload = function(){
        try{
          const b = JSON.parse(reader.result);
          if(b.savingsAccounts) data = b.savingsAccounts;
          if(b.savingsPersonShots) personShots = b.savingsPersonShots;
          if(b.savingsGoals) goals = b.savingsGoals;
          if(b.announceText) announcements = b.announceText;
          if(b.meetingDate) meetingDate = b.meetingDate;
          if(b.auditLogs) auditLogs = b.auditLogs;
          if(b.adminPass) adminPass = b.adminPass;
          saveAll(); show();
          alert('Backup restored: ' + data.length + ' records');
        }catch(e){ alert('Restore failed: ' + e.message); }
      };
      reader.readAsText(f);
    });
  }
});
// === INIT ===
loadAll();
document.addEventListener('DOMContentLoaded', function(){
  const d = document.getElementById('date'); if(d && !d.value) d.valueAsDate = new Date();
  show();
});
setTimeout(function(){ try{ show(); }catch(e){} }, 800);