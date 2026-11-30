/* Palette Forge UI — classic script, uses window.PaletteForge from logic.js. */
(function () {
  'use strict';

  var PF = window.PaletteForge;
  var STORAGE_KEY = 'palette-forge:saved';

  var state = {
    base: '#4a90d9',
    mode: 'complementary',
    palette: [],
    locks: [false, false, false, false, false]
  };

  var els = {
    baseColor: document.getElementById('base-color'),
    baseHex: document.getElementById('base-hex'),
    harmony: document.getElementById('harmony'),
    randomize: document.getElementById('randomize'),
    status: document.getElementById('status'),
    palette: document.getElementById('palette'),
    saveName: document.getElementById('save-name'),
    saveBtn: document.getElementById('save-btn'),
    savedList: document.getElementById('saved-list'),
    savedEmpty: document.getElementById('saved-empty'),
    exportCss: document.getElementById('export-css'),
    exportJson: document.getElementById('export-json'),
    toast: document.getElementById('toast')
  };

  var toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('show');
    }, 1800);
  }

  function copyText(text, msg) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        toast(msg);
      } catch (e) {
        toast('Copy failed — ' + text);
      }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { toast(msg); },
        fallback
      );
    } else {
      fallback();
    }
  }

  function download(filename, text) {
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function regenerate() {
    var fresh = PF.generateHarmony(state.base, state.mode);
    state.palette = PF.applyLocks(fresh, state.palette.length ? state.palette : fresh, state.locks);
    render();
  }

  function render() {
    els.baseHex.textContent = state.base;
    els.palette.innerHTML = '';
    state.palette.forEach(function (hex, i) {
      var best = PF.bestTextColor(hex);
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'swatch';
      card.setAttribute('aria-label', 'Swatch ' + (i + 1) + ' ' + hex + ' — click to copy');

      var color = document.createElement('span');
      color.className = 'swatch-color';
      color.style.display = 'block';
      color.style.background = hex;

      var body = document.createElement('span');
      body.className = 'swatch-body';
      body.style.display = 'block';

      var label = document.createElement('span');
      label.className = 'swatch-hex';
      label.textContent = hex;

      var badge = document.createElement('span');
      badge.className = 'swatch-badge';
      badge.textContent = 'Text ' + best.color + ' · ' + best.ratio.toFixed(2) + ':1';

      var lock = document.createElement('span');
      lock.className = 'swatch-lock';
      lock.setAttribute('role', 'button');
      lock.setAttribute('aria-pressed', String(state.locks[i]));
      lock.setAttribute('tabindex', '0');
      lock.textContent = state.locks[i] ? 'Locked' : 'Lock';
      lock.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.locks[i] = !state.locks[i];
        render();
      });
      lock.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          ev.stopPropagation();
          state.locks[i] = !state.locks[i];
          render();
        }
      });

      body.appendChild(label);
      body.appendChild(badge);
      body.appendChild(lock);
      card.appendChild(color);
      card.appendChild(body);
      card.addEventListener('click', function () {
        copyText(hex, 'Copied ' + hex);
      });
      els.palette.appendChild(card);
    });
    els.status.textContent = state.mode + ' · base ' + state.base;
  }

  function loadSaved() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function storeSaved(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  function renderSaved() {
    var list = loadSaved();
    els.savedList.innerHTML = '';
    els.savedEmpty.style.display = list.length ? 'none' : '';
    list.forEach(function (entry) {
      var li = document.createElement('li');

      var name = document.createElement('span');
      name.className = 'saved-name';
      name.textContent = entry.name;

      var swatches = document.createElement('span');
      swatches.className = 'saved-swatches';
      entry.palette.forEach(function (hex) {
        var s = document.createElement('span');
        s.style.background = hex;
        s.title = hex;
        swatches.appendChild(s);
      });

      var loadBtn = document.createElement('button');
      loadBtn.className = 'btn';
      loadBtn.type = 'button';
      loadBtn.textContent = 'Load';
      loadBtn.addEventListener('click', function () {
        state.palette = entry.palette.slice();
        state.base = entry.palette[0];
        state.locks = [false, false, false, false, false];
        els.baseColor.value = state.base;
        render();
        toast('Loaded "' + entry.name + '"');
      });

      var delBtn = document.createElement('button');
      delBtn.className = 'btn';
      delBtn.type = 'button';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', function () {
        storeSaved(loadSaved().filter(function (e) { return e.name !== entry.name; }));
        renderSaved();
        toast('Deleted "' + entry.name + '"');
      });

      li.appendChild(name);
      li.appendChild(swatches);
      li.appendChild(loadBtn);
      li.appendChild(delBtn);
      els.savedList.appendChild(li);
    });
  }

  function exportCssText() {
    var lines = [':root {'];
    state.palette.forEach(function (hex, i) {
      lines.push('  --palette-' + (i + 1) + ': ' + hex + ';');
    });
    lines.push('}');
    return lines.join('\n') + '\n';
  }

  function exportJsonText() {
    return JSON.stringify({
      name: state.mode + ' palette',
      base: state.base,
      harmony: state.mode,
      colors: state.palette
    }, null, 2) + '\n';
  }

  els.baseColor.addEventListener('input', function () {
    state.base = els.baseColor.value;
    regenerate();
  });
  els.harmony.addEventListener('change', function () {
    state.mode = els.harmony.value;
    regenerate();
  });
  els.randomize.addEventListener('click', function () {
    state.base = PF.randomBaseColor();
    els.baseColor.value = state.base;
    regenerate();
    toast('Random base: ' + state.base);
  });
  els.exportCss.addEventListener('click', function () {
    download('palette.css', exportCssText());
    toast('Exported palette.css');
  });
  els.exportJson.addEventListener('click', function () {
    download('palette.json', exportJsonText());
    toast('Exported palette.json');
  });
  els.saveBtn.addEventListener('click', function () {
    var name = els.saveName.value.trim();
    if (!name) {
      toast('Give the palette a name first');
      els.saveName.focus();
      return;
    }
    var list = loadSaved().filter(function (e) { return e.name !== name; });
    list.push({ name: name, base: state.base, harmony: state.mode, palette: state.palette.slice() });
    storeSaved(list);
    els.saveName.value = '';
    renderSaved();
    toast('Saved "' + name + '"');
  });

  regenerate();
  renderSaved();
})();
