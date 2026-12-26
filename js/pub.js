/*
 * pub.js — shared publication card renderer + filterable list controller.
 * Used by publications.html (full list w/ filters) and members/index.html
 * (per-author subset). Depends on css/style.css .pub-* classes.
 */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  // authors_text intentionally allows inline HTML (<strong>), so NOT escaped.
  function escAttr(s) { return esc(s); }

  function assetRoot(p) {
    if (!p) return '';
    if (/^(https?:|data:|\/)/.test(p)) return p;
    return '/' + p;
  }

  var inMembers = typeof location !== 'undefined' && /\/members\//.test(location.pathname || '');
  function memberHref(id, lang) {
    return (inMembers ? '?id=' : 'members/?id=') + encodeURIComponent(id) + (lang === 'cn' ? '&lang=cn' : '');
  }

  function statusOf(p) { return p.status || (p.type === 'preprint' ? 'preprint' : 'published'); }
  function statusLabel(status, lang) {
    var labels = {
      published: ['Published', '已发表'],
      early_access: ['Online first', '在线发表'],
      accepted: ['Accepted · awaiting publication', '已接收 · 待发表'],
      preprint: ['Preprint', '预印本']
    };
    return labels[status] ? labels[status][lang === 'cn' ? 1 : 0] : status;
  }

  // Classify each paper into one or more of the lab's 4 core research pillars
  function pillarsOf(p) {
    var hay = ((p.topic || []).join(' ') + ' ' + (p.title || '')).toLowerCase();
    var out = [];
    if (/foundation model|pre-?training|pretraining|domain generalization|federated|sharpness-aware|long-tailed/.test(hay)) out.push('vfm');
    if (/large language model|mllm|multimodal|radiology report|chain of thought|multi-agent|freetext|free-text/.test(hay)) out.push('mllm');
    if (/super-resolution|reconstruction|paired clinical|synthesis|denoising|low-dose/.test(hay)) out.push('recon');
    if (/hemodynamic|physics-informed|vascular flow|pedicle screw|trajectory|simulation|point cloud|3d lesion/.test(hay)) out.push('sim');
    if (!out.length) out.push('clinical');
    return out;
  }

  function matchesHighlight(p, hl) {
    if (hl === 'all') return true;
    var tags = p.tags || [];
    if (hl === 'featured') return Boolean(p.featured);
    if (hl === 'oral_award') {
      return Boolean(p.decision && /oral|spotlight|award/i.test(p.decision)) ||
        tags.some(function (t) { return t.kind === 'award'; });
    }
    if (hl === 'top_tier') {
      return tags.some(function (t) {
        return (t.kind === 'ccf' && /CCF-A/i.test(t.label)) ||
               (t.kind === 'jcr' && /\bQ1\b/i.test(t.label));
      });
    }
    if (hl === 'open_code') {
      var L = p.links || {};
      return Boolean(L.code || L.project);
    }
    return true;
  }

  // Build deterministic BibTeX from verified manifest metadata when inline bibtex is absent
  function buildBibtex(p) {
    if (p.bibtex) return String(p.bibtex).trim();
    if (!p.title || !p.year || !p.authors_text) return '';
    var cleanAuthors = String(p.authors_text)
      .replace(/<em>[\s\S]*?<\/em>/gi, '')
      .replace(/<[^>]+>/g, '')
      .replace(/[*#†‡]/g, '')
      .replace(/\.\s*$/, '')
      .trim();
    var parts = cleanAuthors.split(/\s*,\s*/).map(function (s) { return s.trim(); }).filter(Boolean);
    var firstSurname = parts.length ? parts[0].split(/[\s-]+/).pop().toLowerCase().replace(/[^a-z0-9]/g, '') : 'ai4rad';
    var firstWord = String(p.title).toLowerCase().replace(/[^a-z0-9\s]/g, '').trim().split(/\s+/)[0] || 'study';
    var key = (firstSurname || 'ai4rad') + p.year + firstWord;
    var entryType = p.type === 'conference' ? 'inproceedings' : 'article';
    var venueField = p.type === 'conference' ? 'booktitle' : 'journal';
    var cleanVenue = String(p.venue || '').replace(/,\s*\d{4}$/, '').trim();
    var lines = [
      '@' + entryType + '{' + key + ',',
      '  title   = {{' + String(p.title).trim() + '}},',
      '  author  = {' + parts.join(' and ') + '},'
    ];
    if (cleanVenue) lines.push('  ' + venueField + ' = {' + cleanVenue + '},');
    lines.push('  year    = {' + p.year + '}' + (p.doi || (p.links && (p.links.pages || p.links.doi)) ? ',' : ''));
    if (p.doi) {
      lines.push('  doi     = {' + p.doi + '}');
    } else if (p.links && (p.links.pages || p.links.doi)) {
      lines.push('  url     = {' + (p.links.pages || p.links.doi) + '}');
    }
    lines.push('}');
    return lines.join('\n');
  }

  var bibCache = {};
  function handleCopyBibtex(btn, lang) {
    if (!btn) return;
    var inlineBib = btn.getAttribute('data-bib') || '';
    var bibUrl = btn.getAttribute('data-bib-url') || '';
    function finish(text) {
      if (!text) return;
      var copyFn = global.copyTextToClipboard || function (t) {
        return (navigator.clipboard && navigator.clipboard.writeText) ? navigator.clipboard.writeText(t) : Promise.resolve();
      };
      copyFn(text).then(function () {
        var orig = btn.getAttribute('data-orig-label') || btn.textContent;
        btn.setAttribute('data-orig-label', orig);
        btn.classList.add('is-copied');
        btn.textContent = lang === 'cn' ? '✓ 已复制' : '✓ Copied';
        if (global.showToast) {
          global.showToast(lang === 'cn' ? '已复制 BibTeX 引用至剪贴板' : 'BibTeX citation copied to clipboard');
        }
        setTimeout(function () {
          btn.classList.remove('is-copied');
          btn.textContent = orig;
        }, 1800);
      });
    }
    if (inlineBib) {
      finish(inlineBib);
      return;
    }
    if (bibUrl) {
      if (bibCache[bibUrl]) {
        finish(bibCache[bibUrl]);
        return;
      }
      fetch(assetRoot(bibUrl)).then(function (r) { return r.ok ? r.text() : ''; }).then(function (txt) {
        if (txt && txt.trim()) {
          bibCache[bibUrl] = txt.trim();
          finish(bibCache[bibUrl]);
        }
      }).catch(function () {});
    }
  }

  // Global delegated click listener for Copy BibTeX buttons across publications & member profile pages
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', function (e) {
      if (!e.target || !e.target.closest) return;
      var btn = e.target.closest('.pub-btn-bib');
      if (!btn) return;
      e.preventDefault();
      var lang = (document.documentElement && document.documentElement.lang === 'zh-CN') ? 'cn' : 'en';
      handleCopyBibtex(btn, lang);
    });
  }

  var roleLabels = {
    first: ['First author', '第一作者'],
    co_first: ['Co-first author', '共同第一作者'],
    corresponding: ['Corresponding author', '通讯作者'],
    co_corresponding: ['Co-corresponding author', '共同通讯作者']
  };
  function newsRoles(paper, memberId) {
    if (!paper || (paper.author_ids || []).indexOf(memberId) < 0) return [];
    return ((paper.author_roles || {})[memberId] || []).filter(function (role) {
      return Object.prototype.hasOwnProperty.call(roleLabels, role);
    });
  }
  function newsDate(date) {
    var text = String(date || '');
    var year = text.match(/\b(\d{4})/);
    if (!year) return 0;
    var numeric = text.match(/\d{4}[.\-/年]\s*(\d{1,2})/);
    var month = numeric ? Number(numeric[1]) : 0;
    if (!month) {
      var english = text.slice(0, 3).toLowerCase();
      month = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(english) + 1;
    }
    return Number(year[1]) * 100 + month;
  }

  function memberNews(member, papers, announcements, lang) {
    var byId = {}, sharedIds = {};
    papers.forEach(function (paper) { byId[paper.id] = paper; });
    var items = [];
    announcements.forEach(function (item) {
      if (!item.publication_id) return;
      sharedIds[item.publication_id] = true;
      var roles = newsRoles(byId[item.publication_id], member.id);
      if (!roles.length) return;
      var links = (item.links || []).map(function (link) {
        var href = lang === 'cn' ? (link.href_cn || link.href) : link.href;
        return '<a href="' + esc(assetRoot(href)) + '"' +
          (/^https?:/.test(href) ? ' target="_blank" rel="noopener"' : '') + '>' +
          esc(link['label_' + lang]) + '</a>';
      }).join(' · ');
      var labels = roles.map(function (role) { return roleLabels[role][lang === 'cn' ? 1 : 0]; }).join(' / ');
      items.push({
        publication_id: item.publication_id, date: item.date,
        text: esc(item['text_' + lang]) + ' <strong>' + labels + '</strong>' +
          (lang === 'cn' ? '。' : '.') + (links ? ' ' + links : '')
      });
    });
    (member['news_' + lang] || []).forEach(function (item) {
      if (item.publication_id && (sharedIds[item.publication_id] ||
          !newsRoles(byId[item.publication_id], member.id).length)) return;
      items.push(item);
    });
    return items.sort(function (a, b) { return newsDate(b.date) - newsDate(a.date); });
  }

  function nameVariants(name) {
    var out = {};
    if (!name) return [];
    name = name.trim();
    out[name] = true;
    if (name.indexOf('-') >= 0) {
      out[name.replace(/-/g, '')] = true;
      out[name.replace(/-/g, ' ')] = true;
    }
    return Object.keys(out).sort(function (a, b) { return b.length - a.length; });
  }

  function reEscape(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function tolerantPattern(nameNoHyphen) {
    var chars = nameNoHyphen.split('');
    return '(?<![\\p{L}\\p{N}])' +
      chars.map(function (c) { return reEscape(c); }).join('-?') +
      '(?![\\p{L}\\p{N}])';
  }

  function linkAuthors(text, authorIds, opts) {
    opts = opts || {};
    var members = opts.members || {};
    var currentId = opts.currentId || '';
    if (!text) return '';
    var hits = [];
    (authorIds || []).forEach(function (id) {
      if (!members[id]) return;
      var rec = members[id];
      var variants = nameVariants(rec.en).concat(nameVariants(rec.cn));
      for (var k = 0; k < variants.length; k++) {
        var v = variants[k];
        if (!v) continue;
        var cv = v.replace(/-/g, '');
        var re = new RegExp(tolerantPattern(cv), 'iu');
        var mm = re.exec(text);
        if (mm) {
          hits.push({ start: mm.index, end: mm.index + mm[0].length, id: id, name: mm[0] });
          break;
        }
      }
    });
    hits.sort(function (a, b) { return a.start - b.start || b.end - a.end; });
    var kept = [];
    var lastEnd = -1;
    hits.forEach(function (h) {
      if (h.start >= lastEnd) { kept.push(h); lastEnd = h.end; }
    });
    var html = text;
    for (var i = kept.length - 1; i >= 0; i--) {
      var h = kept[i];
      var origName = html.substring(h.start, h.end);
      var isCurrent = h.id === currentId;
      var cls = 'pub-author' + (isCurrent ? ' pub-author--me' : '');
      var replacement = '<a class="' + cls + '" href="' + memberHref(h.id, opts.lang) + '">' + esc(origName) + '</a>';
      html = html.substring(0, h.start) + replacement + html.substring(h.end);
    }
    return html;
  }

  // Render one paper as an <li.pub-card>. `lang` is 'en' | 'cn'.
  function renderCard(p, lang, ctx) {
    ctx = ctx || {};
    var title = esc(p.title);
    var titleInner = (p.featured ? '<span class="pub-featured">' +
      (lang === 'cn' ? '代表作' : 'Featured') + '</span>' : '') + title;
    var url = p.links && (p.links.pages || p.links.doi || p.links.pdf) || p.url ||
      (p.doi ? 'https://doi.org/' + p.doi : '');
    var titleHtml = url
      ? '<a href="' + escAttr(url) + '" target="_blank" rel="noopener">' + titleInner + '</a>'
      : titleInner;

    var cardCls = 'pub-card' + (p.featured ? ' pub-card--featured' : '');
    var h = '<li class="' + cardCls + '">';
    if (p.cover) {
      h += '<div class="pub-card__media"><img src="' + escAttr(assetRoot(p.cover)) +
           '" alt="" loading="lazy" decoding="async"></div>';
    }
    h += '<div class="pub-card__body">';
    h += '<div class="pub-title">' + titleHtml + '</div>';
    if (p.authors_text) {
      var authorsHtml = (ctx.members && p.author_ids && p.author_ids.length)
        ? linkAuthors(p.authors_text, p.author_ids, { members: ctx.members, currentId: ctx.currentId, lang: lang })
        : esc(p.authors_text);
      h += '<div class="pub-authors">' + authorsHtml + '</div>';
    }
    if (p.venue) h += '<div class="pub-venue">' + esc(p.venue) + '</div>';
    if (p.status) h += '<div class="pub-status">' + esc(statusLabel(p.status, lang)) + '</div>';

    if (p.tags && p.tags.length) {
      h += '<div class="pub-tags">' + p.tags.map(function (tg) {
        var label = lang === 'cn' ? (tg.label_cn || tg.label) : tg.label;
        var cls = 'pub-tag pub-tag--' + escAttr(tg.kind || 'venue');
        if (tg.source) {
          var title = lang === 'cn' ? '期刊指标来源' : 'Journal metric source';
          if (tg.year_note) title += ' · ' + (lang === 'cn' ? (tg.year_note_cn || tg.year_note) : tg.year_note);
          return '<a class="' + cls + '" href="' + escAttr(tg.source) +
            '" target="_blank" rel="noopener" title="' + escAttr(title) + '">' + esc(label) + '</a>';
        }
        return '<span class="' + cls + '">' + esc(label) + '</span>';
      }).join('') + '</div>';
    }

    var order = ['pdf', 'code', 'project', 'pages', 'doi', 'video', 'bibtex'];
    var links = p.links || {};
    var linkLabels = { pdf: ['PDF', 'PDF'], code: ['Code', '代码'], project: ['Project', '项目'], pages: ['Paper', '论文'], doi: ['DOI', 'DOI'], video: ['Video', '视频'], bibtex: ['Bib File', 'Bib文件'] };
    var linkItems = order.filter(function (k) { return links[k]; }).map(function (k) {
      return '<a class="pub-link pub-link--' + k + '" href="' + escAttr(assetRoot(links[k])) +
             '" target="_blank" rel="noopener">' + linkLabels[k][lang === 'cn' ? 1 : 0] + '</a>';
    });

    // One-click Copy BibTeX button (no href attribute; only emitted when verified bibliographic fields exist)
    var synthBib = buildBibtex(p);
    var bibUrl = links.bibtex || '';
    if (synthBib || bibUrl) {
      linkItems.push(
        '<button type="button" class="pub-btn-bib"' +
        (synthBib ? ' data-bib="' + escAttr(synthBib) + '"' : '') +
        (bibUrl ? ' data-bib-url="' + escAttr(bibUrl) + '"' : '') +
        '>' + (lang === 'cn' ? '复制 BibTeX' : 'Copy BibTeX') + '</button>'
      );
    }
    if (linkItems.length) h += '<div class="pub-links">' + linkItems.join('') + '</div>';

    var tldr = lang === 'cn' ? (p.tldr_cn || p.tldr) : p.tldr;
    if (tldr) h += '<p class="pub-tldr"><strong>TL;DR</strong> ' + esc(tldr) + '</p>';
    var abstract = lang === 'cn' ? (p.abstract_cn || p.abstract) : p.abstract;
    if (abstract) {
      if (abstract.length > (lang === 'cn' ? 140 : 280)) {
        h += '<details class="pub-abstract-details"><summary>' + (lang === 'cn' ? '展开摘要' : 'Abstract') +
             '</summary><p class="pub-abstract">' + esc(abstract) + '</p></details>';
      } else {
        h += '<p class="pub-abstract">' + esc(abstract) + '</p>';
      }
    }
    h += '</div></li>';
    return h;
  }

  // ---- Filterable list controller for publications.html ----
  function initFilter(containerId, papers, lang, memberNameById, ctx) {
    ctx = ctx || {};
    var root = document.getElementById(containerId);
    if (!root) return;

    var state = {
      pillar: 'all',
      highlight: 'all',
      type: 'all',
      status: 'all',
      year: 'all',
      topic: 'all',
      author: 'all',
      q: '',
      advancedOpen: false
    };

    // Hydrate initial filter state from URL query parameters if present
    if (typeof location !== 'undefined' && location.search && typeof URLSearchParams !== 'undefined') {
      try {
        var sp = new URLSearchParams(location.search);
        ['pillar', 'highlight', 'type', 'status', 'year', 'topic', 'author'].forEach(function (k) {
          var v = sp.get(k);
          if (v) state[k] = v;
        });
        if (sp.get('q')) state.q = sp.get('q');
        if (state.topic !== 'all' || state.author !== 'all') state.advancedOpen = true;
      } catch (e) {}
    }

    var types = uniq(papers.map(function (p) { return p.type; }));
    var statuses = uniq(papers.map(statusOf));
    var years = uniq(papers.map(function (p) { return p.year; })).sort(function (a, b) { return b - a; });
    var topics = uniq([].concat.apply([], papers.map(function (p) { return p.topic || []; }))).sort();
    var authors = uniq([].concat.apply([], papers.map(function (p) { return p.author_ids || []; }))).sort();

    var pillarDefs = [
      ['vfm', 'Foundation Models', '视觉基础模型'],
      ['mllm', 'Multimodal & LLM', '多模态与大模型'],
      ['recon', 'Reconstruction & SR', '重建与超分辨'],
      ['sim', 'Hemodynamics & Physics', '血流与物理仿真'],
      ['clinical', 'Clinical Quantitative', '临床定量与队列']
    ].filter(function (def) {
      return papers.some(function (p) { return pillarsOf(p).indexOf(def[0]) >= 0; });
    });

    var highlightDefs = [
      ['featured', 'Featured', '代表作'],
      ['oral_award', 'Oral / Award', 'Oral / 奖项'],
      ['top_tier', 'CCF-A / JCR Q1', 'CCF-A / JCR Q1'],
      ['open_code', 'Open Code', '开源代码']
    ].filter(function (def) {
      return papers.some(function (p) { return matchesHighlight(p, def[0]); });
    });

    function hasActiveFilters() {
      return state.pillar !== 'all' || state.highlight !== 'all' || state.type !== 'all' ||
             state.status !== 'all' || state.year !== 'all' || state.topic !== 'all' ||
             state.author !== 'all' || Boolean(state.q);
    }

    function syncUrl() {
      if (typeof history === 'undefined' || !history.replaceState || typeof location === 'undefined' || !location.pathname) return;
      try {
        var sp = new URLSearchParams();
        ['pillar', 'highlight', 'type', 'status', 'year', 'topic', 'author'].forEach(function (k) {
          if (state[k] !== 'all') sp.set(k, state[k]);
        });
        if (state.q) sp.set('q', state.q);
        var qs = sp.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
      } catch (e) {}
    }

    function chip(label, value, active, facet) {
      return '<button type="button" class="chip' + (active ? ' chip--active' : '') +
        '" aria-pressed="' + active + '" data-facet="' + facet + '" data-value="' + escAttr(value) + '">' + esc(label) + '</button>';
    }

    function renderFilters() {
      var h = '';
      h += '<div class="filter-row filter-row--search"><div class="filter-search-wrap"><input class="filter-search" type="search" aria-label="' +
           (lang === 'cn' ? '搜索论文' : 'Search publications') + '" placeholder="' +
           (lang === 'cn' ? '搜索标题 / 作者 / 期刊 / 主题…' : 'Search title / author / venue / topic…') +
           '" value="' + escAttr(state.q) + '"><span class="filter-kbd" aria-hidden="true">/</span></div>';
      if (hasActiveFilters()) {
        h += '<button type="button" class="filter-reset-btn" data-action="reset">' +
             (lang === 'cn' ? '重置筛选' : 'Reset filters') + '</button>';
      }
      h += '</div>';

      if (pillarDefs.length > 1) {
        h += '<div class="filter-row"><span class="filter-label">' +
             (lang === 'cn' ? '研究方向' : 'Direction') + '</span>';
        h += chip(lang === 'cn' ? '全部' : 'All', 'all', state.pillar === 'all', 'pillar');
        pillarDefs.forEach(function (def) {
          h += chip(def[lang === 'cn' ? 2 : 1], def[0], state.pillar === def[0], 'pillar');
        });
        h += '</div>';
      }

      if (highlightDefs.length > 0) {
        h += '<div class="filter-row"><span class="filter-label">' +
             (lang === 'cn' ? '精选标记' : 'Highlights') + '</span>';
        h += chip(lang === 'cn' ? '全部' : 'All', 'all', state.highlight === 'all', 'highlight');
        highlightDefs.forEach(function (def) {
          h += chip(def[lang === 'cn' ? 2 : 1], def[0], state.highlight === def[0], 'highlight');
        });
        h += '</div>';
      }

      if (types.length > 1) {
        h += '<div class="filter-row"><span class="filter-label">' +
             (lang === 'cn' ? '类型' : 'Type') + '</span>';
        h += chip(lang === 'cn' ? '全部' : 'All', 'all', state.type === 'all', 'type');
        types.forEach(function (t) {
          var labels = { journal: ['Journal', '期刊'], conference: ['Conference', '会议'], preprint: ['Preprint', '预印本'], other: ['Other', '其他'] };
          h += chip(labels[t] ? labels[t][lang === 'cn' ? 1 : 0] : t, t, state.type === t, 'type');
        });
        h += '</div>';
      }

      if (statuses.length > 1) {
        h += '<div class="filter-row"><span class="filter-label">' + (lang === 'cn' ? '状态' : 'Status') + '</span>';
        h += chip(lang === 'cn' ? '全部' : 'All', 'all', state.status === 'all', 'status');
        statuses.forEach(function (s) { h += chip(statusLabel(s, lang), s, state.status === s, 'status'); });
        h += '</div>';
      }

      if (years.length > 1) {
        h += '<div class="filter-row"><span class="filter-label">' +
             (lang === 'cn' ? '年份' : 'Year') + '</span>';
        h += chip(lang === 'cn' ? '全部' : 'All', 'all', state.year === 'all', 'year');
        years.forEach(function (y) {
          h += chip(String(y), String(y), state.year === String(y), 'year');
        });
        h += '</div>';
      }

      var hasAdvanced = topics.length > 1 || authors.length > 1;
      if (hasAdvanced) h += '<details class="filter-advanced"' + (state.advancedOpen ? ' open' : '') + '><summary>' +
        (lang === 'cn' ? '更多筛选：主题与作者' : 'More filters: topic and author') + '</summary>';

      if (topics.length > 1) {
        h += '<div class="filter-row"><span class="filter-label">' +
             (lang === 'cn' ? '主题' : 'Topic') + '</span>';
        h += chip(lang === 'cn' ? '全部' : 'All', 'all', state.topic === 'all', 'topic');
        topics.forEach(function (tp) {
          h += chip(tp, tp, state.topic === tp, 'topic');
        });
        h += '</div>';
      }

      if (authors.length > 1) {
        h += '<div class="filter-row"><span class="filter-label">' +
             (lang === 'cn' ? '作者' : 'Author') + '</span>';
        h += chip(lang === 'cn' ? '全部' : 'All', 'all', state.author === 'all', 'author');
        authors.forEach(function (a) {
          var name = memberNameById ? memberNameById(a) : a;
          h += chip(name || a, a, state.author === a, 'author');
        });
        h += '</div>';
      }
      if (hasAdvanced) h += '</details>';

      root.querySelector('.filters').innerHTML = h;
    }

    function applyFilters() {
      var q = state.q.toLowerCase().trim();
      var shown = papers.filter(function (p) {
        if (state.pillar !== 'all' && pillarsOf(p).indexOf(state.pillar) < 0) return false;
        if (state.highlight !== 'all' && !matchesHighlight(p, state.highlight)) return false;
        if (state.type !== 'all' && p.type !== state.type) return false;
        if (state.status !== 'all' && statusOf(p) !== state.status) return false;
        if (state.year !== 'all' && String(p.year) !== state.year) return false;
        if (state.topic !== 'all' && !(p.topic || []).length) return false;
        if (state.topic !== 'all' && (p.topic || []).indexOf(state.topic) < 0) return false;
        if (state.author !== 'all' && (p.author_ids || []).indexOf(state.author) < 0) return false;
        if (q) {
          var hay = ((p.id || '') + ' ' + p.title + ' ' + (p.authors_text || '') + ' ' + (p.venue || '') + ' ' + (p.topic || []).join(' ')).toLowerCase();
          (p.author_ids || []).forEach(function (id) {
            var member = (ctx.members || {})[id];
            if (member) hay += ' ' + (member.en || '').toLowerCase() + ' ' + (member.cn || '');
          });
          if (hay.indexOf(q) < 0) return false;
        }
        return true;
      });
      var list = root.querySelector('.pub-list');
      list.innerHTML = shown.length
        ? shown.map(function (p) { return renderCard(p, lang, ctx); }).join('')
        : '<li class="pub-empty">' + (lang === 'cn' ? '没有匹配的论文。' : 'No matching papers.') + '</li>';
      root.querySelector('.filter-count').textContent =
        (lang === 'cn' ? '共 ' : '') + shown.length +
        (lang === 'cn' ? ' 篇' : (shown.length === 1 ? ' paper' : ' papers'));
      syncUrl();
    }

    root.addEventListener('click', function (e) {
      if (!e.target || !e.target.closest) return;
      var btn = e.target.closest('.chip');
      if (btn && btn.dataset && btn.dataset.facet) {
        state[btn.dataset.facet] = btn.dataset.value;
        renderFilters();
        applyFilters();
        return;
      }
      var resetBtn = e.target.closest('.filter-reset-btn');
      if (resetBtn && resetBtn.dataset && resetBtn.dataset.action === 'reset') {
        state.pillar = 'all';
        state.highlight = 'all';
        state.type = 'all';
        state.status = 'all';
        state.year = 'all';
        state.topic = 'all';
        state.author = 'all';
        state.q = '';
        renderFilters();
        applyFilters();
      }
    });

    root.addEventListener('input', function (e) {
      if (e.target && e.target.classList && e.target.classList.contains('filter-search')) {
        state.q = e.target.value;
        var prevHadReset = Boolean(root.querySelector && root.querySelector('.filter-reset-btn'));
        var nowHasReset = hasActiveFilters();
        if (prevHadReset !== nowHasReset && root.querySelector) {
          var searchInput = root.querySelector('.filter-search');
          var cursor = searchInput ? searchInput.selectionStart : null;
          renderFilters();
          var nextInput = root.querySelector('.filter-search');
          if (nextInput && nextInput.focus) {
            nextInput.focus();
            if (cursor != null && nextInput.setSelectionRange) nextInput.setSelectionRange(cursor, cursor);
          }
        }
        applyFilters();
      }
    });

    root.addEventListener('toggle', function (e) {
      if (e.target && e.target.classList && e.target.classList.contains('filter-advanced')) {
        state.advancedOpen = e.target.open;
      }
    }, true);

    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('keydown', function (e) {
        if (e.key === '/' && (!document.activeElement || !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName))) {
          var searchInput = root.querySelector && root.querySelector('.filter-search');
          if (searchInput && searchInput.focus) {
            e.preventDefault();
            searchInput.focus();
          }
        }
      });
    }

    renderFilters();
    applyFilters();
  }

  function uniq(arr) {
    var seen = {}, out = [];
    arr.forEach(function (v) { if (v != null && v !== '' && !seen[v]) { seen[v] = out.push(v); } });
    return out;
  }

  global.Pub = {
    renderCard: renderCard,
    initFilter: initFilter,
    memberNews: memberNews,
    buildBibtex: buildBibtex,
    pillarsOf: pillarsOf,
    esc: esc
  };
})(window);
