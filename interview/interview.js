/* =========================================================
   CKx Portfolio — interview.js
   Question list: Sort (major + university), search, live
   numbering, tag chips and counts. Works alongside ../index.js.
   ========================================================= */

(function () {
  'use strict';

  const list = document.querySelector('[data-faq-list]');
  if (!list) return;

  const items = Array.from(list.querySelectorAll('.faq'));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const search = document.getElementById('faq-search');
  const searchBox = search.closest('.faq-search');
  const clearBtn = document.querySelector('.faq-search__clear');

  const status = document.querySelector('[data-faq-status]');
  const empty = document.querySelector('[data-faq-empty]');
  const resetBtn = document.querySelector('[data-faq-reset]');
  const totalEl = document.querySelector('[data-faq-total]');

  /* ---------- Tags ----------
     Majors and universities are separate: data-major="coe me" data-uni="mu psu".
     Add a line here when you add a new code. */
  const MAJOR = { coe: 'วิศวะคอม', me: 'วิศวะเครื่องกล' };
  const UNI = { mu: 'มหิดล', ku: 'ม.เกษตร', psu: 'มอ.', cmu: 'มช.', cu: 'จุฬา' };

  // codesOf(item, 'major') -> ["coe", "me"]
  function codesOf(item, key) {
    return (item.dataset[key] || '').trim().split(/\s+/).filter(Boolean);
  }

  items.forEach(function (item) {
    const box = item.querySelector('.faq__tags');
    const majors = codesOf(item, 'major');
    const unis = codesOf(item, 'uni');
    const names = majors.map(function (c) { return MAJOR[c] || c.toUpperCase(); })
      .concat(unis.map(function (c) { return UNI[c] || c.toUpperCase(); }));

    names.forEach(function (text) {
      const chip = document.createElement('span');
      chip.className = 'faq__tag';
      chip.textContent = text;
      box.appendChild(chip);
    });

    // Text used for searching: the whole row, plus the tag codes
    item._searchText = (item.textContent + ' ' + majors.concat(unis).join(' '))
      .replace(/\s+/g, ' ').toLowerCase();
  });

  /* ---------- Sort choice: at most one major and one university ---------- */
  const current = { major: '', uni: '' }; // '' = All

  function matches(item, major, uni) {
    if (major && !codesOf(item, 'major').includes(major)) return false;
    if (uni && !codesOf(item, 'uni').includes(uni)) return false;
    if (!major || !uni) return true;
    // Both chosen: one "Questioned At" line must name that major AND university,
    // so "วิศวะคอม มช." + "วิศวะเครื่องกล มหิดล" doesn't count as วิศวะคอม มหิดล
    return Array.from(item.querySelectorAll('.faq__asked li')).some(function (li) {
      return li.textContent.includes(MAJOR[major]) && li.textContent.includes(UNI[uni]);
    });
  }
  if (totalEl) totalEl.textContent = items.length;

  function apply(animate) {
    const q = search.value.trim().toLowerCase();
    let shown = 0;

    items.forEach(function (item) {
      const visible = matches(item, current.major, current.uni) &&
        (!q || item._searchText.indexOf(q) !== -1);
      const wasHidden = item.hidden;
      item.hidden = !visible;

      if (visible) {
        shown += 1;
        item.querySelector('.faq__num').textContent = shown; // renumber 1..n
        if (animate && !reduceMotion.matches && (wasHidden || animate === 'all')) {
          item.classList.remove('is-entering');
          void item.offsetWidth; // restart the animation
          item.style.setProperty('--n', Math.min(shown - 1, 10));
          item.classList.add('is-entering');
        }
      }
    });

    status.innerHTML = 'Showing <strong>' + shown + '</strong> of ' + items.length + ' questions';
    empty.hidden = shown !== 0;
    searchBox.classList.toggle('has-value', search.value !== '');
    clearBtn.hidden = search.value === '';
  }

  items.forEach(function (item) {
    item.addEventListener('animationend', function () { item.classList.remove('is-entering'); });
  });

  /* ---------- Sort button + panel ---------- */
  const sortRoot = document.querySelector('[data-faq-sort]');
  const sortBtn = sortRoot.querySelector('.faq-sort__button');
  const sortPanel = sortRoot.querySelector('.faq-sort__panel');
  const sortClear = sortRoot.querySelector('[data-sort-clear]');
  const pills = [];

  function buildPills(key, names) {
    const box = sortRoot.querySelector('[data-sort-group="' + key + '"]');
    // "All" ('') comes first in each group
    [''].concat(Object.keys(names)).forEach(function (code) {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'faq-sort__pill';
      pill.textContent = code ? names[code] : 'All';
      pill.dataset.key = key;
      pill.dataset.code = code;
      pill.addEventListener('click', function () {
        // Choosing another pill replaces it; pressing the chosen one goes back to All
        current[key] = current[key] === code ? '' : code;
        updateSort();
        apply('all');
      });
      box.appendChild(pill);
      pills.push(pill);
    });
  }
  buildPills('major', MAJOR);
  buildPills('uni', UNI);

  function updateSort() {
    pills.forEach(function (pill) {
      const key = pill.dataset.key;
      const code = pill.dataset.code;
      const major = key === 'major' ? code : current.major;
      const uni = key === 'uni' ? code : current.uni;
      pill.setAttribute('aria-pressed', String(current[key] === code));
      // Dimmed = no question for this choice
      pill.classList.toggle('is-none', !items.some(function (it) { return matches(it, major, uni); }));
    });
    const chosen = Boolean(current.major || current.uni);
    sortBtn.classList.toggle('has-choice', chosen);
    sortClear.hidden = !chosen;
  }

  // Both groups back to All
  function clearSort() {
    current.major = current.uni = '';
    updateSort();
    apply('all');
  }

  function setPanel(open) {
    sortPanel.hidden = !open;
    sortBtn.setAttribute('aria-expanded', String(open));
  }

  sortBtn.addEventListener('click', function () { setPanel(sortPanel.hidden); });
  sortClear.addEventListener('click', function () {
    clearSort();
    sortBtn.focus(); // the clear button has just hidden itself
  });

  // Close on an outside click, when keyboard focus leaves, or with Esc
  document.addEventListener('click', function (e) {
    if (!sortRoot.contains(e.target)) setPanel(false);
  });
  sortRoot.addEventListener('focusout', function (e) {
    if (e.relatedTarget && !sortRoot.contains(e.relatedTarget)) setPanel(false);
  });
  sortRoot.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || sortPanel.hidden) return;
    setPanel(false);
    sortBtn.focus();
  });

  updateSort();

  function resetAll() {
    search.value = '';
    clearSort();
  }

  /* ---------- Search ---------- */
  search.addEventListener('input', function () { apply(true); });

  clearBtn.addEventListener('click', function () {
    search.value = '';
    apply(true);
    search.focus();
  });

  search.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && search.value) {
      search.value = '';
      apply(true);
    }
  });

  // Press "/" anywhere to jump to the search box
  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement.isContentEditable) return;
    e.preventDefault();
    search.focus();
  });

  resetBtn.addEventListener('click', function () {
    resetAll();
    search.focus();
  });

  /* ---------- Only one question open at a time ----------
     Details that share a name close each other (built into the browser) */
  items.forEach(function (item) {
    const details = item.querySelector('details');
    details.name = 'faq';

    // Closing a long answer above can push this question off the top: bring it back
    details.addEventListener('toggle', function () {
      if (!details.open) return;
      setTimeout(function () {
        const navHeight = document.getElementById('site-header').offsetHeight;
        if (details.open && item.getBoundingClientRect().top < navHeight) {
          item.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
        }
      }, 420); // after the open/close animation
    });
  });

  /* ---------- Open a question from the URL (#q3) ---------- */
  function openFromHash() {
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (!target || !target.classList.contains('faq')) return;
    if (target.hidden) resetAll();
    target.querySelector('details').open = true;
    target.scrollIntoView({ block: 'center' });
  }

  apply(false);
  openFromHash();
  window.addEventListener('hashchange', openFromHash);
})();
