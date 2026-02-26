document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.getElementById('toggleBtn');
  const statusEl = document.getElementById('status');
  const limitCheck = document.getElementById('limitCheck');
  const limitMax = document.getElementById('limitMax');
  const totalLimitCheck = document.getElementById('totalLimitCheck');
  const totalLimitMax = document.getElementById('totalLimitMax');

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
    let statusText = 'Gönderi: ' + idx + ' / ' + status.totalPosts;
    statusText += '  •  Beğeni: ' + (status.totalLikes || 0);
    if (status.totalLimitEnabled) {
      statusText += ' / ' + status.totalLimitMax;
    }
    statusEl.textContent = statusText;

    if (status.userLimitEnabled !== undefined) {
      limitCheck.checked = status.userLimitEnabled;
      limitMax.value = status.userLimitMax;
      limitMax.disabled = !status.userLimitEnabled;
    }
    if (status.totalLimitEnabled !== undefined) {
      totalLimitCheck.checked = status.totalLimitEnabled;
      totalLimitMax.value = status.totalLimitMax;
      totalLimitMax.disabled = !status.totalLimitEnabled;
    }
  }

  function sendMessage(msg, cb) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, msg, (res) => {
          if (chrome.runtime.lastError) return;
          if (cb) cb(res);
        });
      }
    });
  }

  function queryStatus() {
    sendMessage({ action: 'getStatus' }, updateUI);
  }

  function sendLimitUpdate() {
    sendMessage({
      action: 'setUserLimit',
      enabled: limitCheck.checked,
      max: parseInt(limitMax.value) || 3,
    });
  }

  function sendTotalLimitUpdate() {
    sendMessage({
      action: 'setTotalLimit',
      enabled: totalLimitCheck.checked,
      max: parseInt(totalLimitMax.value) || 50,
    });
  }

  toggleBtn.addEventListener('click', () => {
    sendMessage({ action: 'toggleAutoLike' }, updateUI);
  });

  limitCheck.addEventListener('change', () => {
    limitMax.disabled = !limitCheck.checked;
    sendLimitUpdate();
  });

  limitMax.addEventListener('change', () => {
    sendLimitUpdate();
  });

  totalLimitCheck.addEventListener('change', () => {
    totalLimitMax.disabled = !totalLimitCheck.checked;
    sendTotalLimitUpdate();
  });

  totalLimitMax.addEventListener('change', () => {
    sendTotalLimitUpdate();
  });

  queryStatus();
  setInterval(queryStatus, 1000);
});
