/* Big Walk Walkthrough - static interactions (no dependencies). */
(function () {
  'use strict';

  var $ = function (sel, scope) { return (scope || document).querySelector(sel); };
  var $$ = function (sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); };

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function readJson(id) {
    var node = document.getElementById(id);
    if (!node) return null;
    try { return JSON.parse(node.textContent); } catch (err) { return null; }
  }

  /* ---------------------------------------------------------- navigation */
  function normalise(pathname) {
    return pathname.replace(/\/+$/, '') || '/';
  }

  function markActiveNav() {
    var here = normalise(window.location.pathname);
    var hereFirst = here.split('/')[1] || '';
    var exact = [];
    var prefix = [];
    $$('.site-header a[href^="/"]').forEach(function (link) {
      var path = normalise(link.getAttribute('href').split('#')[0]);
      if (path === here) exact.push(link);
      else if (path !== '/' && hereFirst && path.split('/')[1] === hereFirst) prefix.push(link);
    });
    (exact.length ? exact : prefix).forEach(function (link) {
      link.setAttribute('aria-current', 'page');
    });
  }

  function wireNavPanels() {
    document.addEventListener('click', function (event) {
      $$('details.site-nav-more[open], details.mobile-nav[open]').forEach(function (details) {
        if (!details.contains(event.target)) details.removeAttribute('open');
      });
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      $$('details.site-nav-more[open], details.mobile-nav[open]').forEach(function (details) {
        details.removeAttribute('open');
      });
    });
  }

  /* ------------------------------------------------------------ lightbox */
  function wireZoomables() {
    $$('.zoomable-image__trigger').forEach(function (trigger) {
      var dialog = trigger.nextElementSibling;
      if (!dialog || dialog.tagName !== 'DIALOG') return;
      trigger.addEventListener('click', function () {
        if (!dialog.open) dialog.showModal();
      });
      $$('.zoomable-image__close', dialog).forEach(function (button) {
        button.addEventListener('click', function () { dialog.close(); });
      });
      dialog.addEventListener('click', function (event) {
        if (event.target === dialog) dialog.close();
      });
    });
  }

  /* --------------------------------------------------------- lazy video */
  function wireVideos() {
    $$('.video-load-button').forEach(function (button) {
      button.addEventListener('click', function () {
        var id = button.getAttribute('data-video-id');
        if (!id) return;
        var start = button.getAttribute('data-video-start');
        var frame = document.createElement('div');
        frame.className = 'video-frame';
        var iframe = document.createElement('iframe');
        iframe.title = ($('h3', button.closest('section') || document) || {}).textContent || 'Big Walk video';
        iframe.src = 'https://www.youtube-nocookie.com/embed/' + id + (start ? '?start=' + start : '');
        iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
        iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        iframe.setAttribute('allowfullscreen', '');
        frame.appendChild(iframe);
        var host = button.closest('.video-frame') || button.parentNode;
        host.parentNode.replaceChild(frame, host);
      });
    });
  }

  /* -------------------------------------------------------- clue finder */
  function wireClueFinder() {
    var root = $('.clue-finder');
    if (!root) return;
    var items = readJson('big-walk-clue-data') || [];
    var input = $('.clue-finder__input', root);
    if (!input) return;
    var bar = $('.clue-finder__bar', root);
    var results = document.createElement('div');
    results.className = 'clue-finder__results';
    results.setAttribute('aria-live', 'polite');
    results.hidden = true;
    root.appendChild(results);

    var clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'clue-finder__clear';
    clear.textContent = 'Clear';
    clear.hidden = true;
    bar.appendChild(clear);

    function render() {
      var query = input.value.trim();
      var normalised = query.toLowerCase();
      clear.hidden = !query;
      if (!normalised) {
        results.hidden = true;
        results.innerHTML = '';
        return;
      }
      var matches = items.filter(function (item) {
        return String(item.keywords || '').indexOf(normalised) !== -1;
      }).slice(0, 6);

      results.hidden = false;
      if (!matches.length) {
        results.innerHTML = '<p class="clue-finder__empty">No exact clue match for &ldquo;' + esc(query) +
          '&rdquo;. Check the <a href="/map">Interactive Map</a> or <a href="/puzzles">All Puzzles Directory</a>.</p>';
        return;
      }
      results.innerHTML = '<ul>' + matches.map(function (item) {
        return '<li><a href="/' + esc(item.slug) + '"><strong>' + esc(item.h1) + '</strong><span>' +
          esc(item.tower) + ' &middot; ' + esc(item.area) + '</span></a></li>';
      }).join('') + '</ul>';
    }

    input.addEventListener('input', render);
    clear.addEventListener('click', function () {
      input.value = '';
      render();
      input.focus();
    });
    $$('.clue-finder__chip', root).forEach(function (chip) {
      chip.addEventListener('click', function () {
        input.value = chip.textContent.trim();
        render();
      });
    });
  }

  /* -------------------------------------------------------- map explorer */
  function wireMapExplorer() {
    var data = readJson('big-walk-map-data');
    var section = $('.map-explorer');
    if (!data || !section) return;

    var points = data.points || [];
    var categories = data.categories || [];
    var storageKey = data.storageKey || 'big-walk-map-v1';

    var mapCanvas = $('.schematic-map', section);
    var island = $('.schematic-map__island', mapCanvas);
    var detail = $('.map-detail', section);
    var list = $('.map-location-list', section);
    var search = $('.map-search input', section);
    var filters = $$('.map-category-filters button', section);
    var spoilerToggle = $('.map-spoiler-toggle input', section);
    var status = $('.map-explorer__intro p[aria-live]', section);
    var resetButton = $('.map-checklist-header button', section);

    var state = {
      query: '',
      category: 'all',
      spoilers: false,
      selectedId: points.length ? points[0].id : '',
      completed: {}
    };

    try {
      var saved = window.localStorage.getItem(storageKey);
      if (saved) {
        JSON.parse(saved).forEach(function (id) { state.completed[id] = true; });
      }
    } catch (err) {
      try { window.localStorage.removeItem(storageKey); } catch (e2) { /* ignore */ }
    }

    function persist() {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(Object.keys(state.completed).filter(function (id) {
          return state.completed[id];
        })));
      } catch (err) { /* storage disabled */ }
    }

    function visiblePoints() {
      var query = state.query.trim().toLowerCase();
      return points.filter(function (point) {
        if (!state.spoilers && point.spoiler) return false;
        if (state.category !== 'all' && point.category !== state.category) return false;
        if (!query) return true;
        return (point.name + ' ' + point.summary + ' ' + point.landmark).toLowerCase().indexOf(query) !== -1;
      });
    }

    function countCompleted() {
      return Object.keys(state.completed).filter(function (id) { return state.completed[id]; }).length;
    }

    function render() {
      var visible = visiblePoints();
      var selected = visible.filter(function (point) { return point.id === state.selectedId; })[0] || visible[0];

      /* markers */
      $$('.map-marker', mapCanvas).forEach(function (node) { node.remove(); });
      $$('.map-empty', mapCanvas).forEach(function (node) { node.remove(); });

      var markerHtml = visible.map(function (point) {
        var done = !!state.completed[point.id];
        var isSelected = selected && selected.id === point.id;
        var classes = 'map-marker map-marker--' + point.category + (done ? ' is-complete' : '') + (isSelected ? ' is-selected' : '');
        return '<button class="' + classes + '" type="button" style="left:' + point.x + '%;top:' + point.y + '%"' +
          ' aria-label="' + esc(point.name) + (done ? ', complete' : '') + '" aria-pressed="' + (isSelected ? 'true' : 'false') +
          '" data-point="' + esc(point.id) + '"><span>' + (done ? '&check;' : '') + '</span><small>' + esc(point.name) + '</small></button>';
      }).join('');

      var holder = document.createElement('div');
      holder.innerHTML = markerHtml;
      var anchor = island;
      while (holder.firstChild) {
        anchor.parentNode.insertBefore(holder.firstChild, anchor.nextSibling);
        anchor = anchor.nextSibling;
      }

      if (!visible.length) {
        var empty = document.createElement('p');
        empty.className = 'map-empty';
        empty.textContent = 'No locations match those filters.';
        mapCanvas.insertBefore(empty, $('.map-mobile-hud', mapCanvas) || null);
      }

      /* mobile quick bar */
      var hud = $('.map-mobile-hud', mapCanvas);
      if (!selected) {
        if (hud) hud.remove();
      } else {
        if (!hud) {
          hud = document.createElement('div');
          hud.className = 'map-mobile-hud';
          hud.setAttribute('role', 'region');
          hud.setAttribute('aria-label', 'Selected map location quick bar');
          mapCanvas.appendChild(hud);
        }
        var done = !!state.completed[selected.id];
        hud.innerHTML = '<div class="map-mobile-hud__copy"><strong>' + esc(selected.name) + '</strong><span>' +
          esc(selected.landmark) + '</span></div><div class="map-mobile-hud__actions"><a href="' + esc(selected.href) +
          '">Open guide &rarr;</a><button type="button" data-toggle="' + esc(selected.id) + '">' +
          (done ? '&check; Done' : 'Mark done') + '</button></div>';
      }

      /* detail card */
      if (!selected) {
        detail.innerHTML = '<p>Select a visible marker to read its route note.</p>';
      } else {
        var doneSel = !!state.completed[selected.id];
        detail.innerHTML = '<p class="map-detail__category">' + esc(selected.category) + (selected.spoiler ? ' &middot; spoiler' : '') +
          '</p><h3>' + esc(selected.name) + '</h3><p>' + esc(selected.summary) + '</p>' +
          '<dl><div><dt>Look for</dt><dd>' + esc(selected.landmark) + '</dd></div>' +
          '<div><dt>Evidence</dt><dd>' + esc(selected.sourceLabel) + '</dd></div></dl>' +
          '<div class="map-detail__actions"><a href="' + esc(selected.href) + '">Open guide <span aria-hidden="true">&rarr;</span></a>' +
          '<button type="button" data-toggle="' + esc(selected.id) + '">' + (doneSel ? 'Mark incomplete' : 'Mark complete') + '</button></div>';
      }

      /* checklist */
      list.innerHTML = visible.map(function (point) {
        var done2 = !!state.completed[point.id];
        var isSelected = selected && selected.id === point.id;
        var classes = (done2 ? 'is-complete' : '') + (isSelected ? ' is-selected' : '');
        return '<article class="' + classes.trim() + '">' +
          '<button type="button" data-toggle="' + esc(point.id) + '" aria-label="' + (done2 ? 'Mark incomplete' : 'Mark complete') + ': ' + esc(point.name) + '">' + (done2 ? '&check;' : '') + '</button>' +
          '<div><h4><button type="button" data-select="' + esc(point.id) + '" aria-expanded="' + (isSelected ? 'true' : 'false') + '">' + esc(point.name) + '</button></h4>' +
          '<p>' + esc(point.landmark) + '</p>' +
          (isSelected ? '<p class="map-location-list__summary">' + esc(point.summary) + '</p>' : '') +
          '</div><a href="' + esc(point.href) + '" aria-label="Open guide for ' + esc(point.name) + '">Guide &rarr;</a></article>';
      }).join('');

      /* status + controls */
      if (status) {
        status.textContent = 'Showing ' + visible.length + ' of ' + points.length + ' locations \u00b7 ' + countCompleted() + ' marked complete';
      }
      filters.forEach(function (button) {
        var match = button.getAttribute('data-cat') || '';
        button.setAttribute('aria-pressed', match === state.category ? 'true' : 'false');
      });
      if (resetButton) resetButton.disabled = countCompleted() === 0;
    }

    function select(id) {
      state.selectedId = id;
      render();
    }

    function toggle(id) {
      if (state.completed[id]) delete state.completed[id];
      else state.completed[id] = true;
      persist();
      render();
    }

    filters.forEach(function (button, index) {
      var category = categories[index];
      button.setAttribute('data-cat', category ? category.id : 'all');
      button.addEventListener('click', function () {
        state.category = button.getAttribute('data-cat') || 'all';
        render();
      });
    });

    if (search) {
      search.addEventListener('input', function () {
        state.query = search.value;
        render();
      });
    }

    if (spoilerToggle) {
      spoilerToggle.addEventListener('change', function () {
        state.spoilers = spoilerToggle.checked;
        render();
      });
    }

    if (resetButton) {
      resetButton.addEventListener('click', function () {
        state.completed = {};
        persist();
        render();
      });
    }

    section.addEventListener('click', function (event) {
      var toggleTarget = event.target.closest('[data-toggle]');
      if (toggleTarget && section.contains(toggleTarget)) {
        event.preventDefault();
        toggle(toggleTarget.getAttribute('data-toggle'));
        return;
      }
      var selectTarget = event.target.closest('[data-select], .map-marker');
      if (selectTarget && section.contains(selectTarget)) {
        var id = selectTarget.getAttribute('data-select') || selectTarget.getAttribute('data-point');
        if (id) select(id);
      }
    });

    render();
  }

  /* ---------------------------------------------------------------- boot */
  function boot() {
    markActiveNav();
    wireNavPanels();
    wireZoomables();
    wireVideos();
    wireClueFinder();
    wireMapExplorer();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
