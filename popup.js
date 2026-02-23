document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.getElementById('toggleBtn');
  const statusEl = document.getElementById('status');

  function updateUI(status) {
    if (!status) return;
    if (status.autoLikeActive) {
      toggleBtn.textContent = 'Oto-Beğeni: AÇIK';
      toggleBtn.classList.add('active');
    } else {
      toggleBtn.textContent = 'Oto-Beğeni: KAPALI';
      toggleBtn.classList.remove('active');
    }
    const idx = status.currentIndex >= 0 ? status.currentIndex + 1 : 0;
    statusEl.textContent = 'Gönderi: ' + idx + ' / ' + status.totalPosts;
  }

  function queryStatus() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'getStatus' }, (res) => {
          if (chrome.runtime.lastError) return;
          if (res) updateUI(res);
        });
      }
    });
  }

  toggleBtn.addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'toggleAutoLike' }, (res) => {
          if (chrome.runtime.lastError) return;
          if (res) updateUI(res);
        });
      }
    });
  });

  queryStatus();
  setInterval(queryStatus, 1000);
});
