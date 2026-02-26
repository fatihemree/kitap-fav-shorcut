(() => {
  // --- State ---
  let currentPostId = null;
  let autoLikeActive = false;
  let autoLikeTimer = null;
  let skipWait = false;
  let userLimitEnabled = false;
  let userLimitMax = 3;
  const userLikeCounts = {};
  let totalLikes = 0;
  let totalLimitEnabled = false;
  let totalLimitMax = 50;

  const BASE_DELAY = 1500;
  const CHAR_DELAY = 15;
  const MAX_DELAY = 8000;

  // --- Inject CSS ---
  const style = document.createElement('style');
  style.textContent = `
    .kitap-active {
      outline: 2px solid #e53e3e !important;
      outline-offset: -2px !important;
    }
    .kitap-liked-flash {
      background-color: #fef2f2 !important;
      transition: background-color 0.3s !important;
    }
  `;
  document.head.appendChild(style);

  // --- Core Helpers ---

  function getPosts() {
    // Try scoped query first, then fall back to document-wide
    const feed =
      document.querySelector('section.dr.w-full.min-h-100vh') ||
      document.querySelector('section.dr.w-full');
    const container = feed || document;
    const posts = [
      ...container.querySelectorAll('div.bg-ana.pt-4.w-full.overflow-hidden'),
    ];
    return posts;
  }

  function getPostId(post) {
    const link = post.querySelector('a[href*="/gonderi/"]');
    if (!link) return null;
    const href = link.getAttribute('href');
    const match = href.match(/\/gonderi\/(\d+)/);
    return match ? match[1] : null;
  }

  function getPostById(id) {
    if (!id) return null;
    const posts = getPosts();
    return posts.find((p) => getPostId(p) === id) || null;
  }

  function getCurrentIndex() {
    if (!currentPostId) return -1;
    const posts = getPosts();
    return posts.findIndex((p) => getPostId(p) === currentPostId);
  }

  function getPostUsername(post) {
    const links = post.querySelectorAll('a[href]');
    for (const link of links) {
      const href = link.getAttribute('href');
      if (
        href &&
        /^\/[a-zA-Z0-9_]+$/.test(href) &&
        !href.startsWith('/konu') &&
        !href.startsWith('/gonderi') &&
        !href.startsWith('/kitap') &&
        !href.startsWith('/yazar') &&
        !href.startsWith('/populer')
      ) {
        return href.substring(1);
      }
    }
    return null;
  }

  // --- Highlight ---

  function clearAllHighlights() {
    document.querySelectorAll('.kitap-active').forEach((el) => {
      el.classList.remove('kitap-active');
    });
  }

  function highlightPost(postId) {
    clearAllHighlights();
    const post = getPostById(postId);
    if (post) {
      post.classList.add('kitap-active');
      post.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  // --- Like ---

  function isAlreadyLiked(post) {
    const likeBtn = post.querySelector('button[aria-label*="Be"]');
    if (!likeBtn) return true;
    // Check for red fill (liked state) on the SVG wrapper
    const svgDiv = likeBtn.querySelector('[class*="fill-kirmizi"]');
    return !!svgDiv;
  }

  function likeCurrentPost() {
    const post = getPostById(currentPostId);
    if (!post) return false;
    if (isAlreadyLiked(post)) return false;

    // Toplam limit kontrolu
    if (totalLimitEnabled && totalLikes >= totalLimitMax) {
      if (autoLikeActive) stopAutoLike();
      return false;
    }

    // Kullanici limiti kontrolu
    const username = getPostUsername(post);
    if (userLimitEnabled && username) {
      const count = userLikeCounts[username] || 0;
      if (count >= userLimitMax) return false;
    }

    const likeBtn = post.querySelector('button[aria-label*="Be"]');
    if (!likeBtn) return false;

    likeBtn.click();

    // Sayaclari guncelle (her zaman)
    totalLikes++;
    if (username) {
      userLikeCounts[username] = (userLikeCounts[username] || 0) + 1;
    }

    post.classList.add('kitap-liked-flash');
    setTimeout(() => {
      post.classList.remove('kitap-liked-flash');
    }, 400);
    return true;
  }

  // --- Text & Delay ---

  function getPostTextLength(post) {
    const spans = post.querySelectorAll('span');
    let totalLen = 0;
    spans.forEach((s) => {
      totalLen += s.textContent.length;
    });
    return totalLen || post.textContent.length;
  }

  function calculateDelay(textLength) {
    return Math.min(BASE_DELAY + textLength * CHAR_DELAY, MAX_DELAY);
  }

  // --- Load More ---

  function loadMorePosts() {
    // Try the known "Daha Fazla Goster" button
    const btn = document.querySelector(
      'div.dr.h-15.justify-center button, button:has(span)'
    );
    if (btn && btn.closest('div.dr.h-15')) {
      btn.click();
      return true;
    }
    // Fallback: scroll to bottom to trigger infinite scroll
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    return true;
  }

  // --- Navigation ---

  function moveToPost(direction) {
    const posts = getPosts();
    if (posts.length === 0) return;

    const currentIdx = getCurrentIndex();
    let newIdx = currentIdx + direction;

    if (newIdx < 0) newIdx = 0;

    if (newIdx >= posts.length) {
      loadMorePosts();
      setTimeout(() => {
        const updatedPosts = getPosts();
        if (newIdx < updatedPosts.length) {
          const id = getPostId(updatedPosts[newIdx]);
          if (id) {
            currentPostId = id;
            highlightPost(currentPostId);
          }
        }
      }, 1500);
      return;
    }

    const id = getPostId(posts[newIdx]);
    if (id) {
      currentPostId = id;
      highlightPost(currentPostId);
    }
  }

  // --- Auto-Like Engine ---

  function shouldSkipByLimit(post) {
    if (!userLimitEnabled) return false;
    const username = getPostUsername(post);
    if (!username) return false;
    return (userLikeCounts[username] || 0) >= userLimitMax;
  }

  function processCurrentPost() {
    if (!autoLikeActive) return;

    const post = getPostById(currentPostId);
    if (!post) return;

    // Limit asilmissa bekleme yapmadan atla
    if (shouldSkipByLimit(post)) {
      autoLikeNext();
      return;
    }

    const textLen = getPostTextLength(post);
    const delay = calculateDelay(textLen);
    skipWait = false;

    autoLikeTimer = setTimeout(() => {
      if (!autoLikeActive) return;
      if (!skipWait) {
        likeCurrentPost();
      }
      autoLikeTimer = null;
      autoLikeNext();
    }, delay);
  }

  function autoLikeNext() {
    if (!autoLikeActive) return;

    const posts = getPosts();
    const currentIdx = getCurrentIndex();

    if (currentIdx >= posts.length - 1) {
      loadMorePosts();
      setTimeout(() => {
        const newPosts = getPosts();
        const idx = getCurrentIndex();
        if (idx < newPosts.length - 1) {
          const nextPost = newPosts[idx + 1];
          const id = getPostId(nextPost);
          if (id) {
            currentPostId = id;
            highlightPost(currentPostId);
            processCurrentPost();
          }
        } else {
          stopAutoLike();
        }
      }, 2000);
      return;
    }

    const nextPost = posts[currentIdx + 1];
    const id = getPostId(nextPost);
    if (id) {
      currentPostId = id;
      highlightPost(currentPostId);
      processCurrentPost();
    }
  }

  function startAutoLike() {
    autoLikeActive = true;
    if (!currentPostId) {
      const posts = getPosts();
      if (posts.length > 0) {
        currentPostId = getPostId(posts[0]);
        highlightPost(currentPostId);
        processCurrentPost();
        return;
      }
    }
    autoLikeNext();
  }

  function stopAutoLike() {
    autoLikeActive = false;
    if (autoLikeTimer) {
      clearTimeout(autoLikeTimer);
      autoLikeTimer = null;
    }
  }

  // --- Keyboard Listener ---

  document.addEventListener('keydown', (e) => {
    const tag = e.target.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable)
      return;

    switch (e.key.toLowerCase()) {
      case 'w':
        e.preventDefault();
        moveToPost(-1);
        break;
      case 's':
        e.preventDefault();
        moveToPost(1);
        break;
      case 'e':
        e.preventDefault();
        if (autoLikeActive) {
          likeCurrentPost();
          skipWait = true;
          if (autoLikeTimer) {
            clearTimeout(autoLikeTimer);
            autoLikeTimer = null;
          }
          autoLikeNext();
        } else {
          likeCurrentPost();
          moveToPost(1);
        }
        break;
    }
  });

  // --- Message Listener (from popup) ---

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'toggleAutoLike') {
      if (autoLikeActive) {
        stopAutoLike();
      } else {
        startAutoLike();
      }
      sendResponse({ autoLikeActive });
    }
    if (message.action === 'setUserLimit') {
      userLimitEnabled = message.enabled;
      userLimitMax = message.max;
      sendResponse({ userLimitEnabled, userLimitMax });
    }
    if (message.action === 'setTotalLimit') {
      totalLimitEnabled = message.enabled;
      totalLimitMax = message.max;
      sendResponse({ totalLimitEnabled, totalLimitMax });
    }
    if (message.action === 'getStatus') {
      const posts = getPosts();
      const idx = getCurrentIndex();
      sendResponse({
        autoLikeActive,
        currentIndex: idx,
        totalPosts: posts.length,
        userLimitEnabled,
        userLimitMax,
        totalLikes,
        totalLimitEnabled,
        totalLimitMax,
      });
    }
    return true;
  });
})();
