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