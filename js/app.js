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
// === FIXED: Delete screenshot = Delete its money too ===
async function deletePersonShot(name, idx){
  if(!isAdmin) return alert('Members cannot delete. Login as Admin first.');
  if(!confirm('Delete this screenshot AND its money?\n\nThe deposit for this receipt will be removed too. Total will go down.')) return;

  let shot = (personShots[name] || [])[idx];

  // Helper: delete one money record from data + cloud
  async function deleteMoneyRecord(rec){
    if(!rec) return;
    if(rec.photo) await deleteFromStorage(rec.photo);
    if(rec._cloudId && supabaseClient){
      try{ await supabaseClient.from('savings_records').delete().eq('id', rec._cloudId); }catch(e){ console.log(e.message); }
    }
    let di = data.indexOf(rec);
    if(di >= 0) data.splice(di, 1);
  }

  // Case 1: screenshot lives in personShots
  if(shot){
    if(shot.photo) await deleteFromStorage(shot.photo);
    personShots[name].splice(idx, 1);
    // 1a. Find the money record with the SAME photo - delete that money
    let rec = data.find(r => r.name === name && r.photo === shot.photo);
    if(rec){
      await deleteMoneyRecord(rec);
    } else {
      // 1b. No matching photo (extra screenshot) - delete the LATEST deposit for this person
      // So money still goes with the screenshot
      let personRecs = data.filter(r => r.name === name);
      let latest = personRecs[personRecs.length - 1];
      if(latest) await deleteMoneyRecord(latest);
    }
    // Clear any other record still pointing to same photo
    data.forEach(r => { if(r.name === name && r.photo === shot.photo) r.photo = ''; });
    await saveAll(); show(); if(currentProfile === name) openProfile(name);
    alert('Deleted screenshot + its money. Total updated.');
    return;
  }

  // Case 2: screenshot lives in data only (old records / fallback)
  let dataShots = data.filter(r => r.name === name && r.photo);
  let rec2 = dataShots[idx];
  if(rec2){
    await deleteMoneyRecord(rec2);
    if(personShots[name]) personShots[name] = personShots[name].filter(s => s.photo !== rec2.photo);
    await saveAll(); show(); if(currentProfile === name) openProfile(name);
    alert('Deleted screenshot + its money. Total updated.');
    return;
  }

  alert('Screenshot not found - refresh and try again');
}