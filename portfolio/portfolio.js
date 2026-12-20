/* =========================================================
   CKx Portfolio — portfolio.js
   Opens a portfolio in a popup. Pages are ready-made images
   (data-pages in index.html), so nothing is drawn while scrolling.
   A card without data-pages draws its PDF with PDF.js instead,
   and if PDF.js can't load, uses the browser's own PDF viewer.
   ========================================================= */

(function () {
  'use strict';

  const items = Array.from(document.querySelectorAll('.folio'));
  if (!items.length) return;

  const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const totalEl = document.querySelector('[data-folio-total]');
  if (totalEl) totalEl.textContent = items.length;

  /* ---------- Result tags ----------
     Set on each card as data-status="can passed" (space-separated codes).
     Tags always show in the order listed here: application, interview, scholarship. */
  const STATUS = {
    'can':            { text: 'มีสิทธิ์สัมภาษณ์',        color: 'green', icon: 'check' },
    'noright':        { text: 'ไม่มีสิทธิ์สัมภาษณ์',      color: 'red',   icon: 'cross' },
    'wait-apply':     { text: 'รอประกาศผลการรับสมัคร',  color: 'gray',  icon: 'clock' },
    'declined':       { text: 'สละสิทธิ์สัมภาษณ์',       color: 'red',   icon: 'cross' },
    'passed':         { text: 'ผ่านการสัมภาษณ์',        color: 'green', icon: 'check' },
    'failed':         { text: 'ไม่ผ่านการสัมภาษณ์',      color: 'red',   icon: 'cross' },
    'wait-interview': { text: 'รอประกาศผลการสัมภาษณ์', color: 'gray',  icon: 'clock' },
    'scholarship':    { text: 'ได้รับทุนการศึกษา',       color: 'gold',  icon: 'star' }
  };
  const ICONS = {
    check: 'M5 12.5l4.5 4.5L19 7.5',
    cross: 'M6 6l12 12M18 6L6 18',
    clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5V12l3 2',
    star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z'
  };

  items.forEach(function (item) {
    const meta = item.querySelector('.folio__meta');
    const codes = (item.dataset.status || '').split(/\s+/).filter(Boolean);

    codes.forEach(function (code) {
      if (!STATUS[code]) console.warn('portfolio.js: unknown data-status "' + code + '"');
    });

    Object.keys(STATUS).forEach(function (code) {
      if (!codes.includes(code)) return;
      const s = STATUS[code];
      const tag = document.createElement('span');
      tag.className = 'folio__tag folio__tag--' + s.color;
      tag.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + ICONS[s.icon] + '"/></svg>';
      tag.append(s.text);
      meta.append(tag);
    });
  });

  /* ---------- PDF.js: only downloaded if a card has no page images ---------- */
  let libPromise = null;
  function loadLib() {
    if (!libPromise) {
      libPromise = new Promise(function (resolve, reject) {
        const script = document.createElement('script');
        script.src = PDFJS + 'pdf.min.js';
        script.onload = function () {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
          resolve(window.pdfjsLib);
        };
        script.onerror = reject;
        document.head.appendChild(script);
      });
    }
    return libPromise;
  }

  /* ---------- Popup viewer ---------- */
  const dialog = document.getElementById('viewer');
  const titleEl = dialog.querySelector('.viewer__title');
  const deptEl = dialog.querySelector('.viewer__dept');
  const body = dialog.querySelector('[data-viewer-body]');
  const pagesEl = dialog.querySelector('[data-viewer-pages]');
  const statusEl = dialog.querySelector('[data-viewer-status]');
  const openLink = dialog.querySelector('[data-viewer-open]');
  const downloadLink = dialog.querySelector('[data-viewer-download]');
  const closeBtn = dialog.querySelector('[data-viewer-close]');

  let session = 0;      // ignores late results from a previously opened file
  let pageObserver = null;
  let lastTrigger = null;

  function setStatus(text) {
    statusEl.textContent = text || '';
    statusEl.hidden = !text;
  }

  function setLinks(url, ok) {
    [openLink, downloadLink].forEach(function (a) {
      a.href = ok ? url : '#';
      a.setAttribute('aria-disabled', String(!ok));
      a.tabIndex = ok ? 0 : -1;
    });
  }

  function renderPage(pdf, num, holder, mySession) {
    pdf.getPage(num).then(function (page) {
      if (mySession !== session) return;
      const width = Math.min(holder.clientWidth || 880, 880);
      const base = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: (width / base.width) * dpr });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      holder.prepend(canvas);
      return page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
    });
  }

  // Adds an empty, correctly sized box per page; draw(n, box) fills it when it gets close
  function buildPages(count, ratio, draw) {
    pageObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        pageObserver.unobserve(e.target);
        draw(Number(e.target.dataset.page), e.target);
      });
    }, { root: body, rootMargin: '1600px 0px' });

    for (let n = 1; n <= count; n++) {
      const holder = document.createElement('div');
      holder.className = 'viewer__page';
      holder.dataset.page = n;
      holder.style.aspectRatio = ratio;
      const tag = document.createElement('span');
      tag.className = 'viewer__page-num';
      tag.textContent = n + ' / ' + count;
      holder.appendChild(tag);
      pagesEl.appendChild(holder);
      pageObserver.observe(holder);
    }
    setStatus('');
  }

  function showImages(item) {
    const count = Number(item.dataset.pageCount);
    buildPages(count, '1600 / 2262', function (n, holder) {
      const img = document.createElement('img');
      img.decoding = 'async';
      img.alt = 'หน้า ' + n + ' จาก ' + count;
      img.src = item.dataset.pages + n + '.webp';
      holder.prepend(img);
    });
  }

  function showPdf(url, mySession) {
    loadLib().then(function (lib) {
      return lib.getDocument(url).promise.then(function (pdf) {
        return pdf.getPage(1).then(function (first) {
          if (mySession !== session) return;
          const v = first.getViewport({ scale: 1 });
          buildPages(pdf.numPages, v.width + ' / ' + v.height, function (n, holder) {
            renderPage(pdf, n, holder, mySession);
          });
        });
      }).catch(function () {
        if (mySession !== session) return;
        setLinks(url, false);
        setStatus('ยังไม่มีไฟล์พอร์ตโฟลิโอนี้ หรือโหลดไฟล์ไม่สำเร็จ');
      });
    }, function () {
      // PDF.js didn't load: let the browser show the PDF itself
      if (mySession !== session) return;
      setStatus('');
      const frame = document.createElement('iframe');
      frame.className = 'viewer__frame';
      frame.src = url;
      frame.title = titleEl.textContent;
      pagesEl.appendChild(frame);
    });
  }

  function openViewer(item, trigger) {
    session += 1;
    const mySession = session;
    lastTrigger = trigger || null;

    const url = item.getAttribute('data-pdf');
    titleEl.textContent = item.querySelector('.folio__uni').textContent;
    deptEl.textContent = item.querySelector('.folio__dept').textContent;
    downloadLink.setAttribute('download', url.split('/').pop());
    pagesEl.innerHTML = '';
    body.scrollTop = 0;
    setStatus('กำลังโหลด…');
    setLinks(url, true);

    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    document.body.classList.add('viewer-open');

    if (item.dataset.pages) showImages(item);
    else showPdf(url, mySession);
  }

  function closeViewer() {
    if (dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }

  dialog.addEventListener('close', function () {
    session += 1;
    if (pageObserver) pageObserver.disconnect();
    pagesEl.innerHTML = '';
    document.body.classList.remove('viewer-open');
    if (lastTrigger) lastTrigger.focus();
  });

  closeBtn.addEventListener('click', closeViewer);

  // Click on the dark backdrop closes the popup
  dialog.addEventListener('click', function (e) {
    if (e.target === dialog) closeViewer();
  });

  items.forEach(function (item) {
    const btn = item.querySelector('.folio__open');
    btn.addEventListener('click', function () { openViewer(item, btn); });
    // Start fetching page 1 as soon as the pointer is on the card
    if (item.dataset.pages) {
      item.addEventListener('pointerenter', function () {
        new Image().src = item.dataset.pages + '1.webp';
      }, { once: true });
    }
  });
})();
