// === PART 1 of 2 - SUPABASE + SAVE + CLOUD SYNC ===
const SUPABASE_URL = "https://yhcltibuprvtfavxpnlo.supabase.co";
const SUPABASE_KEY = "sb_publishable_fPXk5pRTT_e05cCBFUKMtg_D7OtjeDQ";
let supabaseClient = null;
try{
  if(window.supabase){
    supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  }
}catch(e){ console.log("Supabase init failed", e); }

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
  }catch(e){
    console.log("Supabase upload failed, using local:", e.message);
    return dataUrl;
  }
}

// Delete a screenshot file from Supabase Storage too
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

window.onerror=function(m,s,l,c){var b=document.getElementById('errBox');if(b){b.style.display='block';b.textContent='Error: '+m+' (line '+l+')';}return false;};
function el(id){return document.getElementById(id)}
let ADMIN_PASS=localStorage.getItem('adminPass')||"1234";const SECRET_LINK_KEY="uzair2026";
let data=[];let personShots={};let announcements=localStorage.getItem('announceText')||'';let meetingDate=localStorage.getItem('meetingDate')||'';
try{data=JSON.parse(localStorage.getItem('savingsAccounts')||'[]');if(!Array.isArray(data))data=[]}catch(e){data=[]}
try{personShots=JSON.parse(localStorage.getItem('savingsPersonShots')||'{}');if(typeof personShots!=='object'||!personShots)personShots={}}catch(e){personShots={}}
let editingIndex=-1,receiptForIndex=-1,shotForPerson='',isAdmin=false,currentProfile='';
try{if(el('date'))el('date').valueAsDate=new Date();}catch(e){}

// === DARK MODE REMOVED - Force light mode, no loss ===
try{localStorage.removeItem('darkMode');document.body.classList.remove('dark');}catch(e){}
function toggleDark(){document.body.classList.remove('dark');try{localStorage.removeItem('darkMode');}catch(e){}}

function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

// === SAVE ALL - Local backup + Cloud sync, NO LOSS ===
let isSyncing=false;
async function saveAll(){
  try{localStorage.setItem('savingsAccounts',JSON.stringify(data));localStorage.setItem('savingsPersonShots',JSON.stringify(personShots))}catch(e){alert('Storage full! Photo too big.')}
  if(!supabaseClient || isSyncing) return;
  isSyncing=true;
  try{
    for(let r of data){
      if(!r._cloudId){
        let res=await supabaseClient.from('savings_records').insert({name:r.name,phone:r.phone,amount:r.amount,date:r.date,photo:r.photo}).select().single();
        if(res.data) r._cloudId=res.data.id;
        else if(res.error) console.log('Cloud insert failed',res.error.message);
      } else {
        await supabaseClient.from('savings_records').update({name:r.name,phone:r.phone,amount:r.amount,date:r.date,photo:r.photo}).eq('id',r._cloudId);
      }
    }
    try{localStorage.setItem('savingsAccounts',JSON.stringify(data));}catch(e){}
  }catch(e){console.log('Cloud sync failed, local kept',e.message)}
  isSyncing=false;
}

// === FIXED loadFromCloud - Cloud is TRUTH. If cloud is empty, it means wiped - DO NOT re-upload local ===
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
          let ins=await supabaseClient.from('savings_records').insert({name:r.name,phone:r.phone,amount:r.amount,date:r.date,photo:r.photo}).select().single();
          if(ins.data) r._cloudId=ins.data.id;
        }
        let res2=await supabaseClient.from('savings_records').select('*').order('id',{ascending:true});
        if(res2.data) cloud=res2.data;
      }
      data=cloud.map(c=>({name:c.name,phone:c.phone,amount:c.amount,date:c.date,photo:c.photo,_cloudId:c.id}));
      try{localStorage.setItem('savingsAccounts',JSON.stringify(data));}catch(e){}
    } else {
      // FIXED: Cloud empty = wiped on purpose. Do NOT call saveAll() here, or wipe will undo itself.
      // Only clear local if cloud was deliberately wiped AND local still has _cloudId records (old cloud data)
      // If user is on a fresh phone with local data but cloud is empty (first ever sync), keep local for now and show it.
      // Wipe is done via Delete All buttons which already clear local + cloud, so we just show local as-is.
      console.log('Cloud empty - showing local, NOT re-uploading (wipe-safe)');
    }
  }catch(e){console.log('Load cloud error, using local',e.message)}
  show();
}

function changeAdminPass(){if(!isAdmin)return alert('Admin only');let np=el('newPassInput').value.trim();if(np.length<4)return alert('Password must be 4+ chars');ADMIN_PASS=np;localStorage.setItem('adminPass',np);alert('Admin password changed! New: '+np);el('newPassInput').value=''}
function saveAnnouncement(){if(!isAdmin)return alert('Admin only');let t=el('announceInput').value.trim();let m=el('meetingInput').value;if(t){announcements=t;localStorage.setItem('announceText',t)}if(m){meetingDate=m;localStorage.setItem('meetingDate',m)}show();alert('Announcement saved!')}
async function shareWhatsApp(){
  let grand=data.reduce((a,b)=>a+(Number(b&&b.amount)||0),0);
  let per={};
  data.forEach(r=>{if(!r||!r.name)return;per[r.name]=(per[r.name]||0)+(Number(r.amount)||0)});
  let sorted=Object.keys(per).sort((a,b)=>per[b]-per[a]);
  let lines=sorted.map((n,i)=>(i+1)+". "+n+" - "+per[n].toLocaleString()+" UGX").join("\n");
  let txt="*SAVINGS ACCOUNTS - Nakawuka Ssakabusolo*\n";
  txt+="Save today, shine tomorrow\n";
  txt+="--------------------------\n";
  txt+="*TOTAL GROUP:* "+grand.toLocaleString()+" UGX\n";
  txt+="*Members:* "+Object.keys(per).length+" | *Deposits:* "+data.length+"\n";
  if(meetingDate) txt+="*Next Meeting:* "+meetingDate+"\n";
  if(announcements) txt+="\n*Announcement:* "+announcements+"\n";
  txt+="\n*TOTAL FOR EACH PERSON:*\n"+(lines||"No savings yet")+"\n";
  txt+="\nCheck your total in the app:\nhttps://hwylhuzail.github.io/saving-accounts/\n";
  txt+="\nPlease confirm your total. If wrong, tell Admin now.";
  try{
    if(navigator.share){
      await navigator.share({title:'Savings Accounts - Nakawuka Ssakabusolo', text:txt, url:'https://hwylhuzail.github.io/saving-accounts/'});
      return;
    }
  }catch(e){}
  window.open('https://wa.me/?text='+encodeURIComponent(txt),'_blank');
}
function exportBackup(){let obj={data,personShots,announcements,meetingDate,exported:new Date().toISOString()};let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}));a.download='Savings_Backup_'+new Date().toISOString().slice(0,10)+'.json';a.click();alert('Backup downloaded! Keep it safe.')}
function printLastReceipt(){if(!data.length)return alert('No records');let r=data[data.length-1];let w=window.open('','_blank');w.document.write('<h2>Savings Receipt</h2><p>Group: Nakawuka Ssakabusolo</p><p>Name: '+esc(r.name)+'</p><p>Phone: '+esc(r.phone)+'</p><p>Amount: '+(Number(r.amount)||0).toLocaleString()+' UGX</p><p>Date: '+esc(r.date)+'</p><p>Thank you for saving!</p>');w.print()}
function compressDataURL(d,cb){if(!d||!d.startsWith('data:image'))return cb(d);let img=new Image();img.onload=()=>{let w=img.width,h=img.height,s=Math.min(1,500/w,900/h);w=Math.round(w*s);h=Math.round(h*s);let c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);cb(c.toDataURL('image/jpeg',0.55))};img.onerror=()=>cb(d);img.src=d}
function fileToCompressedDataURL(f,cb){let r=new FileReader();r.onload=e=>compressDataURL(e.target.result,cb);r.readAsDataURL(f)}
function openViewer(src){el('viewerImg').src=src;el('imgViewer').classList.add('open')}
function closeViewer(){el('imgViewer').classList.remove('open');el('viewerImg').src=''}
function toggleMenu(){el('sideMenu').classList.toggle('open');el('menuOverlay').classList.toggle('show')}
function goTo(n){['dashboard','add','members','records','downloads','about'].forEach(s=>{let e=el('sec-'+s);if(e)e.classList.add('hidden')});let t=el('sec-'+n);if(t)t.classList.remove('hidden');if(el('sideMenu').classList.contains('open'))toggleMenu();window.scrollTo({top:0,behavior:'smooth'})}
function enterAsMember(){isAdmin=false;el('loginScreen').classList.add('hidden');el('main').classList.remove('hidden');el('modeBadge').innerHTML='MEMBER VIEW - VIEW ONLY';el('modeBadge').className='badge badge-member';el('addFormCard').classList.add('hidden');el('actionHead').classList.add('hidden');if(el('announceForm'))el('announceForm').classList.add('hidden');goTo('dashboard');show()}
function login(){if(el('passInput').value===ADMIN_PASS){isAdmin=true;el('loginScreen').classList.add('hidden');el('main').classList.remove('hidden');el('modeBadge').innerHTML='ADMIN MODE - YOU CAN EDIT';el('modeBadge').className='badge badge-admin';el('addFormCard').classList.remove('hidden');el('actionHead').classList.remove('hidden');if(el('announceForm'))el('announceForm').classList.remove('hidden');goTo('dashboard');show()}else alert('Wrong password!')}
function logout(){el('main').classList.add('hidden');el('loginScreen').classList.remove('hidden');el('passInput').value='';if(el('sideMenu').classList.contains('open'))toggleMenu()}
// === END OF PART 1 - Continue with PART 2 below ===
// === PART 2 of 2 - RECORDS + DISPLAY + DOWNLOADS ===
function saveRecord(){if(!isAdmin)return alert('Members cannot add.');let name=el('name').value.trim(),phone=el('phone').value.trim(),amount=Number(el('amount').value),date=el('date').value;if(!name||!phone)return alert('Add name and phone');if(!amount||amount<1000)return alert('Minimum 1,000 UGX');if(!date)return alert('Add date');let file=el('photo').files[0];let doSave=async (photoData)=>{let finalPhoto=photoData||'';if(finalPhoto && finalPhoto.startsWith('data:image')){finalPhoto=await uploadScreenshot(finalPhoto);}if(editingIndex>=0){let old=data[editingIndex].photo||'';if(finalPhoto && old && old!==finalPhoto) await deleteFromStorage(old);data[editingIndex]={name,phone,amount,date,photo:finalPhoto||old,_cloudId:data[editingIndex]._cloudId};alert('Updated!')}else{data.push({name,phone,amount,date,photo:finalPhoto||''});alert('Saved: '+amount.toLocaleString()+' UGX for '+name)}if(finalPhoto){if(!personShots[name])personShots[name]=[];if(!personShots[name].some(s=>s.photo===finalPhoto))personShots[name].push({date,photo:finalPhoto,amount})}await saveAll();cancelEdit();show();goTo('dashboard')};if(file)fileToCompressedDataURL(file,doSave);else doSave('')}
function addMoneyToPerson(name,phone){if(!isAdmin)return alert('Members cannot add.');cancelEdit();el('name').value=name;el('phone').value=phone;el('amount').value='';try{el('date').valueAsDate=new Date();}catch(e){}el('formTitle').innerText='Add Money to: '+name;el('saveBtn').innerText='Add Money to '+name;goTo('add')}
function addShotForPerson(name){if(!isAdmin)return alert('Members cannot add.');shotForPerson=name;el('personShotPicker').click()}
if(el('personShotPicker'))el('personShotPicker').addEventListener('change',function(){let file=this.files[0];if(!file||!shotForPerson)return;let p=this;fileToCompressedDataURL(file,async (pd)=>{let url=await uploadScreenshot(pd);if(!personShots[shotForPerson])personShots[shotForPerson]=[];personShots[shotForPerson].push({date:new Date().toISOString().slice(0,10),photo:url,amount:''});await saveAll();show();alert('Screenshot added for '+shotForPerson+' - saved to Supabase!');shotForPerson='';p.value=''})});

// === FIXED: Delete screenshot = Delete its MONEY too ===
async function deletePersonShot(name,idx){
  if(!isAdmin) return alert('Members cannot delete. Login as Admin first.');
  if(!confirm('Delete this screenshot AND its money?\n\nThe deposit for this receipt will be removed too. Total will go down.')) return;
  // Helper: delete one money record from site + Supabase table + Storage
  async function deleteMoneyRecord(rec){
    if(!rec) return;
    if(rec.photo) await deleteFromStorage(rec.photo);
    if(rec._cloudId && supabaseClient){
      try{ await supabaseClient.from('savings_records').delete().eq('id', rec._cloudId); }catch(e){ console.log(e.message); }
    }
    let di = data.indexOf(rec);
    if(di >= 0) data.splice(di, 1);
  }
  let shot = (personShots[name] || [])[idx];
  // Case 1: screenshot in personShots
  if(shot){
    if(shot.photo) await deleteFromStorage(shot.photo);
    personShots[name].splice(idx,1);
    // 1a. Find money record with SAME photo - delete that money
    let rec = data.find(r => r.name === name && r.photo === shot.photo);
    if(rec){
      await deleteMoneyRecord(rec);
    } else {
      // 1b. No matching photo (extra screenshot) - delete LATEST deposit for this person so money still goes
      let personRecs = data.filter(r => r.name === name);
      let latest = personRecs[personRecs.length - 1];
      if(latest) await deleteMoneyRecord(latest);
    }
    await saveAll(); show(); if(currentProfile===name) openProfile(name);
    alert('Deleted screenshot + its money. Total updated.');
    return;
  }
  // Case 2: screenshot in data only (old records / fallback)
  let dataShots = data.filter(r=>r.name===name && r.photo);
  let rec2 = dataShots[idx];
  if(rec2){
    await deleteMoneyRecord(rec2);
    if(personShots[name]) personShots[name] = personShots[name].filter(s=>s.photo!==rec2.photo);
    await saveAll(); show(); if(currentProfile===name) openProfile(name);
    alert('Deleted screenshot + its money. Total updated.');
    return;
  }
  alert('Screenshot not found - refresh and try again');
}

// === DELETE ALL - Now follows same rule: screenshot gone = money gone ===
async function deleteAllScreenshotsSite(){
  if(!isAdmin) return alert('Admin only - Login as Admin first');
  if(!confirm('Delete ALL screenshots AND ALL money?\n\nNew rule: screenshot gone = money gone. This will delete every deposit.')) return;
  try{
    if(supabaseClient){
      let list = await supabaseClient.storage.from('receipts').list('', { limit: 1000 });
      let names = (list.data||[]).map(f=>f.name);
      if(names.length) await supabaseClient.storage.from('receipts').remove(names);
      await supabaseClient.from('savings_records').delete().neq('id', -999999);
    }
  }catch(e){ console.log('Storage wipe failed', e.message); }
  personShots = {};
  data = [];
  try{ localStorage.setItem('savingsPersonShots', JSON.stringify({})); }catch(e){}
  try{ localStorage.setItem('savingsAccounts', JSON.stringify([])); }catch(e){}
  await saveAll(); show();
  alert('All screenshots + all money deleted from site + Supabase.');
}
async function deleteAllRecordsSite(){
  if(!isAdmin) return alert('Admin only');
  if(prompt('Type DELETE to delete ALL records:')!=='DELETE') return alert('Cancelled');
  if(!confirm('Delete ALL records? Money + screenshots gone from site + Supabase. Cannot be undone unless you have backup.')) return;
  try{
    if(supabaseClient){
      let list = await supabaseClient.storage.from('receipts').list('', { limit: 1000 });
      let names = (list.data||[]).map(f=>f.name);
      if(names.length) await supabaseClient.storage.from('receipts').remove(names);
      await supabaseClient.from('savings_records').delete().neq('id', -999999);
    }
  }catch(e){ console.log('Cloud wipe failed', e.message); }
  data = []; personShots = {};
  try{ localStorage.setItem('savingsAccounts', JSON.stringify([])); }catch(e){}
  try{ localStorage.setItem('savingsPersonShots', JSON.stringify({})); }catch(e){}
  await saveAll(); show();
  alert('All records deleted from site + Supabase.');
}

function editRecord(i){if(!isAdmin)return alert('Members cannot edit.');editingIndex=i;let r=data[i];el('name').value=r.name;el('phone').value=r.phone;el('amount').value=r.amount;el('date').value=r.date;el('formTitle').innerText='Editing: '+r.name;el('saveBtn').innerText='Update Record';el('cancelEditBtn').classList.remove('hidden');goTo('add')}
function cancelEdit(){editingIndex=-1;el('name').value='';el('phone').value='';el('amount').value='';el('photo').value='';try{el('date').valueAsDate=new Date();}catch(e){}el('formTitle').innerText='Add New Saving';el('saveBtn').innerText='Save Record';el('cancelEditBtn').classList.add('hidden')}
function addReceiptLater(i){if(!isAdmin)return alert('Members cannot add.');receiptForIndex=i;el('receiptPicker').click()}
if(el('restorePicker'))el('restorePicker').addEventListener('change',function(){let f=this.files[0];if(!f)return;let r=new FileReader();r.onload=async e=>{try{let o=JSON.parse(e.target.result);if(o.data)data=o.data;if(o.personShots)personShots=o.personShots;if(o.announcements){announcements=o.announcements;localStorage.setItem('announceText',announcements)}if(o.meetingDate){meetingDate=o.meetingDate;localStorage.setItem('meetingDate',meetingDate)}await saveAll();show();alert('Backup restored!')}catch(err){alert('Invalid backup file')}};r.readAsText(f);this.value=''});
if(el('receiptPicker'))el('receiptPicker').addEventListener('change',function(){let file=this.files[0];if(!file||receiptForIndex<0)return;let p=this;fileToCompressedDataURL(file,async (pd)=>{let url=await uploadScreenshot(pd);let old=data[receiptForIndex].photo||'';if(old && old!==url) await deleteFromStorage(old);data[receiptForIndex].photo=url;let nm=data[receiptForIndex].name;if(!personShots[nm])personShots[nm]=[];if(!personShots[nm].some(s=>s.photo===url))personShots[nm].push({date:data[receiptForIndex].date,photo:url,amount:data[receiptForIndex].amount});await saveAll();show();alert('Receipt added! Saved to Supabase');receiptForIndex=-1;p.value=''})});
async function deleteRecord(i){if(!isAdmin)return alert('Members cannot delete.');if(prompt('Enter Admin Password to delete:')!==ADMIN_PASS)return alert('Wrong password');if(!confirm('Delete this record?'))return;let rec=data[i];let cloudId=rec&&rec._cloudId;if(rec && rec.photo) await deleteFromStorage(rec.photo);data.splice(i,1);if(cloudId && supabaseClient){try{await supabaseClient.from('savings_records').delete().eq('id',cloudId);}catch(e){console.log(e.message)}}await saveAll();show()}
function compressAllOldScreenshots(){if(!confirm('Compress all old screenshots? Money will NOT be deleted.'))return;let tasks=[];data.forEach((r,i)=>{if(r.photo)tasks.push({type:'data',i})});for(let n in personShots)personShots[n].forEach((s,idx)=>{if(s.photo)tasks.push({type:'shot',name:n,idx})});if(!tasks.length)return alert('No screenshots to compress.');let done=0;tasks.forEach(t=>{let src=t.type==='data'?data[t.i].photo:personShots[t.name][t.idx].photo;compressDataURL(src,c=>{if(t.type==='data')data[t.i].photo=c;else personShots[t.name][t.idx].photo=c;done++;if(done===tasks.length){saveAll();show();alert('Done! Compressed '+done)}})})}
function openProfile(name){currentProfile=name;let total=0;let phone='';data.forEach(r=>{if(r.name===name){total+=(Number(r.amount)||0);phone=r.phone}});let hist=data.filter(r=>r.name===name);let shots=personShots[name]||[];el('profileName').innerText=name;el('profilePhone').innerText=phone;el('profileTotal').innerText='Total: '+total.toLocaleString()+' UGX';let badge='';if(total>=500000)badge='<span class="badge-gold">GOLD SAVER - 500k+</span>';else if(total>=200000)badge='<span class="badge-silver">SILVER SAVER - 200k+</span>';else if(total>=50000)badge='<span class="badge-gold">RISING SAVER</span>';el('profileBadge').innerHTML=badge;el('profileHistory').innerHTML='<h4>History ('+hist.length+')</h4>'+hist.map(r=>'<p>'+esc(r.date)+' - '+(Number(r.amount)||0).toLocaleString()+' UGX</p>').join('');el('profileShots').innerHTML='<h4>Screenshots ('+shots.length+')</h4><div class="shot-wrap">'+shots.map((s,si)=>{let del=isAdmin?'<button type="button" class="shot-del" data-act="del-shot" data-name="'+esc(name)+'" data-idx="'+si+'">x Delete</button>':'';return '<span class="shot-item"><img class="sshot" src="'+esc(s.photo)+'" data-act="view-shot" data-name="'+esc(name)+'" data-idx="'+si+'">'+del+'<br><small>'+esc(s.date||'')+'</small></span>'}).join('')+'</div>';el('profileModal').classList.remove('hidden')}
function closeProfile(){el('profileModal').classList.add('hidden')}
function buildPerPersonHTML(){try{let per={},perPhone={};data.forEach(r=>{if(!r||!r.name)return;per[r.name]=(per[r.name]||0)+(Number(r.amount)||0);perPhone[r.name]=r.phone||''});for(let k in personShots){if(!per[k]){per[k]=0;perPhone[k]=''}}
let html='';for(let k in per){let shots=personShots[k]||[];if(!shots.length){shots=data.filter(r=>r&&r.name===k&&r.photo).map(r=>({date:r.date,photo:r.photo,amount:r.amount}))}
let shotsHtml='';if(shots.length){let items=shots.map((s,si)=>{let del=isAdmin?'<button type="button" class="shot-del" data-act="del-shot" data-name="'+esc(k)+'" data-idx="'+si+'">x Delete</button>':'';return '<span class="shot-item"><img class="sshot" src="'+esc(s.photo)+'" alt="receipt" data-act="view-shot" data-name="'+esc(k)+'" data-idx="'+si+'">'+del+'<br><small>'+esc(s.date||'')+'</small></span>'}).join('');shotsHtml='<div><small>Screenshots ('+shots.length+')</small><div class="shot-wrap">'+items+'</div></div>'}else shotsHtml='<small style="color:#999">No screenshots yet</small>';
let btns='';if(isAdmin)btns='<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="add-money-btn" data-act="add-money" data-name="'+esc(k)+'" data-phone="'+esc(perPhone[k]||'')+'">Add Money</button><button type="button" class="add-shot-btn" data-act="add-shot" data-name="'+esc(k)+'">Add Screenshot</button></div>';
html+='<div class="person-total"><div class="person-row"><div class="p-info"><b style="cursor:pointer;text-decoration:underline" data-act="profile" data-name="'+esc(k)+'">'+esc(k)+'</b><br><small>'+esc(perPhone[k])+'</small><br><b class="amt">'+(per[k]||0).toLocaleString()+' UGX</b></div>'+btns+'</div>'+shotsHtml+'</div>'}
return html||'<p style="color:#888">No savings yet</p>'}catch(e){return '<p>Error: '+esc(e.message)+'</p>'}}
function show(){try{let q=(el('search')&&el('search').value||'').toLowerCase();let q2=(el('search2')&&el('search2').value||'').toLowerCase();let dateFilter=el('dateFilter')?el('dateFilter').value:'all';let minAmt=el('minAmount')&&el('minAmount').value?Number(el('minAmount').value):0;let html='',grand=0,per={};data.forEach(r=>{if(!r)return;grand+=Number(r.amount)||0;if(r.name)per[r.name]=(per[r.name]||0)+(Number(r.amount)||0)});let totalShots=0;for(let k in personShots)totalShots+=personShots[k].length;if(el('perPerson'))el('perPerson').innerHTML=buildPerPersonHTML();let m=el('perPerson2');if(m)m.innerHTML=buildPerPersonHTML();if(el('grandTotal'))el('grandTotal').innerText=grand.toLocaleString()+' UGX';if(el('memberCount'))el('memberCount').innerText=Object.keys(per).length+' members | '+data.length+' deposits';if(el('statMembers'))el('statMembers').innerText=Object.keys(per).length;if(el('statDeposits'))el('statDeposits').innerText=data.length;if(el('statShots'))el('statShots').innerText=totalShots;
if(el('announceText')&&announcements)el('announceText').innerText=announcements;if(el('meetingText')&&meetingDate)el('meetingText').innerText=meetingDate;
let sorted=Object.keys(per).sort((a,b)=>per[b]-per[a]).slice(0,3);let lb=el('leaderboard');if(lb){if(!sorted.length)lb.innerHTML='<p style="color:#888;font-size:13px">No savers yet</p>';else{let max=per[sorted[0]]||1;lb.innerHTML=sorted.map((name,i)=>{let badge=i===0?'GOLD':i===1?'SILVER':'BRONZE';return '<div class="leader-row"><div class="rank '+(i===0?'gold':'')+'">'+(i+1)+'</div><div class="l-info"><b>'+esc(name)+' - '+badge+'</b><small>'+per[name].toLocaleString()+' UGX</small><div class="bar"><i style="width:'+Math.round(per[name]/max*100)+'%"></i></div></div></div>'}).join('')}};
let feed=el('activityFeed');if(feed){let sortedData=[...data].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,8);feed.innerHTML=sortedData.length?sortedData.map(r=>'<div class="feed-item"><span>'+esc(r.name)+'</span><small>'+esc(r.date)+'</small><span class="f-amt">'+(Number(r.amount)||0).toLocaleString()+' UGX</span></div>').join(''):'<p style="color:#888">No activity yet</p>'}let now=new Date();data.forEach((r,i)=>{if(!r)return;if(!(r.name||'').toLowerCase().includes(q)&&!(r.name||'').toLowerCase().includes(q2)&&!(r.phone||'').includes(q2))return;if(minAmt&&(Number(r.amount)||0)<minAmt)return;if(dateFilter!=='all'){let d=new Date(r.date);if(dateFilter==='week'){let diff=(now-d)/(1000*60*60*24);if(diff>7||diff<0)return}if(dateFilter==='month'){if(d.getMonth()!==now.getMonth()||d.getFullYear()!==now.getFullYear())return}if(dateFilter==='lastmonth'){let lm=new Date(now.getFullYear(),now.getMonth()-1,1);if(d.getMonth()!==lm.getMonth()||d.getFullYear()!==lm.getFullYear())return}}let actions='';if(isAdmin)actions='<td><button type="button" class="action-btn btn-orange" data-act="add-receipt" data-idx="'+i+'">+ Receipt</button><button type="button" class="action-btn btn-blue" data-act="edit" data-idx="'+i+'">Edit</button><button type="button" class="action-btn btn-red" data-act="delete" data-idx="'+i+'">Delete</button></td>';let thumb='No photo';if(r.photo)thumb='<img class="thumb" src="'+esc(r.photo)+'" alt="receipt" data-act="view-record" data-idx="'+i+'">';html+='<tr><td>'+thumb+'</td><td><b>'+esc(r.name)+'</b><br><small>'+esc(r.phone)+'</small></td><td><b>'+(Number(r.amount)||0).toLocaleString()+'</b></td><td>'+esc(r.date)+'</td>'+actions+'</tr>'});if(el('list'))el('list').innerHTML=html||'<tr><td colspan="5" style="text-align:center">No records found</td></tr>'}catch(e){let b=el('errBox');if(b){b.style.display='block';b.textContent='Show error: '+e.message}} }

// === FIXED CLICK HANDLER - Delete wins over View ===
document.addEventListener('click',e=>{
  let b=e.target.closest('[data-act]');
  if(!b) return;
  if(b.dataset.act==='del-shot'){ e.stopPropagation(); e.preventDefault(); deletePersonShot(b.dataset.name||'', Number(b.dataset.idx)); return; }
  let act=b.dataset.act,idx=b.dataset.idx!==undefined?Number(b.dataset.idx):-1,name=b.dataset.name||'';
  if(act==='add-money')addMoneyToPerson(name,b.dataset.phone||'');
  if(act==='add-shot')addShotForPerson(name);
  if(act==='add-receipt')addReceiptLater(idx);
  if(act==='edit')editRecord(idx);
  if(act==='delete')deleteRecord(idx);
  if(act==='profile')openProfile(name);
  if(act==='view-shot'){let s=(personShots[name]||[])[idx];if(s)openViewer(s.photo); else { let ds=data.filter(r=>r.name===name&&r.photo)[idx]; if(ds) openViewer(ds.photo); }}
  if(act==='view-record'){if(data[idx]&&data[idx].photo)openViewer(data[idx].photo)}
});
async function downloadPDF(){if(!data.length)return alert('No records yet');try{const{jsPDF}=window.jspdf;const doc=new jsPDF();let grand=data.reduce((a,b)=>a+(Number(b&&b.amount)||0),0);let per={};data.forEach(r=>{if(!r)return;let k=r.name+' ('+r.phone+')';per[k]=(per[k]||0)+(Number(r.amount)||0)});let y=15;doc.setFontSize(18);doc.text('Savings Accounts - Full Report',14,y);y+=10;doc.setFontSize(11);doc.text('Date: '+new Date().toLocaleString(),14,y);y+=10;doc.setFontSize(13);doc.text('Total: '+grand.toLocaleString()+' UGX',14,y);y+=10;doc.setFontSize(12);doc.text('Total For Each Person:',14,y);y+=8;doc.setFontSize(11);for(let k in per){let line=doc.splitTextToSize(k+' - '+per[k].toLocaleString()+' UGX',180);doc.text(line,16,y);y+=7*line.length;if(y>270){doc.addPage();y=15}}y+=5;doc.setFontSize(12);doc.text('All Records:',14,y);y+=8;doc.setFontSize(10);data.forEach(r=>{if(!r)return;let line=r.name+' | '+r.phone+' | '+(Number(r.amount)||0).toLocaleString()+' | '+r.date+' | '+(r.photo?'Yes':'No');let w=doc.splitTextToSize(line,180);doc.text(w,14,y);y+=7*w.length;if(y>270){doc.addPage();y=15}});let fn='Savings_'+new Date().toISOString().slice(0,10)+'.pdf';let blob=doc.output('blob');let file=new File([blob],fn,{type:'application/pdf'});if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'Savings Report',text:'Here is our Savings report'});return}catch(e){}}doc.save(fn)}catch(err){alert('PDF error: '+err.message)}}
function downloadCSV(){let csv='Name,Phone,Money Saved,Date\n'+data.map(r=>{if(!r)return '';return '"'+String(r.name||'').replace(/"/g,'""')+'","'+String(r.phone||'').replace(/"/g,'""')+'",'+(Number(r.amount)||0)+','+(r.date||'')}).join('\n');let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='Savings_Accounts.csv';a.click()}
try{if(new URLSearchParams(window.location.search).get('admin')===SECRET_LINK_KEY){el('hiddenAdmin').classList.remove('hidden')}}catch(e){}
try{loadFromCloud();}catch(e){let b=el('errBox');if(b){b.style.display='block';b.textContent='Start error: '+e.message}}