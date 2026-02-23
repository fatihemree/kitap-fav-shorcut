(() => {
  let currentIndex = -1;
  let previousPost = null;
  let autoLikeActive = false;
  let autoLikeTimer = null;
  let skipWait = false;

  const BASE_DELAY = 1500;
  const CHAR_DELAY = 15;
  const MAX_DELAY = 8000;

  function getPosts() {
    return document.querySelectorAll('div.bg-ana.pt-4.w-full.overflow-hidden');
  }

  function highlightPost(index) {
    const posts = getPosts();
    if (previousPost) {
      previousPost.style.outline = 'none';
      previousPost.style.outlineOffset = '';
    }
    if (index >= 0 && index < posts.length) {
      const post = posts[index];
      post.style.outline = '2px solid #e53e3e';
      post.style.outlineOffset = '-2px';
      post.scrollIntoView({ behavior: 'smooth', block: 'center' });
      previousPost = post;
    }
  }

  function isAlreadyLiked(post) {
    const likeBtn = post.querySelector('button[aria-label*="Be"]');
    if (!likeBtn) return true;
    const svgDiv = likeBtn.querySelector('div.dr.svg');
    return svgDiv && svgDiv.classList.contains('fill-kirmizi');
  }

  function likeCurrentPost() {
    const posts = getPosts();
    if (currentIndex < 0 || currentIndex >= posts.length) return;
    const post = posts[currentIndex];

    if (isAlreadyLiked(post)) return;

    const likeBtn = post.querySelector('button[aria-label*="Be"]');
    if (!likeBtn) return;

    likeBtn.click();

    post.style.transition = 'background-color 0.3s';
    post.style.backgroundColor = '#fef2f2';
    setTimeout(() => {
      post.style.backgroundColor = '';
    }, 400);
  }

  function getPostTextLength(post) {
    const contentDiv = post.querySelectorAll('span');
    let totalLen = 0;
    contentDiv.forEach((s) => {
      totalLen += s.textContent.length;
    });
    return totalLen || post.textContent.length;
  }

  function calculateDelay(textLength) {
    return Math.min(BASE_DELAY + textLength * CHAR_DELAY, MAX_DELAY);
  }

  function loadMorePosts() {
    const loadingDiv = document.querySelector('div.dr.h-15.justify-center');
    if (loadingDiv) {
      const btn = loadingDiv.querySelector('button');
      if (btn) {
        btn.click();
        return true;
      }
    }
    // Fallback: scroll to bottom to trigger infinite scroll
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    return true;
  }

  function moveToPost(direction) {
    const posts = getPosts();
    if (posts.length === 0) return;

    let newIndex = currentIndex + direction;

    if (newIndex < 0) newIndex = 0;

    if (newIndex >= posts.length) {
      loadMorePosts();
      setTimeout(() => {
        const updatedPosts = getPosts();
        if (newIndex < updatedPosts.length) {
          currentIndex = newIndex;
          highlightPost(currentIndex);
        }
      }, 1500);
      return;
    }

    currentIndex = newIndex;
    highlightPost(currentIndex);
  }

  // --- Auto-Like Engine ---

  function processCurrentPost() {
    if (!autoLikeActive) return;

    const posts = getPosts();
    const post = posts[currentIndex];
    if (!post) return;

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

    if (currentIndex >= posts.length - 1) {
      loadMorePosts();
      setTimeout(() => {
        const newPosts = getPosts();
        if (currentIndex < newPosts.length - 1) {
          currentIndex++;
          highlightPost(currentIndex);
          processCurrentPost();
        } else {
          stopAutoLike();
        }
      }, 2000);
      return;
    }

    currentIndex++;
    highlightPost(currentIndex);
    processCurrentPost();
  }

  function startAutoLike() {
    autoLikeActive = true;
    if (currentIndex < 0) {
      currentIndex = -1;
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
    if (message.action === 'getStatus') {
      sendResponse({
        autoLikeActive,
        currentIndex,
        totalPosts: getPosts().length,
      });
    }
    return true;
  });
})();
