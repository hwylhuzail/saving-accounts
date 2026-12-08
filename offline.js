// Offline - Service Worker + Badge
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(() => {
        let b = document.getElementById('offlineBadge');
        if (b) {
          b.innerText = '✅ Offline Ready';
          b.style.background = '#16a34a';
        }
      })
      .catch(() => {
        let b = document.getElementById('offlineBadge');
        if (b) {
          b.innerText = '📶 Online Only';
          b.style.background = '#dc2626';
        }
      });
  });
  window.addEventListener('online', () => {
    let b = document.getElementById('offlineBadge');
    if (b) {
      b.innerText = '✅ Online';
      b.style.background = '#16a34a';
    }
  });
  window.addEventListener('offline', () => {
    let b = document.getElementById('offlineBadge');
    if (b) {
      b.innerText = '📴 Offline Mode';
      b.style.background = '#f59e0b';
    }
  });
}