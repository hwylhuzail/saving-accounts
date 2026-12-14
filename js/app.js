// === PRO UPGRADE - NAKAWUKA SSAKABUSOLO - PRESERVE ALL + ADD PRO ===
// Backup first: Downloads > Export Backup. This file never deletes old data by itself.
// EVERYTHING GOES TO SUPABASE: records -> savings_records, rest -> app_state id 1
const SUPABASE_URL = "https://yhcltibuprvtfavxpnlo.supabase.co";
const SUPABASE_KEY = "sb_publishable_fPXk5pRTT_e05cCBFUKMtg_D7OtjeDQ";
let supabaseClient = null;
try{ if(window.supabase){ supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY); } }catch(e){ console.log("Supabase init failed", e); }

async function uploadScreenshot(dataUrl){
  try{
    if(!supabaseClient) return dataUrl;
    if(!dataUrl || !dataUrl.startsWith('data:image')) return dataUrl;
    let res = await fetch(dataUrl);
    let blob = await res.blob();
    let name = Date.now() + "_" + Math.floor(Math.random()*10000) + ".jpg";
    let up = await supabaseClient.storage.from('receipts').upload(name, blob, { contentType: 'image/jpeg', upsert: true });
    if(up.error) throw up.error;
    let pub = supabaseClient.storage.from('receipts').getPublicUrl(name);
    return pub.data.publicUrl;
  }catch(e){ console.log("Supabase upload failed, using local:", e.message); return dataUrl; }
}
async function deleteFromStorage(url){
  try{
    if(!supabaseClient || !url || !url.includes('/storage/')) return;
    let parts = url.split('/receipts/');
    if(parts.length < 2) return;
    let fileName = parts[1].split('?')[0];
    let del = await supabaseClient.storage.from('receipts').remove([fileName]);
    console.log('Storage delete:', fileName, del.error || 'OK');
  }catch(e){ console.log('Storage delete failed', e.message); }
}
window.onerror = function(){ return true; };
window.addEventListener('error', function(e){ if(e && e.message && String(e.message).indexOf('Script error') !== -1){ e.preventDefault(); return true; } }, true);
window.addEventListener('unhandledrejection', function(e){ e.preventDefault(); });
function el(id){return document.getElementById(id)}
let ADMIN_PASS=localStorage.getItem('adminPass')||"1234";
let data=[];let personShots={};let announcements=localStorage.getItem('announceText')||'';let meetingDate=localStorage.getItem('meetingDate')||'';
let auditLogs=[];let goals=[];
try{data=JSON.parse(localStorage.getItem('savingsAccounts')||'[]');if(!Array.isArray(data))data=[]}catch(e){data=[]}
try{personShots=JSON.parse(localStorage.getItem('savingsPersonShots')||'{}');if(typeof personShots!=='object'||!personShots)personShots={}}catch(e){personShots={}}
try{auditLogs=JSON.parse(localStorage.getItem('auditLogs')||'[]');if(!Array.isArray(auditLogs))auditLogs=[]}catch(e){auditLogs=[]}
try{goals=JSON.parse(localStorage.getItem('savingsGoals')||'[]');if(!Array.isArray(goals))goals=[]}catch(e){goals=[]}
let editingIndex=-1,receiptForIndex=-1,shotForPerson='',isAdmin=false,currentProfile='';
try{if(el('date'))el('date').valueAsDate=new Date();}catch(e){}

function memberIdFor(name){
  let names=[]; data.forEach(r=>{if(r&&r.name&&!names.includes(r.name))names.push(r.name)});
  for(let k in personShots){if(!names.includes(k))names.push(k)}
  names.sort();
  let idx=names.indexOf(name);
  if(idx<0) idx=names.length;
  return 'NS-' + String(idx+1).padStart(3,'0');
}
function makeRef(){
  let d=new Date(); let y=d.getFullYear();
  let n=(data.length+1)+Math.floor(Math.random()*90);
  return 'NS-'+y+'-'+String(n).padStart(5,'0');
}
function addAudit(action, oldData, newData){
  try{
    auditLogs.unshift({action:action, old:oldData||null, new:newData||null, by:isAdmin?'Admin':'Member', at:new Date().toISOString()});
    if(auditLogs.length>500) auditLogs=auditLogs.slice(0,500);
    localStorage.setItem('auditLogs', JSON.stringify(auditLogs));
  }catch(e){}
}
function toast(msg){ let t=el('toast'); if(t){t.textContent=msg; t.style.display='block'; setTimeout(()=>{t.style.display='none'},3000);} else alert(msg); }
function toggleTheme(){ document.body.classList.toggle('dark'); try{localStorage.setItem('proTheme', document.body.classList.contains('dark')?'dark':'light');}catch(e){} }
try{ if(localStorage.getItem('proTheme')==='dark') document.body.classList.add('dark'); }catch(e){}
function toggleDark(){ toggleTheme(); }
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function localDateStr(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function ecoLevelFor(total){ if(total>=500000) return 'Forest'; if(total>=200000) return 'Tree'; if(total>=50000) return 'Sprout'; return 'Seedling'; }

let isSyncing=false;
setInterval(function(){ isSyncing=false; }, 10000);
async function saveAll(){
  try{localStorage.setItem('savingsAccounts',JSON.stringify(data));localStorage.setItem('savingsPersonShots',JSON.stringify(personShots));localStorage.setItem('savingsGoals',JSON.stringify(goals));localStorage.setItem('auditLogs',JSON.stringify(auditLogs))}catch(e){alert('Storage full! Photo too big.')}
  if(!supabaseClient || isSyncing) return;
  isSyncing=true;
  try{
    for(let r of data){
      if(!r.memberId) r.memberId=memberIdFor(r.name);
      if(!r.ref) r.ref=makeRef();
      if(!r.status) r.status='verified';
      if(!r._cloudId){
        let res=await supabaseClient.from('savings_records').insert({name:r.name,phone:r.phone,amount:r.amount,date:r.date,photo:r.photo,ref:r.ref,status:r.status}).select().single();
        if(res.data) r._cloudId=res.data.id;
        else if(res.error) console.log('Cloud insert failed',res.error.message);
      } else {
        await supabaseClient.from('savings_records').update({name:r.name,phone:r.phone,amount:r.amount,date:r.date,photo:r.photo,ref:r.ref,status:r.status}).eq('id',r._cloudId);
      }
    }
    try{localStorage.setItem('savingsAccounts',JSON.stringify(data));}catch(e){}
    let state={personShots:personShots,goals:goals,announcements:announcements,meetingDate:meetingDate,auditLogs:auditLogs,adminPass:ADMIN_PASS};
    let up=await supabaseClient.from('app_state').upsert({id:1,data:state,updated_at:new Date().toISOString()});
    if(up.error) console.log('app_state save failed',up.error.message);
    else console.log('Saved everything to Supabase');
  }catch(e){console.log('Cloud sync failed, local kept',e.message)}
  finally{ isSyncing=false; }
}
async function forcePushToSupabase(){
  isSyncing=false;
  await saveAll();
  alert('Pushed to Supabase. Check app_state in 10 seconds.');
}
async function loadFromCloud(){
  if(!supabaseClient){show();return;}
  try{
    let res=await supabaseClient.from('savings_records').select('*').order('id',{ascending:true});
    if(res.error){console.log('Cloud load failed, using local',res.error.message);show();return;}
    let cloud=res.data||[];
    if(cloud.length>0){
      let localNotInCloud=data.filter(r=>!r._cloudId && !cloud.some(c=>c.name===r.name && String(c.amount)===String(r.amount) && c.date===r.date));
      if(localNotInCloud.length>0){
        for(let r of localNotInCloud){
          let ins=await supabaseClient.from('savings_records').insert({name:r.name,phone:r.phone,amount:r.amount,date:r.date,photo:r.photo,ref:r.ref||makeRef(),status:r.status||'verified'}).select().single();
          if(ins.data) r._cloudId=ins.data.id;
        }
        let res2=await supabaseClient.from('savings_records').select('*').order('id',{ascending:true});
        if(res2.data) cloud=res2.data;
      }
      let oldMap={}; data.forEach(r=>{ if(r.name) oldMap[r.name+'|'+r.amount+'|'+r.date]=r; });
      data=cloud.map(c=>{
        let old=oldMap[c.name+'|'+c.amount+'|'+c.date]||{};
        return {name:c.name,phone:c.phone,amount:c.amount,date:c.date,photo:c.photo,_cloudId:c.id, memberId:old.memberId||memberIdFor(c.name), ref:old.ref||c.ref||makeRef(), status:old.status||c.status||'verified'};
      });
      try{localStorage.setItem('savingsAccounts',JSON.stringify(data));}catch(e){}
    }
    let s=await supabaseClient.from('app_state').select('data').eq('id',1).single();
    if(s.data && s.data.data){
      let st=s.data.data;
      if(st.personShots && Object.keys(st.personShots).length) personShots=st.personShots;
      if(st.goals && st.goals.length) goals=st.goals;
      if(st.announcements!==undefined && st.announcements) announcements=st.announcements;
      if(st.meetingDate!==undefined && st.meetingDate) meetingDate=st.meetingDate;
      if(st.auditLogs && st.auditLogs.length) auditLogs=st.auditLogs;
      if(st.adminPass){ ADMIN_PASS=st.adminPass; try{localStorage.setItem('adminPass',ADMIN_PASS);}catch(e){} }
      try{localStorage.setItem('savingsPersonShots',JSON.stringify(personShots));localStorage.setItem('savingsGoals',JSON.stringify(goals));localStorage.setItem('announceText',announcements);localStorage.setItem('meetingDate',meetingDate);localStorage.setItem('auditLogs',JSON.stringify(auditLogs));}catch(e){}
    }
    if(cloud.length===0 && data.length>0){
      isSyncing=false;
      await saveAll();
    }
  }catch(e){console.log('Load cloud error, using local',e.message)}
  show();
}
async function changeAdminPass(){if(!isAdmin)return alert('Admin only');let np=el('newPassInput').value.trim();if(np.length<4)return alert('Password must be 4+ chars');ADMIN_PASS=np;localStorage.setItem('adminPass',np);await saveAll();alert('Admin password changed and saved to Supabase! New: '+np);el('newPassInput').value=''}
async function saveAnnouncement(){if(!isAdmin)return alert('Admin only');let t=el('announceInput').value.trim();let m=el('meetingInput').value;if(t){announcements=t;localStorage.setItem('announceText',t)}if(m){meetingDate=m;localStorage.setItem('meetingDate',m)}addAudit('announcement',null,{announcements:announcements,meetingDate:meetingDate});await saveAll();show();alert('Announcement saved to Supabase!')}
async function saveGoal(){ if(!isAdmin) return alert('Admin only'); let v=Number(el('goalTarget')?el('goalTarget').value:el('newGoalTarget')?el('newGoalTarget').value:0); if(!v||v<1000) return alert('Enter target 1000+'); let title=(el('newGoalTitle')&&el('newGoalTitle').value.trim())||'Group Savings Goal'; goals=[{title:title,target:v,created:new Date().toISOString().slice(0,10)}]; localStorage.setItem('savingsGoals',JSON.stringify(goals)); addAudit('goal_set',null,{title:title,target:v}); await saveAll(); show(); toast('Goal saved to Supabase: '+v.toLocaleString()+' UGX'); }
function saveGoalFromForm(){ saveGoal(); }
async function shareWhatsApp(){
  let grand=data.reduce((a,b)=>a+(Number(b&&b.amount)||0),0);
  let per={}; data.forEach(r=>{if(!r||!r.name)return;per[r.name]=(per[r.name]||0)+(Number(r.amount)||0)});
  let sorted=Object.keys(per).sort((a,b)=>per[b]-per[a]);
  let lines=sorted.map((n,i)=>(i+1)+". "+n+" ("+memberIdFor(n)+") - "+per[n].toLocaleString()+" UGX").join("\n");
  let txt="*SAVINGS ACCOUNTS - Nakawuka Ssakabusolo*\nSave today, shine tomorrow\n--------------------------\n*TOTAL GROUP:* "+grand.toLocaleString()+" UGX\n*Members:* "+Object.keys(per).length+" | *Deposits:* "+data.length+"\n";
  if(meetingDate) txt+="*Next Meeting:* "+meetingDate+"\n";
  if(announcements) txt+="\n*Announcement:* "+announcements+"\n";
  txt+="\n*TOTAL FOR EACH PERSON:*\n"+(lines||"No savings yet")+"\n\nCheck your total in the app:\nhttps://hwylhuzail.github.io/saving-accounts/\n\nPlease confirm your total. If wrong, tell Admin now.";
  try{ if(navigator.share){ await navigator.share({title:'Savings Accounts - Nakawuka Ssakabusolo', text:txt, url:'https://hwylhuzail.github.io/saving-accounts/'}); return; } }catch(e){}
  window.open('https://wa.me/?text='+encodeURIComponent(txt),'_blank');
}
function exportBackup(){let obj={data,personShots,announcements,meetingDate,goals,auditLogs,exported:new Date().toISOString(),version:'PRO-v1'};let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}));a.download='Savings_Backup_'+new Date().toISOString().slice(0,10)+'.json';a.click();alert('Backup downloaded! Keep it safe.')}
function printLastReceipt(){if(!data.length)return alert('No records');let r=data[data.length-1];openReceipt(data.length-1);}
function compressDataURL(d,cb){if(!d||!d.startsWith('data:image'))return cb(d);let img=new Image();img.onload=()=>{let w=img.width,h=img.height,s=Math.min(1,500/w,900/h);w=Math.round(w*s);h=Math.round(h*s);let c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);cb(c.toDataURL('image/jpeg',0.55))};img.onerror=()=>cb(d);img.src=d}
function fileToCompressedDataURL(f,cb){let r=new FileReader();r.onload=e=>compressDataURL(e.target.result,cb);r.readAsDataURL(f)}
function openViewer(src){if(el('viewerImg'))el('viewerImg').src=src;if(el('imgViewer'))el('imgViewer').classList.add('open')}
function closeViewer(){if(el('imgViewer'))el('imgViewer').classList.remove('open');if(el('viewerImg'))el('viewerImg').src=''}
function toggleMenu(){if(el('sideMenu'))el('sideMenu').classList.toggle('open');if(el('menuOverlay'))el('menuOverlay').classList.toggle('show')}
function goTo(n){
  ['dashboard','add','members','records','downloads','about','transactions','receipts','goals','reports','announcements','settings'].forEach(s=>{let e=el('sec-'+s);if(e)e.classList.add('hidden')});
  let t=el('sec-'+n);if(t)t.classList.remove('hidden');
  if(!t){ if(n==='transactions') {let x=el('sec-records'); if(x)x.classList.remove('hidden');} if(n==='reports'||n==='receipts'||n==='goals') {let x=el('sec-downloads'); if(x)x.classList.remove('hidden');} }
  if(el('sideMenu')&&el('sideMenu').classList.contains('open'))toggleMenu();window.scrollTo({top:0,behavior:'smooth'})
}
function openAddForm(){
  if(!isAdmin) return alert('Admin only. Login as Admin first to add savings.');
  ['dashboard','add','members','records','downloads','about','transactions','receipts','goals','reports','announcements','settings'].forEach(s=>{let e=el('sec-'+s); if(e) e.classList.add('hidden')});
  let sec=el('sec-add'); if(sec) sec.classList.remove('hidden');
  let card=el('addFormCard'); if(card) card.classList.remove('hidden');
  let head=el('actionHead'); if(head) head.classList.remove('hidden');
  if(el('formTitle')) el('formTitle').innerText='Add New Saving';
  if(el('saveBtn')) el('saveBtn').innerText='Save Record';
  editingIndex=-1;
  if(el('name')) el('name').value='';
  if(el('phone')) el('phone').value='';
  if(el('amount')) el('amount').value='';
  if(el('photo')) el('photo').value='';
  try{ if(el('date')) el('date').valueAsDate=new Date(); }catch(e){}
  if(el('cancelEditBtn')) el('cancelEditBtn').classList.add('hidden');
  if(el('sideMenu')&&el('sideMenu').classList.contains('open')) toggleMenu();
  window.scrollTo({top:0,behavior:'smooth'});
  setTimeout(()=>{ if(el('name')) el('name').focus(); },200);
}
function switchLogin(mode,btn){ document.querySelectorAll('.tab').forEach(b=>b.classList.remove('active')); if(btn)btn.classList.add('active'); if(el('memberLogin'))el('memberLogin').classList.toggle('hidden',mode!=='member'); if(el('adminLogin'))el('adminLogin').classList.toggle('hidden',mode!=='admin'); }
function loginAsMember(){ let n=el('memberName')?el('memberName').value.trim():''; enterAsMember(); if(n){ currentProfile=n; setTimeout(()=>{try{openProfile(n)}catch(e){}},300); } }
function loginAsAdmin(){ let em=el('adminEmail')?el('adminEmail').value.trim():''; let pw=el('adminPassInput')?el('adminPassInput').value:el('passInput')?el('passInput').value:''; if(em && supabaseClient){ supabaseClient.auth.signInWithPassword({email:em,password:pw}).then(res=>{ if(res.error) alert('Admin login failed: '+res.error.message); else { isAdmin=true; afterAdminLogin(); } }); } else { if(pw===ADMIN_PASS){ isAdmin=true; afterAdminLogin(); } else alert('Wrong password!'); } }
function afterAdminLogin(){ if(el('loginScreen'))el('loginScreen').classList.add('hidden'); if(el('main'))el('main').classList.remove('hidden'); if(el('modeBadge')){el('modeBadge').innerHTML='ADMIN MODE - YOU CAN EDIT'; el('modeBadge').className='badge badge-admin';} if(el('addFormCard'))el('addFormCard').classList.remove('hidden'); if(el('actionHead'))el('actionHead').classList.remove('hidden'); if(el('announceForm'))el('announceForm').classList.remove('hidden'); if(el('addMemberBtn'))el('addMemberBtn').classList.remove('hidden'); if(el('goalForm'))el('goalForm').classList.remove('hidden'); goTo('dashboard'); show(); }
function enterAsMember(){isAdmin=false;if(el('loginScreen'))el('loginScreen').classList.add('hidden');if(el('main'))el('main').classList.remove('hidden');if(el('modeBadge')){el('modeBadge').innerHTML='MEMBER VIEW - VIEW ONLY';el('modeBadge').className='badge badge-member';}if(el('addFormCard'))el('addFormCard').classList.add('hidden');if(el('actionHead'))el('actionHead').classList.add('hidden');if(el('announceForm'))el('announceForm').classList.add('hidden');goTo('dashboard');show()}
function enterAsGuest(){ enterAsMember(); }
function login(){if(el('passInput')&&el('passInput').value===ADMIN_PASS){isAdmin=true;afterAdminLogin();}else alert('Wrong password!')}
async function logout(){ try{ if(supabaseClient) await supabaseClient.auth.signOut(); }catch(e){} if(el('main'))el('main').classList.add('hidden'); if(el('loginScreen'))el('loginScreen').classList.remove('hidden'); if(el('passInput'))el('passInput').value=''; if(el('sideMenu')&&el('sideMenu').classList.contains('open'))toggleMenu(); isAdmin=false; }
// === END PART 1 ===
// === PART 2 - RECORDS + MEMBERS + DELETE MEMBER ===
function saveRecord(){
  if(!isAdmin)return alert('Members cannot add.');
  let name=el('name').value.trim(),phone=el('phone').value.trim(),amount=Number(el('amount').value),date=el('date').value;
  if(!name||!phone)return alert('Add name and phone'); if(!amount||amount<1000)return alert('Minimum 1,000 UGX'); if(!date)return alert('Add date');
  let dup=data.some(r=>r.name===name && Number(r.amount)===amount && r.date===date && (Date.now()-(r._ts||0))<5000);
  if(dup && !confirm('This looks like a duplicate deposit. Save anyway?')) return;
  let file=el('photo')?el('photo').files[0]:null;
  let doSave=async (photoData)=>{
    let finalPhoto=photoData||'';
    if(finalPhoto && finalPhoto.startsWith('data:image')){finalPhoto=await uploadScreenshot(finalPhoto);}
    if(editingIndex>=0){
      let old=Object.assign({},data[editingIndex]);
      let oldPhoto=data[editingIndex].photo||'';
      if(finalPhoto && oldPhoto && oldPhoto!==finalPhoto) await deleteFromStorage(oldPhoto);
      data[editingIndex]={name,phone,amount,date,photo:finalPhoto||oldPhoto,_cloudId:data[editingIndex]._cloudId, memberId:data[editingIndex].memberId||memberIdFor(name), ref:data[editingIndex].ref||makeRef(), status:'verified', _ts:Date.now()};
      addAudit('edit_record', old, data[editingIndex]); alert('Updated!');
    } else {
      let rec={name,phone,amount,date,photo:finalPhoto||'', memberId:memberIdFor(name), ref:makeRef(), status:'verified', _ts:Date.now()};
      data.push(rec); addAudit('add_record',null,rec); alert('Saved: '+amount.toLocaleString()+' UGX for '+name+' | Ref: '+rec.ref);
    }
    if(finalPhoto){if(!personShots[name])personShots[name]=[];if(!personShots[name].some(s=>s.photo===finalPhoto))personShots[name].push({date,photo:finalPhoto,amount})}
    await saveAll();cancelEdit();show();goTo('dashboard');
  };
  if(file)fileToCompressedDataURL(file,doSave);else doSave('');
}
function registerMember(){
  if(!isAdmin) return alert('Admin only');
  let n=el('newMemberName')?el('newMemberName').value.trim():''; let p=el('newMemberPhone')?el('newMemberPhone').value.trim():'';
  if(!n||!p) return alert('Add name and phone');
  let exists=data.some(r=>r.name.toLowerCase()===n.toLowerCase()) || Object.keys(personShots).some(k=>k.toLowerCase()===n.toLowerCase());
  if(exists) return alert('Member already exists: '+n+' — use Add Money instead, to prevent duplicates.');
  if(!personShots[n]) personShots[n]=[];
  addAudit('register_member',null,{name:n,phone:p});
  saveAll(); show(); toast('Member registered: '+n+' '+memberIdFor(n));
  if(el('newMemberName'))el('newMemberName').value=''; if(el('newMemberPhone'))el('newMemberPhone').value='';
}
function addMoneyToPerson(name,phone){if(!isAdmin)return alert('Members cannot add.');cancelEdit();el('name').value=name;el('phone').value=phone;el('amount').value='';try{el('date').valueAsDate=new Date();}catch(e){}el('formTitle').innerText='Add Money to: '+name;el('saveBtn').innerText='Add Money to '+name;openAddForm();el('name').value=name;el('phone').value=phone;el('formTitle').innerText='Add Money to: '+name;el('saveBtn').innerText='Add Money to '+name;}
function addShotForPerson(name){if(!isAdmin)return alert('Members cannot add.');shotForPerson=name;el('personShotPicker').click()}
if(el('personShotPicker'))el('personShotPicker').addEventListener('change',function(){let file=this.files[0];if(!file||!shotForPerson)return;let p=this;fileToCompressedDataURL(file,async (pd)=>{let url=await uploadScreenshot(pd);if(!personShots[shotForPerson])personShots[shotForPerson]=[];personShots[shotForPerson].push({date:localDateStr(new Date()),photo:url,amount:''});await saveAll();show();alert('Screenshot added for '+shotForPerson+' - saved to Supabase!');shotForPerson='';p.value=''})});
async function deletePersonShot(name,idx){
  if(!isAdmin) return alert('Members cannot delete. Login as Admin first.');
  if(!confirm('Delete this screenshot from site AND Supabase?')) return;
  let shot = (personShots[name] || [])[idx];
  if(shot){
    if(shot.photo) await deleteFromStorage(shot.photo);
    personShots[name].splice(idx,1);
    data.forEach(r=>{ if(r.name===name && r.photo===shot.photo) r.photo=''; });
    addAudit('delete_shot',shot,null); await saveAll(); show(); if(currentProfile===name) openProfile(name);
    alert('Deleted from site + Supabase'); return;
  }
  let dataShots = data.filter(r=>r.name===name && r.photo); let rec = dataShots[idx];
  if(rec){ if(rec.photo) await deleteFromStorage(rec.photo); let dataIdx = data.indexOf(rec); if(dataIdx>=0) data[dataIdx].photo=''; if(personShots[name]) personShots[name] = personShots[name].filter(s=>s.photo!==rec.photo); addAudit('delete_shot',rec,null); await saveAll(); show(); if(currentProfile===name) openProfile(name); alert('Deleted from site + Supabase'); return; }
  alert('Screenshot not found - refresh and try again');
}
function editRecord(i){if(!isAdmin)return alert('Members cannot edit.');editingIndex=i;let r=data[i];openAddForm();el('name').value=r.name;el('phone').value=r.phone;el('amount').value=r.amount;el('date').value=r.date;el('formTitle').innerText='Editing: '+r.name;el('saveBtn').innerText='Update Record';el('cancelEditBtn').classList.remove('hidden');}
function cancelEdit(){editingIndex=-1;if(el('name'))el('name').value='';if(el('phone'))el('phone').value='';if(el('amount'))el('amount').value='';if(el('photo'))el('photo').value='';try{el('date').valueAsDate=new Date();}catch(e){}if(el('formTitle'))el('formTitle').innerText='Add New Saving';if(el('saveBtn'))el('saveBtn').innerText='Save Record';if(el('cancelEditBtn'))el('cancelEditBtn').classList.add('hidden')}
function addReceiptLater(i){if(!isAdmin)return alert('Members cannot add.');receiptForIndex=i;el('receiptPicker').click()}
if(el('restorePicker'))el('restorePicker').addEventListener('change',function(){let f=this.files[0];if(!f)return;let r=new FileReader();r.onload=async e=>{try{let o=JSON.parse(e.target.result);if(o.data)data=o.data;if(o.personShots)personShots=o.personShots;if(o.goals)goals=o.goals;if(o.auditLogs)auditLogs=o.auditLogs;if(o.announcements){announcements=o.announcements;localStorage.setItem('announceText',announcements)}if(o.meetingDate){meetingDate=o.meetingDate;localStorage.setItem('meetingDate',meetingDate)}await saveAll();show();alert('Backup restored to Supabase!')}catch(err){alert('Invalid backup file')}};r.readAsText(f);this.value=''});
if(el('receiptPicker'))el('receiptPicker').addEventListener('change',function(){let file=this.files[0];if(!file||receiptForIndex<0)return;let p=this;fileToCompressedDataURL(file,async (pd)=>{let url=await uploadScreenshot(pd);let old=data[receiptForIndex].photo||'';if(old && old!==url) await deleteFromStorage(old);data[receiptForIndex].photo=url;let nm=data[receiptForIndex].name;if(!personShots[nm])personShots[nm]=[];if(!personShots[nm].some(s=>s.photo===url))personShots[nm].push({date:data[receiptForIndex].date,photo:url,amount:data[receiptForIndex].amount});await saveAll();show();alert('Receipt added! Saved to Supabase');receiptForIndex=-1;p.value=''})});
async function deleteRecord(i){
  if(!isAdmin)return alert('Members cannot delete.');
  if(prompt('Enter Admin Password to delete:')!==ADMIN_PASS)return alert('Wrong password');
  if(!confirm('Delete this record?'))return;
  let rec=data[i];let cloudId=rec&&rec._cloudId;if(rec && rec.photo) await deleteFromStorage(rec.photo);
  addAudit('delete_record',rec,null); data.splice(i,1);
  if(cloudId && supabaseClient){try{await supabaseClient.from('savings_records').delete().eq('id',cloudId);}catch(e){console.log(e.message)}}
  await saveAll();show();
}
async function deleteMember(name){
  if(!isAdmin) return alert('Members cannot delete. Login as Admin first.');
  if(prompt('Enter Admin Password to delete member:')!==ADMIN_PASS) return alert('Wrong password');
  if(!confirm('Delete member "'+name+'" and ALL their records + screenshots? This cannot be undone.')) return;
  let toDelete = data.filter(r=>r.name===name);
  for(let rec of toDelete){ if(rec.photo) await deleteFromStorage(rec.photo); if(rec._cloudId && supabaseClient){ try{ await supabaseClient.from('savings_records').delete().eq('id', rec._cloudId); }catch(e){ console.log(e.message) } } }
  let shots = personShots[name] || []; for(let s of shots){ if(s.photo) await deleteFromStorage(s.photo); }
  addAudit('delete_member',{name:name,records:toDelete.length},null);
  data = data.filter(r=>r.name!==name); delete personShots[name];
  if(currentProfile===name) closeProfile(); await saveAll(); show(); alert('Member "'+name+'" deleted from site + Supabase. All other members are safe.');
}
function compressAllOldScreenshots(){if(!confirm('Compress all old screenshots? Money will NOT be deleted.'))return;let tasks=[];data.forEach((r,i)=>{if(r.photo)tasks.push({type:'data',i})});for(let n in personShots)personShots[n].forEach((s,idx)=>{if(s.photo)tasks.push({type:'shot',name:n,idx})});if(!tasks.length)return alert('No screenshots to compress.');let done=0;tasks.forEach(t=>{let src=t.type==='data'?data[t.i].photo:personShots[t.name][t.idx].photo;compressDataURL(src,c=>{if(t.type==='data')data[t.i].photo=c;else personShots[t.name][t.idx].photo=c;done++;if(done===tasks.length){saveAll();show();alert('Done! Compressed '+done)}})})}
// === END PART 2 ===
// === PART 3 - RECEIPTS + PROFILE + DELETE MEMBER BUTTON + DASHBOARD ===
function openReceipt(i){
  let r=data[i]; if(!r) return;
  let html='<div style="text-align:center"><div class="logo" style="margin:0 auto">NS</div><h2>Nakawuka Ssakabusolo</h2><p>Save today, shine tomorrow</p><hr>';
  html+='<p><b>Receipt No:</b> '+(r.ref||'—')+'</p><p><b>Member:</b> '+esc(r.name)+' ('+(r.memberId||memberIdFor(r.name))+')</p><p><b>Phone:</b> '+esc(r.phone)+'</p><p><b>Amount:</b> '+(Number(r.amount)||0).toLocaleString()+' UGX</p><p><b>Date:</b> '+esc(r.date)+'</p><p><b>Status:</b> '+(r.status||'verified')+'</p><p><b>Eco Level:</b> '+ecoLevelFor(Number(r.amount)||0)+'</p>';
  html+='<div id="qrBox" style="display:flex;justify-content:center;margin:10px 0"></div>';
  html+='<button class="btn-green" onclick="window.print()">Print Receipt</button> <button class="btn-dark" onclick="shareReceipt('+i+')">Share on WhatsApp</button> <button class="btn-dark" onclick="closeReceipt()">Close</button></div>';
  let m=el('receiptModal'); if(m){ m.classList.remove('hidden'); let c=el('receiptContent'); if(c) c.innerHTML=html; }
  else { let w=window.open('','_blank'); w.document.write(html); w.print(); return; }
  try{ if(window.QRCode){ QRCode.toCanvas(document.createElement('canvas'), 'NS-RECEIPT:'+(r.ref||'')+'|'+r.name+'|'+r.amount, function(err,canvas){ if(!err){ let q=el('qrBox'); if(q) q.appendChild(canvas); } }); } }catch(e){}
}
function closeReceipt(){ if(el('receiptModal')) el('receiptModal').classList.add('hidden'); }
function shareReceipt(i){ let r=data[i]; if(!r) return; let txt='*RECEIPT - Nakawuka Ssakabusolo*\nReceipt: '+(r.ref||'')+'\nMember: '+r.name+' ('+(r.memberId||'')+')\nAmount: '+(Number(r.amount)||0).toLocaleString()+' UGX\nDate: '+r.date+'\nStatus: '+(r.status||'verified'); window.open('https://wa.me/?text='+encodeURIComponent(txt),'_blank'); }
function openProfile(name){
  currentProfile=name;let total=0;let phone='';data.forEach(r=>{if(r.name===name){total+=(Number(r.amount)||0);phone=r.phone}});
  let hist=data.filter(r=>r.name===name);let shots=personShots[name]||[];
  if(el('profileName'))el('profileName').innerText=name+' ('+memberIdFor(name)+')';
  if(el('profilePhone'))el('profilePhone').innerText=phone+' | Joined: '+(hist.length?hist[0].date:'—')+' | Eco: '+ecoLevelFor(total);
  if(el('profileTotal'))el('profileTotal').innerText='Total: '+total.toLocaleString()+' UGX | Deposits: '+hist.length+' | Eco: '+ecoLevelFor(total);
  let badge='';if(total>=500000)badge='<span class="badge-gold">GOLD SAVER - 500k+</span>';else if(total>=200000)badge='<span class="badge-silver">SILVER SAVER - 200k+</span>';else if(total>=50000)badge='<span class="badge-gold">RISING SAVER</span>';
  if(el('profileBadge'))el('profileBadge').innerHTML=badge;
  if(el('profileHistory'))el('profileHistory').innerHTML='<h4>History ('+hist.length+')</h4>'+hist.map((r,idx)=>'<p>'+esc(r.date)+' - '+(Number(r.amount)||0).toLocaleString()+' UGX | Ref: '+(r.ref||'—')+' <button class="action-btn btn-blue" onclick="openReceipt('+data.indexOf(r)+')">Receipt</button></p>').join('')+(isAdmin?'<br><button type="button" class="action-btn btn-red" onclick="deleteMember(\''+esc(name)+'\')" style="background:#ff4444;color:white;padding:10px 14px;border-radius:10px;border:none;">Delete Member</button>':'');
  if(el('profileShots'))el('profileShots').innerHTML='<h4>Screenshots ('+shots.length+')</h4><div class="shot-wrap">'+shots.map((s,si)=>{let del=isAdmin?'<button type="button" class="shot-del" data-act="del-shot" data-name="'+esc(name)+'" data-idx="'+si+'">x Delete</button>':'';return '<span class="shot-item"><img class="sshot" src="'+esc(s.photo)+'" data-act="view-shot" data-name="'+esc(name)+'" data-idx="'+si+'">'+del+'<br><small>'+esc(s.date||'')+'</small></span>'}).join('')+'</div>';
  if(el('profileModal'))el('profileModal').classList.remove('hidden');
  let stBtn=el('profileStatementBtn'); if(stBtn) stBtn.onclick=()=>downloadMemberStatement(name);
}
function closeProfile(){if(el('profileModal'))el('profileModal').classList.add('hidden')}
function buildPerPersonHTML(){
  try{
    let per={},perPhone={};data.forEach(r=>{if(!r||!r.name)return;per[r.name]=(per[r.name]||0)+(Number(r.amount)||0);perPhone[r.name]=r.phone||''});
    for(let k in personShots){if(!per[k]){per[k]=0;perPhone[k]=''}}
    let html='';for(let k in per){
      let shots=personShots[k]||[];if(!shots.length){shots=data.filter(r=>r&&r.name===k&&r.photo).map(r=>({date:r.date,photo:r.photo,amount:r.amount}))}
      let shotsHtml='';if(shots.length){let items=shots.map((s,si)=>{let del=isAdmin?'<button type="button" class="shot-del" data-act="del-shot" data-name="'+esc(k)+'" data-idx="'+si+'">x Delete</button>':'';return '<span class="shot-item"><img class="sshot" src="'+esc(s.photo)+'" alt="receipt" data-act="view-shot" data-name="'+esc(k)+'" data-idx="'+si+'">'+del+'<br><small>'+esc(s.date||'')+'</small></span>'}).join('');shotsHtml='<div><small>Screenshots ('+shots.length+')</small><div class="shot-wrap">'+items+'</div></div>'}else shotsHtml='<small style="color:#999">No screenshots yet</small>';
      let btns='';if(isAdmin)btns='<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="add-money-btn" data-act="add-money" data-name="'+esc(k)+'" data-phone="'+esc(perPhone[k]||'')+'">Add Money</button><button type="button" class="add-shot-btn" data-act="add-shot" data-name="'+esc(k)+'">Add Screenshot</button><button type="button" class="action-btn btn-red" data-act="delete-member" data-name="'+esc(k)+'" style="background:#ff4444;color:white;">Delete Member</button><button type="button" class="action-btn btn-blue" data-act="statement" data-name="'+esc(k)+'">Statement</button></div>';
      else btns='<div><small>Eco Level: '+ecoLevelFor(per[k]||0)+'</small></div>';
      html+='<div class="person-total"><div class="person-row"><div class="p-info"><b style="cursor:pointer;text-decoration:underline" data-act="profile" data-name="'+esc(k)+'">'+esc(k)+'</b><br><small>'+memberIdFor(k)+' | '+esc(perPhone[k])+' | Eco: '+ecoLevelFor(per[k]||0)+'</small><br><b class="amt">'+(per[k]||0).toLocaleString()+' UGX</b></div>'+btns+'</div>'+shotsHtml+'</div>'
    }
    return html||'<p style="color:#888">No savings yet</p>'
  }catch(e){return '<p>Error: '+esc(e.message)+'</p>'}
}
function renderChart(){
  let cv=el('growthChart'); if(!cv) return;
  let byMonth={}; data.forEach(r=>{ let m=(r.date||'').slice(0,7); if(!m) return; byMonth[m]=(byMonth[m]||0)+(Number(r.amount)||0); });
  let labels=Object.keys(byMonth).sort(); let vals=labels.map(l=>byMonth[l]);
  if(!labels.length){ cv.style.display='none'; return; }
  cv.style.display='block';
  if(!window.Chart){
    let parent=cv.parentNode; if(parent && !el('chartFallback')){
      let d=document.createElement('div'); d.id='chartFallback';
      d.innerHTML=labels.map((l,i)=>'<p>'+l+' - '+vals[i].toLocaleString()+' UGX</p>').join('');
      parent.appendChild(d);
    }
    return;
  }
  if(window._growthChart) window._growthChart.destroy();
  let ds={}; ds.label='Monthly UGX'; ds.data=vals; ds.backgroundColor='#16a34a';
  let cfg={}; cfg.type='bar'; cfg.data={}; cfg.data.labels=labels; cfg.data.datasets=[ds];
  cfg.options={}; cfg.options.responsive=true; cfg.options.plugins={}; cfg.options.plugins.legend={display:false};
  window._growthChart=new Chart(cv,cfg);
}
function downloadMemberStatement(name){
  if(!window.jspdf) return alert('PDF library not loaded');
  const {jsPDF}=window.jspdf; const doc=new jsPDF();
  let rows=data.filter(r=>r.name===name); let total=rows.reduce((a,b)=>a+(Number(b.amount)||0),0);
  let y=15; doc.setFontSize(16); doc.text('Nakawuka Ssakabusolo - Member Statement',14,y); y+=10; doc.setFontSize(11);
  doc.text('Member: '+name+' ('+memberIdFor(name)+')',14,y); y+=7; doc.text('Total: '+total.toLocaleString()+' UGX | Deposits: '+rows.length+' | Eco: '+ecoLevelFor(total),14,y); y+=10;
  rows.forEach(r=>{ doc.text(r.date+' | '+(Number(r.amount)||0).toLocaleString()+' | Ref: '+(r.ref||''),14,y); y+=7; if(y>270){doc.addPage();y=15} });
  doc.save('Statement_'+name.replace(/\s+/g,'_')+'.pdf');
}
function show(){
  try{
    let q=(el('search')&&el('search').value||'').toLowerCase();let q2=(el('search2')&&el('search2').value||'').toLowerCase();let dateFilter=el('dateFilter')?el('dateFilter').value:'all';let minAmt=el('minAmount')&&el('minAmount').value?Number(el('minAmount').value):0;
    let html='',grand=0,per={}; let now=new Date(); let todayStr=localDateStr(now);
    let today=0,week=0,month=0,year=0;
    let weekStart=new Date(now); weekStart.setDate(now.getDate()-((now.getDay()+6)%7)); weekStart.setHours(0,0,0,0);
    data.forEach(r=>{if(!r)return;let amt=Number(r.amount)||0; grand+=amt; if(r.name)per[r.name]=(per[r.name]||0)+amt; if(r.date===todayStr) today+=amt; let d=new Date((r.date||'')+'T12:00:00'); if(!isNaN(d)){ if(d>=weekStart && d<=now) week+=amt; if(d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear()) month+=amt; if(d.getFullYear()===now.getFullYear()) year+=amt; }});
    let totalShots=0;for(let k in personShots)totalShots+=personShots[k].length;
    if(el('perPerson'))el('perPerson').innerHTML=buildPerPersonHTML();
    let m=el('perPerson2');if(m)m.innerHTML=buildPerPersonHTML();
    if(el('grandTotal'))el('grandTotal').innerText=grand.toLocaleString()+' UGX';
    if(el('memberCount'))el('memberCount').innerText=Object.keys(per).length+' members | '+data.length+' deposits';
    if(el('statMembers'))el('statMembers').innerText=Object.keys(per).length;
    if(el('statDeposits'))el('statDeposits').innerText=data.length;
    if(el('statShots'))el('statShots').innerText=totalShots;
    if(el('statToday'))el('statToday').innerText=today.toLocaleString()+' UGX';
    if(el('statTodayCount'))el('statTodayCount').innerText=data.filter(r=>r.date===todayStr).length+' today';
    if(el('statWeek'))el('statWeek').innerText=week.toLocaleString()+' UGX';
    if(el('statMonth'))el('statMonth').innerText=month.toLocaleString()+' UGX';
    if(el('statYear'))el('statYear').innerText=year.toLocaleString()+' UGX';
    if(el('statAvg'))el('statAvg').innerText=(Object.keys(per).length?Math.round(grand/Object.keys(per).length):0).toLocaleString()+' UGX';
    if(el('announceText')&&announcements)el('announceText').innerText=announcements;
    if(el('meetingText')&&meetingDate)el('meetingText').innerText=meetingDate;
    if(el('announceList')&&announcements)el('announceList').innerHTML='<div class="card">'+esc(announcements)+'<br><small>Meeting: '+esc(meetingDate||'Not set')+'</small></div>';
    let g=goals[0]; if(g){ let pct=Math.min(100,Math.round(grand/g.target*100)); if(el('goalBar'))el('goalBar').style.width=pct+'%'; if(el('goalText'))el('goalText').innerText=g.title+': '+grand.toLocaleString()+' / '+Number(g.target).toLocaleString()+' UGX ('+pct+'%) | Remaining: '+Math.max(0,g.target-grand).toLocaleString()+' UGX'; if(el('goalsList'))el('goalsList').innerHTML='<div class="card"><b>'+esc(g.title)+'</b><br>'+pct+'% complete</div>'; }
    let sorted=Object.keys(per).sort((a,b)=>per[b]-per[a]);
    if(el('statTop'))el('statTop').innerText=sorted[0]?sorted[0]+' - '+per[sorted[0]].toLocaleString():'—';
    let lb=el('leaderboard');
    if(lb){ if(!sorted.length)lb.innerHTML='<p style="color:#888;font-size:13px">No savers yet</p>'; else{ let top10=sorted.slice(0,10); let max=per[top10[0]]||1; lb.innerHTML=top10.map((name,i)=>{let badge=i===0?'GOLD':i===1?'SILVER':'BRONZE';return '<div class="leader-row"><div class="rank '+(i===0?'gold':'')+'">'+(i+1)+'</div><div class="l-info"><b>'+esc(name)+' - '+badge+' | Eco: '+ecoLevelFor(per[name])+'</b><small>'+memberIdFor(name)+' | '+per[name].toLocaleString()+' UGX</small><div class="bar"><i style="width:'+Math.round(per[name]/max*100)+'%"></i></div></div></div>'}).join(''); } }
    let feed=el('activityFeed');
    if(feed){let sortedData=[...data].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,8);feed.innerHTML=sortedData.length?sortedData.map(r=>'<div class="feed-item"><span>'+esc(r.name)+' ('+memberIdFor(r.name)+')</span><small>'+esc(r.date)+' | '+(r.ref||'')+'</small><span class="f-amt">'+(Number(r.amount)||0).toLocaleString()+' UGX</span></div>').join(''):'<p style="color:#888">No activity yet</p>'}
    if(el('reportSummary')) el('reportSummary').innerHTML='<div class="card"><b>Group Summary</b><br>Total: '+grand.toLocaleString()+' UGX<br>Members: '+Object.keys(per).length+'<br>Today: '+today.toLocaleString()+' | Week: '+week.toLocaleString()+' | Month: '+month.toLocaleString()+' | Year: '+year.toLocaleString()+'<br>Audit entries: '+auditLogs.length+'</div>';
    renderChart();
    try{ if(typeof updateLanding==='function') updateLanding(); }catch(e){}
    data.forEach((r,i)=>{
      if(!r)return;
      if(!(r.name||'').toLowerCase().includes(q)&&!(r.name||'').toLowerCase().includes(q2)&&!(r.phone||'').includes(q2))return;
      if(minAmt&&(Number(r.amount)||0)<minAmt)return;
      if(dateFilter!=='all'){let d=new Date((r.date||'')+'T12:00:00');if(dateFilter==='week'){let diff=(now-d)/(1000*60*60*24);if(diff>7||diff<0)return}if(dateFilter==='month'){if(d.getMonth()!==now.getMonth()||d.getFullYear()!==now.getFullYear())return}if(dateFilter==='lastmonth'){let lm=new Date(now.getFullYear(),now.getMonth()-1,1);if(d.getMonth()!==lm.getMonth()||d.getFullYear()!==lm.getFullYear())return}}
      let actions='';if(isAdmin)actions='<td><button type="button" class="action-btn btn-orange" data-act="add-receipt" data-idx="'+i+'">+ Receipt</button><button type="button" class="action-btn btn-blue" data-act="edit" data-idx="'+i+'">Edit</button><button type="button" class="action-btn btn-red" data-act="delete" data-idx="'+i+'">Delete</button><button type="button" class="action-btn btn-blue" data-act="receipt" data-idx="'+i+'">Receipt</button></td>';
      let thumb='No photo';if(r.photo)thumb='<img class="thumb" src="'+esc(r.photo)+'" alt="receipt" data-act="view-record" data-idx="'+i+'">';
      html+='<tr><td>'+thumb+'</td><td><b>'+esc(r.name)+'</b><br><small>'+esc(r.phone)+' | '+(r.memberId||memberIdFor(r.name))+'</small></td><td><b>'+(Number(r.amount)||0).toLocaleString()+'</b></td><td>'+esc(r.date)+'</td><td>'+esc(r.ref||'—')+'</td>'+actions+'</tr>'
    });
    if(el('list'))el('list').innerHTML=html||'<tr><td colspan="6" style="text-align:center">No records found</td></tr>'
  }catch(e){ console.log('Show error:', e.message); }
}
// === END PART 3 ===
// === PART 4 - CLICKS + REPORTS + START ===
document.addEventListener('click',e=>{
  let b=e.target.closest('[data-act]'); if(!b) return;
  if(b.dataset.act==='del-shot'){ e.stopPropagation(); e.preventDefault(); deletePersonShot(b.dataset.name||'', Number(b.dataset.idx)); return; }
  let act=b.dataset.act,idx=b.dataset.idx!==undefined?Number(b.dataset.idx):-1,name=b.dataset.name||'';
  if(act==='add-money')addMoneyToPerson(name,b.dataset.phone||'');
  if(act==='add-shot')addShotForPerson(name);
  if(act==='add-receipt')addReceiptLater(idx);
  if(act==='edit')editRecord(idx);
  if(act==='delete')deleteRecord(idx);
  if(act==='delete-member')deleteMember(name);
  if(act==='statement')downloadMemberStatement(name);
  if(act==='receipt')openReceipt(idx);
  if(act==='profile')openProfile(name);
  if(act==='view-shot'){let s=(personShots[name]||[])[idx];if(s)openViewer(s.photo); else { let ds=data.filter(r=>r.name===name&&r.photo)[idx]; if(ds) openViewer(ds.photo); }}
  if(act==='view-record'){if(data[idx]&&data[idx].photo)openViewer(data[idx].photo)}
});
async function downloadPDF(){
  if(!data.length)return alert('No records yet');
  try{
    const{jsPDF}=window.jspdf;const doc=new jsPDF();let grand=data.reduce((a,b)=>a+(Number(b&&b.amount)||0),0);let per={};data.forEach(r=>{if(!r)return;let k=r.name+' ('+r.phone+')';per[k]=(per[k]||0)+(Number(r.amount)||0)});
    let y=15;doc.setFontSize(18);doc.text('Savings Accounts - Full Report',14,y);y+=10;doc.setFontSize(11);doc.text('Date: '+new Date().toLocaleString(),14,y);y+=10;doc.setFontSize(13);doc.text('Total: '+grand.toLocaleString()+' UGX',14,y);y+=10;doc.setFontSize(12);doc.text('Total For Each Person:',14,y);y+=8;doc.setFontSize(11);
    for(let k in per){let line=doc.splitTextToSize(k+' - '+per[k].toLocaleString()+' UGX',180);doc.text(line,16,y);y+=7*line.length;if(y>270){doc.addPage();y=15}}
    y+=5;doc.setFontSize(12);doc.text('All Records (with Ref):',14,y);y+=8;doc.setFontSize(10);
    data.forEach(r=>{if(!r)return;let line=r.name+' | '+r.phone+' | '+(Number(r.amount)||0).toLocaleString()+' | '+r.date+' | '+(r.ref||'')+' | '+(r.photo?'Yes':'No');let w=doc.splitTextToSize(line,180);doc.text(w,14,y);y+=7*w.length;if(y>270){doc.addPage();y=15}});
    let fn='Savings_'+new Date().toISOString().slice(0,10)+'.pdf';let blob=doc.output('blob');let file=new File([blob],fn,{type:'application/pdf'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'Savings Report',text:'Here is our Savings report'});return}catch(e){}}
    doc.save(fn)
  }catch(err){alert('PDF error: '+err.message)}
}
function downloadCSV(){
  let csv='Name,MemberID,Phone,Money Saved,Date,Ref,Status\n'+data.map(r=>{if(!r)return '';return '"'+String(r.name||'').replace(/"/g,'""')+'","'+(r.memberId||memberIdFor(r.name))+'","'+String(r.phone||'').replace(/"/g,'""')+'",'+(Number(r.amount)||0)+','+(r.date||'')+',"'+(r.ref||'')+'","'+(r.status||'verified')+'"'}).join('\n');
  let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='Savings_Accounts.csv';a.click()
}
try{loadFromCloud();}catch(e){ console.log('Start error:', e.message); }
// === END PART 4 ===

// === SUPABASE SQL - RUN ONCE IN SUPABASE > SQL EDITOR ===
/*
create table if not exists savings_records (id bigint generated always as identity primary key, name text, phone text, amount numeric, date text, photo text, ref text, status text, created_at timestamptz default now());
alter table savings_records disable row level security;
create table if not exists app_state (id int primary key, data jsonb, updated_at timestamptz default now());
alter table app_state disable row level security;
insert into app_state (id, data) values (1, '{}'::jsonb) on conflict (id) do nothing;
*/