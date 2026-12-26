// Homepage news, live overview metrics, and interactive research-pillar ↔ flagship-project linkage.
(function () {
  var root = document.getElementById('home-news');
  var lang = document.documentElement.lang === 'zh-CN' ? 'cn' : 'en';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderList(items) {
    return '<ul class="news-list-plain">' + items.map(function (item) {
      var links = (item.links || []).map(function (link) {
        var href = lang === 'cn' ? (link.href_cn || link.href) : link.href;
        var external = /^https?:/.test(href);
        return '<a href="' + esc(href) + '"' + (external ? ' target="_blank" rel="noopener"' : '') + '>' + esc(link['label_' + lang]) + '</a>';
      }).join('');
      return '<li><span class="news-date">' + esc(item.date) + '</span><div>' +
        esc(item['text_' + lang]) + (links ? '<span class="news-inline-links">' + links + '</span>' : '') + '</div></li>';
    }).join('') + '</ul>';
  }

  if (root) {
    fetch('data/news.json?v=20261226a').then(function (response) {
      if (!response.ok) throw new Error('News request failed');
      return response.json();
    }).then(function (items) {
      var html = renderList(items.slice(0, 5));
      if (items.length > 5) {
        html += '<details class="news-archive"><summary>' +
          (lang === 'cn' ? '展开历史动态（' + (items.length - 5) + ' 条）' : 'Earlier announcements (' + (items.length - 5) + ')') +
          '</summary>' + renderList(items.slice(5)) + '</details>';
      }
      root.innerHTML = html;
    }).catch(function (error) {
      root.innerHTML = '<p class="text-body" style="padding:12px 0;">' + (lang === 'cn' ?
        '动态暂时无法加载，请刷新页面或查看论文成果与团队页面。' :
        'News could not be loaded. Please refresh or visit Publications and Team.') + '</p>';
      console.error(error);
    });
  }

  function animateStat(el, target) {
    if (!el || !target) return;
    var current = parseInt(el.textContent, 10) || 0;
    if (reduced || current === target || !window.requestAnimationFrame) {
      el.textContent = String(target);
      return;
    }
    var start = Math.max(target - 14, 1);
    var t0 = null;
    var dur = 420;
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(start + (target - start) * eased));
      if (p < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  var statPubs = document.getElementById('stat-pubs');
  if (statPubs) {
    fetch('data/publications/manifest.json?v=20261226a')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (papers) {
        if (!Array.isArray(papers)) return;
        var count = papers.filter(function (p) { return p.lab !== false; }).length;
        if (count > 0) animateStat(statPubs, count);
      }).catch(function () {});
  }

  var statMembers = document.getElementById('stat-members');
  if (statMembers) {
    fetch('data/team.json?v=20261226a')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (team) {
        if (!team || typeof team !== 'object') return;
        var total = 0;
        Object.keys(team).forEach(function (k) {
          if (Array.isArray(team[k])) total += team[k].length;
        });
        if (total > 0) animateStat(statMembers, total);
      }).catch(function () {});
  }

  // Interactive Research Pillar ↔ Selected Research visual linkage
  var pillarCards = document.querySelectorAll('.pillar-card[data-pillar]');
  var projectCards = document.querySelectorAll('.project-card[data-pillars]');
  var banner = document.getElementById('pillar-filter-banner');
  var bannerText = document.getElementById('pillar-filter-text');
  var bannerReset = document.getElementById('pillar-filter-reset');
  var activePillar = '';

  function updateProjectHighlight(pillar, titleText) {
    pillarCards.forEach(function (card) {
      var match = pillar && card.getAttribute('data-pillar') === pillar;
      card.classList.toggle('is-active', Boolean(match));
      card.setAttribute('aria-pressed', match ? 'true' : 'false');
    });
    projectCards.forEach(function (proj) {
      if (!pillar) {
        proj.classList.remove('is-highlighted', 'is-dimmed');
        return;
      }
      var list = (proj.getAttribute('data-pillars') || '').split(/\s+/);
      var hit = list.indexOf(pillar) >= 0;
      proj.classList.toggle('is-highlighted', hit);
      proj.classList.toggle('is-dimmed', !hit);
    });
    if (banner && bannerText) {
      if (pillar && titleText) {
        bannerText.textContent = lang === 'cn'
          ? ('已高亮「' + titleText + '」方向的代表性研究')
          : ('Highlighting representative studies in “' + titleText + '”');
        banner.classList.add('is-visible');
      } else {
        banner.classList.remove('is-visible');
      }
    }
  }

  pillarCards.forEach(function (card) {
    card.setAttribute('tabindex', '0');
    card.setAttribute('role', 'button');
    card.setAttribute('aria-pressed', 'false');
    function toggle(e) {
      if (e.target && e.target.closest && e.target.closest('a')) return;
      var p = card.getAttribute('data-pillar');
      var titleEl = card.querySelector('.pillar-card__title');
      var label = titleEl ? titleEl.textContent : p;
      activePillar = activePillar === p ? '' : p;
      updateProjectHighlight(activePillar, label);
    }
    card.addEventListener('click', toggle);
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle(e);
      }
    });
  });

  if (bannerReset) {
    bannerReset.addEventListener('click', function () {
      activePillar = '';
      updateProjectHighlight('', '');
    });
  }
})();
