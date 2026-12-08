const ADMIN_PASS = "1234";
const SECRET_LINK_KEY = "uzair2026";
let data = [];
let personShots = {};
try {
  data = JSON.parse(localStorage.getItem('savingsAccounts') || '[]');
} catch (e) { data = []; }
try {
  personShots = JSON.parse(localStorage.getItem('savingsPersonShots') || '{}');
} catch (e) { personShots = {}; }

let editingIndex = -1;
let receiptForIndex = -1;
let shotForPerson = '';
let isAdmin = false;
document.getElementById('date').valueAsDate = new Date();

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
}
function safeAttr(s) {
  return esc(s).replace(/"/g, '&quot;');
}
function saveAll() {
  try {
    localStorage.setItem('savingsAccounts', JSON.stringify(data));
    localStorage.setItem('savingsPersonShots', JSON.stringify(personShots));
  } catch (e) {
    alert('Storage full! Photo too big. Try smaller photo.');
  }
}
function compressDataURL(dataURL, cb) {
  if (!dataURL || !dataURL.startsWith('data:image')) {
    return cb(dataURL);
  }
  let img = new Image();
  img.onload = () => {
    let maxW = 500;
    let maxH = 900;
    let w = img.width;
    let h = img.height;
    let scale = Math.min(1, maxW / w, maxH / h);
    w = Math.round(w * scale);
    h = Math.round(h * scale);
    let canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    cb(canvas.toDataURL('image/jpeg', 0.55));
  };
  img.onerror = () => cb(dataURL);
  img.src = dataURL;
}
function fileToCompressedDataURL(file, cb) {
  let reader = new FileReader();
  reader.onload = (e) => {
    compressDataURL(e.target.result, cb);
  };
  reader.readAsDataURL(file);
}
let isCompressing = false;
function compressAllOldScreenshots() {
  if (isCompressing) return;
  if (!confirm('Compress all old screenshots? Money will NOT be deleted.')) return;
  isCompressing = true;
  let tasks = [];
  data.forEach((r, i) => {
    if (r.photo) tasks.push({ type: 'data', i });
  });
  for (let name in personShots) {
    personShots[name].forEach((s, idx) => {
      if (s.photo) tasks.push({ type: 'shot', name, idx });
    });
  }
  if (tasks.length === 0) {
    alert('No screenshots to compress.');
    isCompressing = false;
    return;
  }
  let done = 0;
  tasks.forEach((t) => {
    let src = t.type === 'data'
      ? data[t.i].photo
      : personShots[t.name][t.idx].photo;
    compressDataURL(src, (compressed) => {
      if (t.type === 'data') data[t.i].photo = compressed;
      else personShots[t.name][t.idx].photo = compressed;
      done++;
      if (done === tasks.length) {
        saveAll();
        show();
        isCompressing = false;
        alert('Done! Compressed ' + done + ' screenshots.');
      }
    });
  });
}
(function migrateOldPhotos() {
  let changed = false;
  data.forEach((r) => {
    if (r.photo) {
      if (!personShots[r.name]) personShots[r.name] = [];
      let already = personShots[r.name].some((s) => s.photo === r.photo);
      if (!already) {
        personShots[r.name].push({
          date: r.date,
          photo: r.photo,
          amount: r.amount
        });
        changed = true;
      }
    }
  });
  if (changed) saveAll();
})();
function countScreenshotsFor(name) {
  let fromGallery = (personShots[name] || []).length;
  let fromRecords = data.filter((r) => r.name === name && r.photo).length;
  return Math.max(fromGallery, fromRecords);
}
(function () {
  let params = new URLSearchParams(window.location.search);
  if (params.get('admin') === SECRET_LINK_KEY) {
    document.getElementById('hiddenAdmin').classList.remove('hidden');
  }
})();
function openViewer(src) {
  document.getElementById('viewerImg').src = src;
  document.getElementById('imgViewer').classList.add('open');
}
function closeViewer() {
  document.getElementById('imgViewer').classList.remove('open');
  document.getElementById('viewerImg').src = '';
}
function toggleMenu() {
  document.getElementById('sideMenu').classList.toggle('open');
  document.getElementById('menuOverlay').classList.toggle('show');
}
function goTo(name) {
  let pages = ['dashboard', 'add', 'members', 'records', 'downloads', 'about'];
  pages.forEach((s) => {
    document.getElementById('sec-' + s).classList.add('hidden');
  });
  document.getElementById('sec-' + name).classList.remove('hidden');
  if (document.getElementById('sideMenu').classList.contains('open')) {
    toggleMenu();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (name === 'add' && isAdmin) {
    setTimeout(() => document.getElementById('name').focus(), 100);
  }
}
function enterAsMember() {
  isAdmin = false;
  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('main').classList.remove('hidden');
  document.getElementById('modeBadge').innerText = '👀 MEMBER VIEW - VIEW ONLY';
  document.getElementById('modeBadge').className = 'badge badge-member';
  document.getElementById('addFormCard').classList.add('hidden');
  document.getElementById('perPersonHint').innerText =
    'You can view each person total and all their screenshots. Only Admin can add.';
  document.getElementById('actionHead').classList.add('hidden');
  goTo('dashboard');
  show();
}
function login() {
  if (document.getElementById('passInput').value === ADMIN_PASS) {
    isAdmin = true;
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('main').classList.remove('hidden');
    document.getElementById('modeBadge').innerText = '🔐 ADMIN MODE - YOU CAN EDIT';
    document.getElementById('modeBadge').className = 'badge badge-admin';
    document.getElementById('addFormCard').classList.remove('hidden');
    document.getElementById('perPersonHint').innerText =
      'Tap ➕ Add Money to add money + screenshot. Tap 📷 Add Screenshot to add screenshot only.';
    document.getElementById('actionHead').classList.remove('hidden');
    goTo('dashboard');
    show();
  } else {
    alert('Wrong password!');
  }
}
function logout() {
  document.getElementById('main').classList.add('hidden');
  document.getElementById('loginScreen').classList.remove('hidden');
  document.getElementById('passInput').value = '';
  if (document.getElementById('sideMenu').classList.contains('open')) {
    toggleMenu();
  }
}
function saveRecord() {
  if (!isAdmin) return alert('Members cannot add. Only Admin can.');
  let name = document.getElementById('name').value.trim();
  let phone = document.getElementById('phone').value.trim();
  let amount = Number(document.getElementById('amount').value);
  let date = document.getElementById('date').value;
  if (!name || !phone) return alert('Add name and phone number');
  if (!amount || amount < 1000) return alert('Minimum to save is 1,000 UGX');
  if (!date) return alert('Add date');
  let file = document.getElementById('photo').files[0];
  let doSave = (photoData) => {
    if (editingIndex >= 0) {
      let oldPhoto = data[editingIndex].photo || '';
      data[editingIndex] = { name, phone, amount, date, photo: photoData || oldPhoto };
      alert('Updated!');
    } else {
      data.push({ name, phone, amount, date, photo: photoData || '' });
      alert('Saved: ' + amount.toLocaleString() + ' UGX for ' + name);
    }
    if (photoData) {
      if (!personShots[name]) personShots[name] = [];
      let already = personShots[name].some((s) => s.photo === photoData);
      if (!already) {
        personShots[name].push({ date, photo: photoData, amount });
      }
    }
    saveAll();
    cancelEdit();
    show();
    goTo('dashboard');
  };
  if (file) fileToCompressedDataURL(file, doSave);
  else doSave('');
}
function addMoneyToPerson(name, phone) {
  if (!isAdmin) return alert('Members cannot add money. Only Admin can.');
  cancelEdit();
  document.getElementById('name').value = name;
  document.getElementById('phone').value = phone;
  document.getElementById('amount').value = '';
  document.getElementById('date').valueAsDate = new Date();
  document.getElementById('formTitle').innerText = '➕ Add Money to: ' + name;
  document.getElementById('saveBtn').innerText = 'Add Money to ' + name;
  goTo('add');
}
function addShotForPerson(name) {
  if (!isAdmin) return alert('Members cannot add screenshots.');
  shotForPerson = name;
  document.getElementById('personShotPicker').click();
}
document.getElementById('personShotPicker').addEventListener('change', function () {
  let file = this.files[0];
  if (!file || !shotForPerson) return;
  let picker = this;
  fileToCompressedDataURL(file, (photoData) => {
    if (!personShots[shotForPerson]) personShots[shotForPerson] = [];
    personShots[shotForPerson].push({
      date: new Date().toISOString().slice(0, 10),
      photo: photoData,
      amount: ''
    });
    saveAll();
    show();
    alert('Screenshot added for ' + shotForPerson);
    shotForPerson = '';
    picker.value = '';
  });
});
function deletePersonShot(name, idx) {
  if (!isAdmin) return alert('Members cannot delete.');
  if (!confirm('Delete this screenshot?')) return;
  personShots[name].splice(idx, 1);
  saveAll();
  show();
}
function editRecord(i) {
  if (!isAdmin) return alert('Members cannot edit.');
  editingIndex = i;
  let r = data[i];
  document.getElementById('name').value = r.name;
  document.getElementById('phone').value = r.phone;
  document.getElementById('amount').value = r.amount;
  document.getElementById('date').value = r.date;
  document.getElementById('formTitle').innerText = '✏️ Editing: ' + r.name;
  document.getElementById('saveBtn').innerText = 'Update Record';
  document.getElementById('cancelEditBtn').classList.remove('hidden');
  goTo('add');
  alert('Now edit above and tap Update Record.');
}
function cancelEdit() {
  editingIndex = -1;
  document.getElementById('name').value = '';
  document.getElementById('phone').value = '';
  document.getElementById('amount').value = '';
  document.getElementById('photo').value = '';
  document.getElementById('date').valueAsDate = new Date();
  document.getElementById('formTitle').innerText = '➕ Add New Saving';
  document.getElementById('saveBtn').innerText = 'Save Record';
  document.getElementById('cancelEditBtn').classList.add('hidden');
}
function addReceiptLater(i) {
  if (!isAdmin) return alert('Members cannot add receipts.');
  receiptForIndex = i;
  document.getElementById('receiptPicker').click();
}
document.getElementById('receiptPicker').addEventListener('change', function () {
  let file = this.files[0];
  if (!file || receiptForIndex < 0) return;
  let picker = this;
  fileToCompressedDataURL(file, (photoData) => {
    data[receiptForIndex].photo = photoData;
    let nm = data[receiptForIndex].name;
    if (!personShots[nm]) personShots[nm] = [];
    let already = personShots[nm].some((s) => s.photo === photoData);
    if (!already) {
      personShots[nm].push({
        date: data[receiptForIndex].date,
        photo: photoData,
        amount: data[receiptForIndex].amount
      });
    }
    saveAll();
    show();
    alert('Receipt added!');
    receiptForIndex = -1;
    picker.value = '';
  });
});
function deleteRecord(i) {
  if (!isAdmin) return alert('Members cannot delete.');
  if (prompt('Enter Admin Password to delete:') !== ADMIN_PASS) {
    return alert('Wrong password, cannot delete');
  }
  if (!confirm('Delete this record?')) return;
  data.splice(i, 1);
  saveAll();
  show();
}
function buildPerPersonHTML() {
  let per = {};
  let perPhone = {};
  data.forEach((r) => {
    let k = r.name;
    per[k] = (per[k] || 0) + (Number(r.amount) || 0);
    perPhone[k] = r.phone;
  });
  for (let k in personShots) {
    if (!per[k]) { per[k] = 0; perPhone[k] = ''; }
  }
  let perHtml = '';
  for (let k in per) {
    let shots = personShots[k] || [];
    if (shots.length === 0) {
      let recPhotos = data.filter((r) => r.name === k && r.photo);
      shots = recPhotos.map((r) => ({
        date: r.date, photo: r.photo, amount: r.amount
      }));
    }
    let shotsHtml = '';
    if (shots.length > 0) {
      let items = shots.map((s, si) => {
        let del = '';
        if (isAdmin) {
          del = '<button class="shot-del" onclick="deletePersonShot('
            + JSON.stringify(k) + ',' + si + ')">x</button>';
        }
        return '<span class="shot-item">'
          + '<img class="sshot" src="' + safeAttr(s.photo)
          + '" alt="receipt" onclick="openViewer(\'' + safeAttr(s.photo) + '\')">'
          + del + '<br><small>' + esc(s.date || '') + '</small></span>';
      }).join('');
      shotsHtml = '<div><small>📷 Screenshots (' + shots.length + ')</small>'
        + '<div class="shot-wrap">' + items + '</div></div>';
    } else {
      shotsHtml = '<small style="color:#999">No screenshots yet</small>';
    }
    let btns = '';
    if (isAdmin) {
      btns = '<div style="display:flex;gap:6px">'
        + '<button class="add-money-btn" onclick="addMoneyToPerson('
        + JSON.stringify(k) + ',' + JSON.stringify(perPhone[k] || '')
        + ')">➕ Add Money</button>'
        + '<button class="add-shot-btn" onclick="addShotForPerson('
        + JSON.stringify(k) + ')">📷 Add Screenshot</button></div>';
    }
    perHtml += '<div class="person-total"><div class="person-row"><div class="p-info"><b>'
      + esc(k) + '</b><br><small>' + esc(perPhone[k]) + '</small><br><b>'
      + (per[k] || 0).toLocaleString() + ' UGX</b></div>'
      + btns + '</div>' + shotsHtml + '</div>';
  }
  return perHtml || '<p style="color:#888">No savings yet</p>';
}
function show() {
  let q = (document.getElementById('search').value || '').toLowerCase();
  let html = '';
  let grand = 0;
  let per = {};
  data.forEach((r) => {
    grand += Number(r.amount) || 0;
    per[r.name] = (per[r.name] || 0) + (Number(r.amount) || 0);
  });
  let totalShots = 0;
  for (let k in personShots) totalShots += personShots[k].length;
  document.getElementById('perPerson').innerHTML = buildPerPersonHTML();
  let mEl = document.getElementById('perPerson2');
  if (mEl) mEl.innerHTML = buildPerPersonHTML();
  document.getElementById('grandTotal').innerText = grand.toLocaleString() + ' UGX';
  document.getElementById('memberCount').innerText =
    Object.keys(per).length + ' members | ' + data.length + ' deposits';
  let sm = document.getElementById('statMembers');
  if (sm) sm.innerText = Object.keys(per).length;
  let sd = document.getElementById('statDeposits');
  if (sd) sd.innerText = data.length;
  let ss = document.getElementById('statShots');
  if (ss) ss.innerText = totalShots;
  data.forEach((r, i) => {
    let nameMatch = (r.name || '').toLowerCase().includes(q);
    let phoneMatch = (r.phone || '').includes(q);
    if (!nameMatch && !phoneMatch) return;
    let actions = '';
    if (isAdmin) {
      actions = '<td><button class="action-btn btn-orange" onclick="addReceiptLater(' + i + ')">+ Receipt</button>'
        + '<button class="action-btn btn-blue" onclick="editRecord(' + i + ')">Edit</button>'
        + '<button class="action-btn btn-red" onclick="deleteRecord(' + i + ')">Delete</button></td>';
    }
    let thumb = 'No photo';
    if (r.photo) {
      thumb = '<img class="thumb" src="' + safeAttr(r.photo)
        + '" alt="receipt" onclick="openViewer(\'' + safeAttr(r.photo) + '\')">';
    }
    html += '<tr><td>' + thumb + '</td><td><b>' + esc(r.name)
      + '</b><br><small>' + esc(r.phone) + '</small></td><td><b>'
      + (Number(r.amount) || 0).toLocaleString() + '</b></td><td>'
      + esc(r.date) + '</td>' + actions + '</tr>';
  });
  document.getElementById('list').innerHTML = html
    || '<tr><td colspan="5" style="text-align:center">No records found</td></tr>';
}
async function downloadPDF() {
  if (data.length === 0) return alert('No records yet');
  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    let grand = data.reduce((a, b) => a + (Number(b.amount) || 0), 0);
    let per = {};
    let perPhoneMap = {};
    data.forEach((r) => {
      let k = r.name + ' (' + r.phone + ')';
      per[k] = (per[k] || 0) + (Number(r.amount) || 0);
      perPhoneMap[k] = r.name;
    });
    let y = 15;
    doc.setFontSize(18);
    doc.text('Savings Accounts - Full Report', 14, y);
    y += 10;
    doc.setFontSize(11);
    doc.text('Date: ' + new Date().toLocaleString(), 14, y);
    y += 10;
    doc.setFontSize(13);
    doc.text('Total For Whole Group: ' + grand.toLocaleString() + ' UGX', 14, y);
    y += 10;
    doc.setFontSize(12);
    doc.text('Total For Each Person:', 14, y);
    y += 8;
    doc.setFontSize(11);
    for (let k in per) {
      let nameOnly = perPhoneMap[k];
      let cnt = countScreenshotsFor(nameOnly);
      let line = doc.splitTextToSize(
        k + ' - ' + per[k].toLocaleString() + ' UGX - Screenshots: ' + cnt, 180
      );
      doc.text(line, 16, y);
      y += 7 * line.length;
      if (y > 270) { doc.addPage(); y = 15; }
    }
    y += 5;
    doc.setFontSize(12);
    doc.text('All Records:', 14, y);
    y += 8;
    doc.setFontSize(10);
    doc.text('Name | Phone | Money | Date | Receipt', 14, y);
    y += 6;
    doc.setFontSize(10);
    data.forEach((r) => {
      let line = r.name + ' | ' + r.phone + ' | '
        + (Number(r.amount) || 0).toLocaleString() + ' | ' + r.date + ' | '
        + (r.photo ? 'Yes' : 'No');
      let wrapped = doc.splitTextToSize(line, 180);
      doc.text(wrapped, 14, y);
      y += 7 * wrapped.length;
      if (y > 270) { doc.addPage(); y = 15; }
    });
    y += 8;
    doc.setFontSize(9);
    doc.text('Generated by Savings Accounts', 14, y);
    let fileName = 'Savings_Accounts_' + new Date().toISOString().slice(0, 10) + '.pdf';
    let blob = doc.output('blob');
    let file = new File([blob], fileName, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'Savings Accounts Report',
          text: 'Here is our Savings Accounts report'
        });
        return;
      } catch (e) {}
    }
    doc.save(fileName);
    alert('PDF downloaded! Check Downloads - you can now send it on WhatsApp.');
  } catch (err) {
    alert('PDF error: ' + err.message);
  }
}
function downloadCSV() {
  let csv = 'Name,Phone,Money Saved,Date\n'
    + data.map((r) => {
      return '"' + String(r.name).replace(/"/g, '""') + '","'
        + String(r.phone).replace(/"/g, '""') + '",'
        + (Number(r.amount) || 0) + ',' + r.date;
    }).join('\n');
  let a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'Savings_Accounts.csv';
  a.click();
}
show();