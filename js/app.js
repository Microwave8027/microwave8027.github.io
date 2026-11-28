(function () {
  'use strict';

  const CONTACT_EMAIL = 'wuyicong26@gmail.com';
  const SITE_TITLE = 'Microwave8027';

  const state = {
    posts: [],
    activeNav: 'home',
    activeFeedTab: 'home',
    currentView: 'home',
    currentSlug: null,
    contactOpen: false,
    pressTimer: null
  };

  const els = {
    readingProgress: document.getElementById('reading-progress'),
    brandLink: document.getElementById('brand-link'),
    siteNav: document.getElementById('site-nav'),
    navIndicator: document.getElementById('nav-indicator'),
    navHome: document.getElementById('nav-home'),
    navRecent: document.getElementById('nav-recent'),
    navContact: document.getElementById('nav-contact'),
    navContactWrap: document.getElementById('nav-contact-wrap'),
    contactPopover: document.getElementById('contact-popover'),
    copyEmailBtn: document.getElementById('copy-email-btn'),
    homeView: document.getElementById('home-view'),
    postsCount: document.getElementById('posts-count'),
    postsGrid: document.getElementById('posts-grid'),
    articleView: document.getElementById('article-view'),
    backToPosts: document.getElementById('back-to-posts'),
    articleBottomBack: document.getElementById('article-bottom-back'),
    articleTags: document.getElementById('article-tags'),
    articleTitle: document.getElementById('article-title'),
    articleMeta: document.getElementById('article-meta'),
    articleBody: document.getElementById('article-body')
  };

  function getNavButton(key) {
    if (key === 'recent') return els.navRecent;
    if (key === 'contact') return els.navContact;
    if (key === 'home') return els.navHome;
    return null;
  }

  function triggerIndicatorPress() {
    window.clearTimeout(state.pressTimer);
    els.navIndicator.classList.add('is-pressed');
    state.pressTimer = window.setTimeout(function () {
      els.navIndicator.classList.remove('is-pressed');
    }, 180);
  }

  function updateNavIndicator(targetKey, animatePress) {
    const buttons = [els.navHome, els.navRecent, els.navContact];
    for (let i = 0; i < buttons.length; i += 1) {
      const btn = buttons[i];
      if (btn) {
        btn.classList.toggle('is-active', btn.dataset.nav === targetKey);
      }
    }

    const targetEl = getNavButton(targetKey);
    if (!targetEl || !els.siteNav || !els.navIndicator) {
      if (els.navIndicator) {
        els.navIndicator.classList.remove('is-visible');
      }
      return;
    }

    const navRect = els.siteNav.getBoundingClientRect();
    const btnRect = targetEl.getBoundingClientRect();
    const left = btnRect.left - navRect.left;

    els.navIndicator.style.left = left + 'px';
    els.navIndicator.style.width = btnRect.width + 'px';
    els.navIndicator.classList.add('is-visible');

    if (animatePress) {
      triggerIndicatorPress();
    }
  }

  function setContactPopoverOpen(isOpen) {
    state.contactOpen = isOpen;
    els.navContact.setAttribute('aria-expanded', isOpen ? 'true' : 'false');

    if (isOpen) {
      els.contactPopover.hidden = false;
      window.requestAnimationFrame(function () {
        els.contactPopover.classList.add('is-open');
      });
      state.activeNav = 'contact';
      updateNavIndicator('contact', true);
    } else {
      els.contactPopover.classList.remove('is-open');
      window.setTimeout(function () {
        if (!state.contactOpen) {
          els.contactPopover.hidden = true;
        }
      }, 220);
      if (state.currentView === 'home') {
        state.activeNav = state.activeFeedTab;
        updateNavIndicator(state.activeFeedTab, false);
      } else {
        state.activeNav = null;
        updateNavIndicator(null, false);
      }
    }
  }

  function formatDate(dateString) {
    if (!dateString) return '';
    const match = dateString.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return dateString;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  function escapeText(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderPostList() {
    if (!state.posts.length) {
      els.postsCount.textContent = '0 posts';
      els.postsGrid.innerHTML =
        '<div class="posts-status-card">No posts found in <code>posts/posts.json</code> yet.</div>';
      return;
    }

    els.postsCount.textContent = state.posts.length + (state.posts.length === 1 ? ' post' : ' posts');
    els.postsGrid.innerHTML = state.posts
      .map(function (post) {
        const tagsHtml = post.tags
          .map(function (tag) {
            return '<span class="tag-pill">' + escapeText(tag) + '</span>';
          })
          .join('');

        return (
          '<a class="post-card" href="#post/' + encodeURIComponent(post.slug) + '">' +
            '<div class="post-card-meta">' +
              (post.date ? '<span>' + escapeText(formatDate(post.date)) + '</span><span class="meta-sep">&bull;</span>' : '') +
              '<span>' + escapeText(post.readTime) + '</span>' +
            '</div>' +
            '<h3 class="post-card-title">' + escapeText(post.title) + '</h3>' +
            '<p class="post-card-summary">' + escapeText(post.summary) + '</p>' +
            '<div class="post-card-footer">' +
              '<div class="post-tags">' + tagsHtml + '</div>' +
              '<span class="read-more">Read article <span class="read-more-arrow" aria-hidden="true">&rarr;</span></span>' +
            '</div>' +
          '</a>'
        );
      })
      .join('');
  }

  function showHomeView(feedTab, shouldScrollTop) {
    state.currentView = 'home';
    state.currentSlug = null;
    if (feedTab === 'home' || feedTab === 'recent') {
      state.activeFeedTab = feedTab;
    }
    state.activeNav = state.activeFeedTab;

    els.articleView.hidden = true;
    els.articleView.classList.remove('is-active');
    els.homeView.hidden = false;
    els.homeView.classList.remove('is-active');
    void els.homeView.offsetWidth;
    els.homeView.classList.add('is-active');

    document.title = SITE_TITLE;
    els.readingProgress.style.width = '0%';
    updateNavIndicator(state.activeFeedTab, false);

    if (shouldScrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function showArticleView(slug) {
    const post = state.posts.find(function (item) {
      return item.slug === slug;
    });

    if (!post) {
      showHomeView(state.activeFeedTab, true);
      return;
    }

    state.currentView = 'article';
    state.currentSlug = post.slug;
    state.activeNav = null;

    els.articleTags.innerHTML = post.tags
      .map(function (tag) {
        return '<span class="tag-pill">' + escapeText(tag) + '</span>';
      })
      .join('');

    els.articleTitle.textContent = post.title;
    els.articleMeta.innerHTML =
      (post.author ? '<span>By ' + escapeText(post.author) + '</span><span class="meta-sep">&bull;</span>' : '') +
      (post.date ? '<span>' + escapeText(formatDate(post.date)) + '</span><span class="meta-sep">&bull;</span>' : '') +
      '<span>' + escapeText(post.readTime) + '</span>';

    els.articleBody.innerHTML = post.html;

    els.homeView.hidden = true;
    els.homeView.classList.remove('is-active');
    els.articleView.hidden = false;
    els.articleView.classList.remove('is-active');
    void els.articleView.offsetWidth;
    els.articleView.classList.add('is-active');

    document.title = post.title + ' — ' + SITE_TITLE;
    updateNavIndicator(null, false);
    window.scrollTo({ top: 0, behavior: 'auto' });
    updateReadingProgress();
  }

  function syncRouteFromUrl() {
    const hash = window.location.hash || '';
    const postMatch = hash.match(/^#post\/(.+)$/);
    if (postMatch) {
      showArticleView(decodeURIComponent(postMatch[1]));
      return;
    }

    const querySlug = new URLSearchParams(window.location.search).get('post');
    if (querySlug && !hash) {
      showArticleView(querySlug);
      return;
    }

    if (hash === '#recent') {
      showHomeView('recent', false);
    } else {
      showHomeView('home', false);
    }
  }

  function slugFromPath(path) {
    const filename = String(path).split('/').pop() || '';
    return filename.replace(/\.md$/i, '');
  }

  async function loadPosts() {
    try {
      const manifestRes = await fetch('posts/posts.json', { cache: 'no-cache' });
      if (!manifestRes.ok) {
        throw new Error('Failed to load posts/posts.json (' + manifestRes.status + ')');
      }
      const postPaths = await manifestRes.json();
      if (!Array.isArray(postPaths)) {
        throw new Error('posts/posts.json must be a JSON array of file paths.');
      }

      const settled = await Promise.allSettled(
        postPaths.map(async function (path) {
          const res = await fetch(path, { cache: 'no-cache' });
          if (!res.ok) {
            throw new Error('Failed to load ' + path + ' (' + res.status + ')');
          }
          const raw = await res.text();
          return window.MarkdownParser.parseDocument(raw, slugFromPath(path));
        })
      );

      const loaded = [];
      for (let i = 0; i < settled.length; i += 1) {
        if (settled[i].status === 'fulfilled') {
          loaded.push(settled[i].value);
        }
      }

      loaded.sort(function (a, b) {
        return String(b.date || '').localeCompare(String(a.date || ''));
      });

      state.posts = loaded;
      renderPostList();
      syncRouteFromUrl();
    } catch (err) {
      els.postsCount.textContent = 'Unavailable';
      els.postsGrid.innerHTML =
        '<div class="posts-status-card">' +
          'Could not load Markdown articles. Make sure the site is served over HTTP/HTTPS (for example GitHub Pages or a local static server) rather than opened directly as a <code>file://</code> URL.' +
        '</div>';
      console.error(err);
    }
  }

  function copyText(text, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onDone).catch(function () {
        fallbackCopy(text, onDone);
      });
    } else {
      fallbackCopy(text, onDone);
    }
  }

  function fallbackCopy(text, onDone) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
      onDone();
    } catch (_) {
      // Ignore copy failure on restricted contexts
    }
    document.body.removeChild(area);
  }

  let scrollTicking = false;
  function updateReadingProgress() {
    if (state.currentView !== 'article') {
      els.readingProgress.style.width = '0%';
      return;
    }
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const progress = maxScroll > 0 ? Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100)) : 0;
    els.readingProgress.style.width = progress.toFixed(1) + '%';
  }

  function bindEvents() {
    const navButtons = [els.navHome, els.navRecent, els.navContact];
    for (let i = 0; i < navButtons.length; i += 1) {
      navButtons[i].addEventListener('pointerdown', function (e) {
        const key = e.currentTarget.dataset.nav;
        updateNavIndicator(key, true);
      });
    }

    els.navHome.addEventListener('click', function () {
      if (state.contactOpen) setContactPopoverOpen(false);
      state.activeFeedTab = 'home';
      updateNavIndicator('home', true);
      if (window.location.hash !== '#home') {
        window.location.hash = '#home';
      } else {
        showHomeView('home', true);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    els.navRecent.addEventListener('click', function () {
      if (state.contactOpen) setContactPopoverOpen(false);
      state.activeFeedTab = 'recent';
      updateNavIndicator('recent', true);
      if (window.location.hash !== '#recent') {
        window.location.hash = '#recent';
      } else {
        showHomeView('recent', true);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    els.navContact.addEventListener('click', function (e) {
      e.stopPropagation();
      setContactPopoverOpen(!state.contactOpen);
    });

    els.brandLink.addEventListener('click', function (e) {
      e.preventDefault();
      if (state.contactOpen) setContactPopoverOpen(false);
      state.activeFeedTab = 'home';
      if (window.location.hash !== '#/') {
        window.location.hash = '#/';
      }
      showHomeView('home', true);
    });

    function navigateBackToPosts() {
      if (state.contactOpen) setContactPopoverOpen(false);
      const targetHash = state.activeFeedTab === 'recent' ? '#recent' : '#home';
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      } else {
        showHomeView(state.activeFeedTab, true);
      }
    }

    els.backToPosts.addEventListener('click', navigateBackToPosts);
    els.articleBottomBack.addEventListener('click', navigateBackToPosts);

    els.copyEmailBtn.addEventListener('click', function () {
      copyText(CONTACT_EMAIL, function () {
        els.copyEmailBtn.textContent = 'Copied!';
        els.copyEmailBtn.classList.add('is-copied');
        window.setTimeout(function () {
          els.copyEmailBtn.textContent = 'Copy Email';
          els.copyEmailBtn.classList.remove('is-copied');
        }, 2000);
      });
    });

    els.articleBody.addEventListener('click', function (e) {
      const btn = e.target.closest('.code-copy-btn');
      if (!btn) return;
      const block = btn.closest('.code-block');
      const codeEl = block ? block.querySelector('pre code') : null;
      if (!codeEl) return;

      copyText(codeEl.textContent || '', function () {
        btn.textContent = 'Copied';
        window.setTimeout(function () {
          btn.textContent = 'Copy';
        }, 1800);
      });
    });

    document.addEventListener('click', function (e) {
      if (state.contactOpen && !els.navContactWrap.contains(e.target)) {
        setContactPopoverOpen(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.contactOpen) {
        setContactPopoverOpen(false);
      }
    });

    window.addEventListener('hashchange', syncRouteFromUrl);

    window.addEventListener('resize', function () {
      updateNavIndicator(state.activeNav, false);
    });

    window.addEventListener('scroll', function () {
      if (!scrollTicking) {
        scrollTicking = true;
        window.requestAnimationFrame(function () {
          updateReadingProgress();
          scrollTicking = false;
        });
      }
    }, { passive: true });
  }

  function init() {
    bindEvents();
    updateNavIndicator(state.activeFeedTab, false);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        updateNavIndicator(state.activeNav, false);
      });
    }
    loadPosts();
  }

  init();
})();
