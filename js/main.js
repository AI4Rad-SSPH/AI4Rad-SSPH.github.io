(function(){
  var h = document.documentElement;
  var b = document.getElementById('themeToggle');
  if (!b) return;
  var s = null;
  try { s = localStorage.getItem('ai4rad-theme'); } catch (e) {}
  if (s === 'dark' || s === 'light') {
    h.setAttribute('data-theme', s);
  } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    h.setAttribute('data-theme', 'dark');
  } else {
    h.setAttribute('data-theme', 'light');
  }
  update();
  b.addEventListener('click', function(){
    var c = h.getAttribute('data-theme');
    h.setAttribute('data-theme', c === 'dark' ? 'light' : 'dark');
    try { localStorage.setItem('ai4rad-theme', h.getAttribute('data-theme')); } catch (e) {}
    update();
  });
  function update(){
    var c = h.getAttribute('data-theme');
    var icon = c === 'dark' ? 'sun' : 'moon';
    b.innerHTML = '<span class="ic ic--' + icon + ' nav__theme-icon"></span>';
    var cn = h.lang === 'zh-CN' || (window.location && window.location.search && new URLSearchParams(window.location.search).get('lang') === 'cn');
    var label = cn ? (c === 'dark' ? '切换浅色模式' : '切换深色模式') : (c === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    b.setAttribute('title', label);
    b.setAttribute('aria-label', label);
  }
  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(e){
      var saved = null;
      try { saved = localStorage.getItem('ai4rad-theme'); } catch (err) {}
      if (!saved) {
        h.setAttribute('data-theme', e.matches ? 'dark' : 'light');
        update();
      }
    });
  }
})();

// Scroll elevation, subtle reading progress bar, and gentle hero parallax (respecting prefers-reduced-motion)
(function(){
  if (!document.querySelector || !window.addEventListener) return;
  var nav = document.querySelector('.nav');
  if (!nav) return;
  var progress = document.createElement('div');
  progress.className = 'nav__progress';
  progress.setAttribute('aria-hidden', 'true');
  nav.appendChild(progress);

  var heroPanel = document.querySelector('.hero--home__panel');
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    var run = function () {
      ticking = false;
      var y = window.scrollY || window.pageYOffset || 0;
      if (nav.classList) nav.classList.toggle('nav--scrolled', y > 8);
      var docH = Math.max(document.documentElement.scrollHeight - window.innerHeight, 0);
      var ratio = docH > 120 ? Math.min(Math.max(y / docH, 0), 1) : 0;
      nav.style.setProperty('--scroll-progress', ratio.toFixed(4));
      if (heroPanel && !reduced && y < 680) {
        heroPanel.style.setProperty('--hero-parallax', Math.round(y * 0.06) + 'px');
      }
    };
    if (window.requestAnimationFrame) window.requestAnimationFrame(run);
    else run();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();

// Staggered scroll reveal (respecting prefers-reduced-motion)
(function(){
  var r = document.querySelectorAll('.reveal');
  if (!r.length) return;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || typeof IntersectionObserver === 'undefined') {
    r.forEach(function(x){ if (x.classList) x.classList.add('visible'); });
    return;
  }
  r.forEach(function(x, idx){
    if (idx < 4 && x.style && x.style.setProperty) {
      x.style.setProperty('--reveal-delay', (idx * 35) + 'ms');
    }
  });
  var o = new IntersectionObserver(function(e){
    e.forEach(function(x){
      if (x.isIntersecting) {
        x.target.classList.add('visible');
        if (o.unobserve) o.unobserve(x.target);
      }
    });
  }, { threshold: 0.05, rootMargin: '0px 0px -24px 0px' });
  r.forEach(function(x){ o.observe(x); });
})();

(function(){
  var l = document.querySelectorAll('.nav__link');
  var s = [];
  l.forEach(function(x){
    var href = x.getAttribute('href');
    if (!href || href[0] !== '#') return;
    var i = href.slice(1);
    var e = document.getElementById(i);
    if (e) s.push({ link: x, sec: e });
  });
  if (!s.length || typeof IntersectionObserver === 'undefined') return;
  var o = new IntersectionObserver(function(e){
    e.forEach(function(x){
      if (!x.isIntersecting) return;
      l.forEach(function(y){ y.classList.remove('active'); });
      var m = s.filter(function(y){ return y.sec === x.target; })[0];
      if (m) m.link.classList.add('active');
    });
  }, { rootMargin: '-30% 0px -60% 0px', threshold: 0 });
  s.forEach(function(x){ o.observe(x.sec); });
})();

// Shared accessible toast notification & clipboard utility
var ai4radToastTimer = null;
function showToast(message) {
  if (!document.body || !document.createElement) return;
  var el = document.getElementById('ai4rad-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'ai4rad-toast';
    el.className = 'ai4rad-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.innerHTML = '<span class="ai4rad-toast__dot" aria-hidden="true"></span><span></span>';
  el.lastChild.textContent = message;
  el.classList.add('is-visible');
  if (ai4radToastTimer) clearTimeout(ai4radToastTimer);
  ai4radToastTimer = setTimeout(function(){
    el.classList.remove('is-visible');
  }, 2400);
}

function copyTextToClipboard(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(function(){
      return fallbackCopy(text);
    });
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text) {
  if (!document.body || !document.createElement) return false;
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
  return true;
}

window.showToast = showToast;
window.copyTextToClipboard = copyTextToClipboard;

function memberInitials(member, lang) {
  var name = lang === 'cn' ? member.name_cn : member.name_en;
  if (!name) name = lang === 'cn' ? member.name_en : member.name_cn;
  if (!name) return '?';
  name = name.trim();
  // For pure Chinese names, use the last two characters (given name) when possible.
  if (/^[\u4e00-\u9fa5]+$/.test(name)) {
    if (name.length >= 2) return name.slice(-2);
    return name;
  }
  var parts = name.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
}

function renderAvatar(member, lang, extraClass) {
  var alt = lang === 'cn' ? member.name_cn : member.name_en;
  if (member.avatar_type === 'photo' && member.avatar_path) {
    return '<img src="' + member.avatar_path + '" alt="' + alt + '" loading="lazy" decoding="async">';
  }
  return '<div class="avatar-ph" aria-hidden="true">' + memberInitials(member, lang) + '</div>';
}

function avatarUrl(member) {
  if (member.avatar_type === 'photo' && member.avatar_path) {
    return member.avatar_path;
  }
  return null;
}

// Where a member's avatar should link: internal member page if they have one,
// otherwise their external homepage, otherwise nowhere.
function memberLink(member, lang) {
  if (member.page) return 'members/?id=' + encodeURIComponent(member.id) + (lang === 'cn' ? '&lang=cn' : '');
  if (member.homepage) return member.homepage;
  return '';
}

function renderLeader(member, lang) {
  var name = lang === 'cn' ? member.name_cn : member.name_en;
  var nameOther = lang === 'cn' ? member.name_en : member.name_cn;
  var dept = lang === 'cn' ? member.department_cn : member.department;
  var aff = lang === 'cn' ? member.affiliation_cn : member.affiliation;
  var tagArr = (lang === 'cn' ? member.tags_cn : member.tags_en) || member.tags || [];
  var tags = tagArr.map(function(x){ return '<span class="leader-card__tag">' + x + '</span>'; }).join('');
  var link = memberLink(member, lang);
  var aOpen = link ? '<a href="' + link + '"' + (member.page ? '' : ' target="_blank" rel="noopener"') + '>' : '';
  var aClose = link ? '</a>' : '';
  var title = lang === 'cn' ? member.title_cn : member.title;
  var dataId = member.id ? ' data-member-id="' + member.id + '"' : '';
  return '<div class="leader-card reveal"' + dataId + '><div class="leader-card__avatar">' + aOpen + renderAvatar(member, lang) + aClose + '</div><div class="leader-card__body"><div class="leader-card__name">' + aOpen + name + aClose + '<span class="leader-card__name-en">' + nameOther + '</span></div><div class="leader-card__tags">' + tags + '</div><div class="leader-card__meta">' + title + ' · ' + aff + '<br>' + dept + '</div></div></div>';
}

function renderPI(member, lang) {
  var name = lang === 'cn' ? member.name_cn : member.name_en;
  var nameOther = lang === 'cn' ? member.name_en : member.name_cn;
  var degree = lang === 'cn' ? member.degree_cn : member.degree;
  var major = lang === 'cn' ? member.major_cn : member.major;
  var univ = lang === 'cn' ? member.university_cn : member.university;
  var pos = lang === 'cn' ? member.position_cn : member.position;
  var dept = lang === 'cn' ? member.department_cn : member.department;
  var aff = lang === 'cn' ? member.affiliation_cn : member.affiliation;
  var link = memberLink(member, lang);
  var home = link ? '<a href="' + link + '"' + (member.page ? '' : ' target="_blank" rel="noopener"') + '>' : '';
  var homeEnd = link ? '</a>' : '';
  var line1Parts = [];
  if (degree) line1Parts.push(degree);
  if (univ) line1Parts.push(univ);
  if (major) line1Parts.push(major);
  var line1 = line1Parts.join(' · ');
  var line2Parts = [];
  if (pos) line2Parts.push(pos);
  if (aff) line2Parts.push(aff);
  if (dept) line2Parts.push(dept);
  if (member.role === 'postdoc' && member.year) line2Parts.push(lang === 'cn' ? member.year + '年入站' : 'Joined in ' + member.year);
  var line2 = line2Parts.join(' · ');
  var dataId = member.id ? ' data-member-id="' + member.id + '"' : '';
  return '<div class="pi-card reveal"' + dataId + '><div class="pi-card__avatar">' + home + renderAvatar(member, lang) + homeEnd + '</div><div class="pi-card__body"><div class="pi-card__name">' + home + name + homeEnd + '<span class="' + (lang === 'cn' ? 'pi-card__name-en' : 'pi-card__name-cn') + '">' + nameOther + '</span></div><div class="pi-card__meta">' + line1 + (line1 && line2 ? '<br>' : '') + line2 + '</div></div></div>';
}

function renderMemberCard(member, lang) {
  var name = lang === 'cn' ? member.name_cn : member.name_en;
  var nameOther = lang === 'cn' ? member.name_en : member.name_cn;
  var link = memberLink(member, lang);
  var home = link ? '<a href="' + link + '"' + (member.page ? '' : ' target="_blank" rel="noopener"') + '>' : '';
  var homeEnd = link ? '</a>' : '';
  var metaParts = [];
  var degreeLead = member.role === 'phd'
    ? (lang === 'cn' ? '博士' : 'PhD')
    : (member.role === 'master'
        ? (lang === 'cn' ? '硕士' : 'Master’s')
        : (member.degree ? (lang === 'cn' ? (member.degree_cn || member.degree) : member.degree) : ''));
  if (degreeLead) metaParts.push(degreeLead);
  ['university', 'school', 'program', 'major', 'note'].forEach(function(field) {
    var value = lang === 'cn' ? (member[field + '_cn'] || member[field]) : member[field];
    if (value && !/^(直博生|学术型硕士|专业型硕士|Direct-Entry PhD|Academic Master’s|Professional Master’s)$/i.test(value)) {
      metaParts.push(value);
    }
  });
  if (member.year) {
    if (member.role === 'alumni') {
      metaParts.push(lang === 'cn' ? member.year + '届' : 'Class of ' + member.year);
    } else {
      metaParts.push(member.year + (lang === 'cn' ? '级' : ' cohort'));
      if (member.expected_grad) {
        metaParts.push(lang === 'cn' ? '预计' + member.expected_grad + '年毕业' : 'Expected ' + member.expected_grad);
      }
    }
  }
  var meta = metaParts.join(' · ');
  if (member.links && member.links.github) {
    meta += ' · <a href="' + member.links.github + '" target="_blank" rel="noopener">GitHub</a>';
  }
  var dataId = member.id ? ' data-member-id="' + member.id + '"' : '';
  return '<div class="member-card"' + dataId + '><div class="member-card__avatar">' + home + renderAvatar(member, lang) + homeEnd + '</div><div class="member-card__info"><div class="member-card__name">' + home + name + homeEnd + ' <span class="' + (lang === 'cn' ? 'member-card__name-en' : 'member-card__name-cn') + '">' + nameOther + '</span></div><div class="member-card__meta">' + meta + '</div></div></div>';
}

function renderTeam(data, lang) {
  var container = document.getElementById('team-content');
  if (!container) return;
  var phdCount = ((data.phd_medical || []).length) + ((data.phd_engineering || []).length);
  var masterCount = ((data.master_medical || []).length) + ((data.master_engineering || []).length);
  var jumpItems = [];
  if (data.leader && data.leader.length) jumpItems.push(['#leader', lang === 'cn' ? '团队负责人' : 'Lab Leader', data.leader.length]);
  if (data.pi && data.pi.length) jumpItems.push(['#investigators', lang === 'cn' ? '独立 PI' : 'Independent PIs', data.pi.length]);
  if (data.postdoc && data.postdoc.length) jumpItems.push(['#postdoc', lang === 'cn' ? '博士后' : 'Postdocs', data.postdoc.length]);
  if (phdCount) jumpItems.push(['#phd', lang === 'cn' ? '博士生' : 'PhD', phdCount]);
  if (masterCount) jumpItems.push(['#master', lang === 'cn' ? '硕士生' : 'Master’s', masterCount]);
  if (data.honors_students && data.honors_students.length) jumpItems.push(['#honors', lang === 'cn' ? '荣誉计划' : 'Honors', data.honors_students.length]);
  if (data.alumni && data.alumni.length) jumpItems.push(['#alumni', lang === 'cn' ? '校友' : 'Alumni', data.alumni.length]);

  var html = '';
  if (jumpItems.length > 1) {
    html += '<nav class="team-jump reveal" aria-label="' + (lang === 'cn' ? '团队分组导航' : 'Team sections') + '">' +
      jumpItems.map(function (it) {
        return '<a class="team-jump__pill" href="' + it[0] + '">' + it[1] + ' <span class="team-jump__count">' + it[2] + '</span></a>';
      }).join('') + '</nav>';
  }

  html += '<div id="leader" class="section-label reveal"><span class="section-label__text">' + (lang === 'cn' ? '团队负责人' : 'Lab Leader') + '</span><span class="section-label__line"></span></div>';
  html += (data.leader || []).map(function(m){ return renderLeader(m, lang); }).join('');

  html += '<div id="investigators" class="section-label reveal" style="margin-top:40px;"><span class="section-label__text">' + (lang === 'cn' ? '独立 PI' : 'Independent Principal Investigators') + '</span><span class="section-label__line"></span></div>';
  html += '<div class="pi-grid">' + (data.pi || []).map(function(m){ return renderPI(m, lang); }).join('') + '</div>';

  if (data.postdoc && data.postdoc.length) {
    html += '<div id="postdoc" class="reveal" style="margin-top:40px;"><div class="section-label"><span class="section-label__text">' + (lang === 'cn' ? '博士后' : 'Postdoctoral Researchers') + '</span><span class="section-label__line"></span></div>';
    html += '<div class="pi-grid">' + data.postdoc.map(function(m){ return renderPI(m, lang); }).join('') + '</div>';
    html += '</div>';
  }

  html += '<div id="phd" class="student-category reveal"><div class="section-label"><span class="section-label__text">' + (lang === 'cn' ? '博士研究生' : 'PhD Students') + '</span><span class="section-label__line"></span></div>';
  html += '<div class="student-category__sub"><div class="student-category__sub-label">' + (lang === 'cn' ? '医学博士' : 'Medicine') + '</div><div class="member-grid">' + (data.phd_medical || []).map(function(m){ return renderMemberCard(m, lang); }).join('') + '</div></div>';
  html += '<div class="student-category__sub"><div class="student-category__sub-label">' + (lang === 'cn' ? '工学博士' : 'Engineering') + '</div><div class="member-grid">' + (data.phd_engineering || []).map(function(m){ return renderMemberCard(m, lang); }).join('') + '</div></div>';
  html += '</div>';

  html += '<div id="master" class="student-category reveal"><div class="section-label"><span class="section-label__text">' + (lang === 'cn' ? '硕士研究生' : 'Master’s Students') + '</span><span class="section-label__line"></span></div>';
  html += '<div class="student-category__sub"><div class="student-category__sub-label">' + (lang === 'cn' ? '医学硕士' : 'Medicine') + '</div><div class="member-grid">' + (data.master_medical || []).map(function(m){ return renderMemberCard(m, lang); }).join('') + '</div></div>';
  html += '<div class="student-category__sub"><div class="student-category__sub-label">' + (lang === 'cn' ? '工学硕士' : 'Engineering') + '</div><div class="member-grid">' + (data.master_engineering || []).map(function(m){ return renderMemberCard(m, lang); }).join('') + '</div></div>';
  html += '</div>';

  if (data.honors_students && data.honors_students.length) {
    html += '<div id="honors" class="student-category reveal"><div class="section-label"><span class="section-label__text">' + (lang === 'cn' ? '荣誉计划学生' : 'Honors Program Students') + '</span><span class="section-label__line"></span></div><div class="member-grid">' + data.honors_students.map(function(m){ return renderMemberCard(m, lang); }).join('') + '</div></div>';
  }

  html += '<div id="alumni" class="alumni-section reveal" style="margin-top:48px;"><div class="section-label"><span class="section-label__text">' + (lang === 'cn' ? '毕业致谢' : 'Alumni') + '</span><span class="section-label__line"></span></div><div class="member-grid">' + (data.alumni || []).map(function(m){ return renderMemberCard(m, lang); }).join('') + '</div></div>';

  container.innerHTML = html;

  setTimeout(function(){
    var r = container.querySelectorAll('.reveal');
    if (typeof IntersectionObserver === 'undefined') {
      r.forEach(function(x){ if (x.classList) x.classList.add('visible'); });
      return;
    }
    var o = new IntersectionObserver(function(e){
      e.forEach(function(x){ if (x.isIntersecting) x.target.classList.add('visible'); });
    }, { threshold: 0.05 });
    r.forEach(function(x){ o.observe(x); });
  }, 40);
}

// Visual linkage between Team members and their Lab Publications (invoked after renderTeam)
function enhanceTeamWithPubs(papers, lang) {
  var container = document.getElementById('team-content');
  if (!container || !Array.isArray(papers) || !container.querySelectorAll) return;
  var labPapers = papers.filter(function(p){ return p.lab !== false; });
  var byAuthor = {};
  labPapers.forEach(function(p){
    (p.author_ids || []).forEach(function(aid){
      if (!byAuthor[aid]) byAuthor[aid] = [];
      byAuthor[aid].push(p);
    });
  });
  var pubPage = lang === 'cn' ? 'publications_ch.html' : 'publications.html';
  var cards = container.querySelectorAll('[data-member-id]');
  cards.forEach(function(card){
    var id = card.getAttribute('data-member-id');
    var list = byAuthor[id];
    if (!list || !list.length) return;
    list.sort(function(a, b){
      return (b.year || 0) - (a.year || 0) || String(b.published_date || '').localeCompare(String(a.published_date || ''));
    });
    var latest = list[0];
    var venueShort = String(latest.venue || '').replace(/,\s*\d{4}$/, '').trim();
    var targetBody = card.querySelector('.member-card__info, .pi-card__body, .leader-card__body');
    if (!targetBody || targetBody.querySelector('.member-pub-link')) return;
    var row = document.createElement('div');
    row.className = 'member-pub-link';
    var pill = document.createElement('a');
    pill.className = 'member-pub-pill';
    pill.href = pubPage + '?author=' + encodeURIComponent(id);
    pill.textContent = lang === 'cn'
      ? (list.length + ' 篇实验室成果 →')
      : (list.length + (list.length === 1 ? ' lab paper →' : ' lab papers →'));
    pill.title = lang === 'cn' ? '在论文库中筛选该成员参与的研究' : 'Filter lab publications by this member';
    row.appendChild(pill);
    if (venueShort) {
      var vSpan = document.createElement('span');
      vSpan.className = 'member-pub-venue';
      vSpan.textContent = (latest.year ? latest.year + ' · ' : '') + venueShort;
      row.appendChild(vSpan);
    }
    targetBody.appendChild(row);
  });
}

window.enhanceTeamWithPubs = enhanceTeamWithPubs;
