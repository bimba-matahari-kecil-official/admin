(function () {
  window.BMK = window.BMK || {};
  BMK.views = BMK.views || {};
  var ui = BMK.ui;
  var api = BMK.api;

  var activeFlush = null;
  window.addEventListener('beforeunload', function () { if (activeFlush) activeFlush(); });
  window.addEventListener('pagehide', function () { if (activeFlush) activeFlush(); });
  window.addEventListener('hashchange', function () { if (activeFlush) activeFlush(); });
  document.addEventListener('visibilitychange', function () {
    if (activeFlush && document.visibilityState === 'hidden') activeFlush();
  });

  /* =====================================================
     HELPERS
     ===================================================== */
  function uid(prefix) {
    return (prefix || 'tk') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function parseTags(raw) {
    var seen = {};
    return String(raw || '').split(',').map(function (t) {
      return t.trim().replace(/\s+/g, ' ');
    }).filter(function (t) {
      if (!t) return false;
      var k = t.toLowerCase();
      if (seen[k]) return false;
      seen[k] = 1;
      return true;
    });
  }

  function whenText(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    var now = new Date();
    var sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    var yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    var isYest = d.getFullYear() === yest.getFullYear() && d.getMonth() === yest.getMonth() && d.getDate() === yest.getDate();
    var hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (sameDay) return hm;
    if (isYest) return 'Kemarin';
    return ui.tanggal(d, 'short');
  }

  var ALLOWED_STYLE = {
    'background-color': 1, 'color': 1, 'text-align': 1,
    'font-weight': 1, 'font-style': 1, 'text-decoration': 1
  };
  var ALLOWED_CLASS = {
    'note-tasks': 1, 'note-task': 1, 'note-task-text': 1, 'note-table': 1,
    'note-callout': 1, 'note-code': 1, 'note-clip': 1, 'note-drawing': 1,
    'note-link': 1, 'is-done': 1
  };
  var ALLOWED_TAGS = {
    P: 1, DIV: 1, BR: 1, H1: 1, H2: 1, H3: 1, H4: 1, UL: 1, OL: 1, LI: 1,
    BLOCKQUOTE: 1, PRE: 1, CODE: 1, STRONG: 1, B: 1, EM: 1, I: 1, U: 1, S: 1,
    STRIKE: 1, SPAN: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TH: 1, TD: 1,
    HR: 1, A: 1, IMG: 1, INPUT: 1, MARK: 1, SUB: 1, SUP: 1,
    FIGURE: 1, FIGCAPTION: 1
  };
  var TAG_ATTRS = {
    A: { href: 1, target: 1, rel: 1, 'class': 1, 'data-note-id': 1 },
    IMG: { src: 1, alt: 1, 'class': 1, width: 1 },
    INPUT: { type: 1, checked: 1, contenteditable: 1 },
    DIV: { 'class': 1, contenteditable: 1, 'data-task-id': 1 },
    SPAN: { 'class': 1, contenteditable: 1 },
    TABLE: { 'class': 1 },
    TH: { colspan: 1, rowspan: 1 },
    TD: { colspan: 1, rowspan: 1 }
  };
  var REMOVE_TAGS = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, LINK: 1, META: 1, HEAD: 1, TITLE: 1 };

  function cleanStyle(value) {
    var out = [];
    String(value || '').split(';').forEach(function (part) {
      var i = part.indexOf(':');
      if (i < 0) return;
      var key = part.slice(0, i).trim().toLowerCase();
      var val = part.slice(i + 1).trim();
      if (!ALLOWED_STYLE[key]) return;
      if (!val || val.length > 60) return;
      if (!/^[#a-zA-Z0-9(),.%\s-]+$/.test(val)) return;
      if (/url|expression|behavior/i.test(val)) return;
      out.push(key + ': ' + val);
    });
    return out.join('; ');
  }

  function cleanClass(value) {
    return String(value || '').split(/\s+/).filter(function (c) { return c && ALLOWED_CLASS[c]; }).join(' ');
  }

  function sanitizeHtml(html) {
    var doc = document.implementation.createHTMLDocument('notes');
    var root = doc.createElement('div');
    root.innerHTML = String(html || '');
    var nodes = Array.prototype.slice.call(root.querySelectorAll('*'));
    nodes.forEach(function (el) {
      if (!el.parentNode) return;
      var tag = el.tagName;
      if (REMOVE_TAGS[tag]) { el.remove(); return; }
      if (!ALLOWED_TAGS[tag]) {
        var frag = doc.createDocumentFragment();
        while (el.firstChild) frag.appendChild(el.firstChild);
        el.parentNode.replaceChild(frag, el);
        return;
      }
      var allowed = TAG_ATTRS[tag] || {};
      Array.prototype.slice.call(el.attributes).forEach(function (a) {
        var name = a.name.toLowerCase();
        var val = a.value;
        if (name === 'style') {
          el.removeAttribute(a.name);
          var style = cleanStyle(val);
          if (style) el.setAttribute('style', style);
          return;
        }
        if (name === 'class') {
          el.removeAttribute(a.name);
          var cls = cleanClass(val);
          if (cls) el.setAttribute('class', cls);
          return;
        }
        if (!allowed[name]) { el.removeAttribute(a.name); return; }
        if (name === 'href' || name === 'src') {
          var safeUrl = /^https?:\/\//i.test(val) || val.charAt(0) === '#' ||
            (name === 'src' && /^data:image\/(png|jpe?g|webp);base64,/i.test(val));
          if (!safeUrl) el.removeAttribute(a.name);
        }
        if (name === 'contenteditable' && val !== 'false' && val !== 'true') el.removeAttribute(a.name);
        if (name === 'data-note-id') {
          var nid = val.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
          if (!nid) el.removeAttribute(a.name); else el.setAttribute('data-note-id', nid);
        }
      });
      if (tag === 'INPUT') {
        if (String(el.getAttribute('type') || '').toLowerCase() !== 'checkbox') { el.remove(); return; }
        el.setAttribute('type', 'checkbox');
        el.setAttribute('contenteditable', 'false');
      }
      if (tag === 'A') {
        if (el.getAttribute('data-note-id')) {
          el.removeAttribute('target');
          el.removeAttribute('rel');
          el.className = cleanClass((el.className || '') + ' note-link');
        } else {
          el.setAttribute('target', '_blank');
          el.setAttribute('rel', 'noopener noreferrer');
        }
      }
      if (tag === 'IMG') {
        var src = el.getAttribute('src') || '';
        if (!/^https:\/\//i.test(src) && !/^data:image\/(png|jpe?g|webp);base64,/i.test(src)) { el.remove(); return; }
        if (!el.getAttribute('alt')) el.setAttribute('alt', 'Gambar catatan');
      }
    });
    return root.innerHTML;
  }

  function textFromHtml(html) {
    var spaced = String(html || '').replace(/<\/(p|div|li|h[1-6]|tr|td|th|blockquote|pre|figure|figcaption|details|summary|table)>/gi, '$& ')
      .replace(/<br\s*\/?>/gi, '$& ');
    var doc = document.implementation.createHTMLDocument('t');
    var div = doc.createElement('div');
    div.innerHTML = spaced;
    return String(div.textContent || '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  }

  function tasksFromHtml(html) {
    var doc = document.implementation.createHTMLDocument('t');
    var root = doc.createElement('div');
    root.innerHTML = String(html || '');
    var rows = Array.prototype.slice.call(root.querySelectorAll('.note-task'));
    if (!rows.length) {
      rows = Array.prototype.slice.call(root.querySelectorAll('input[type=checkbox]')).map(function (cb) {
        return cb.closest('li,div,p') || cb.parentNode;
      }).filter(Boolean);
    }
    return rows.map(function (row, i) {
      var cb = row.querySelector ? row.querySelector('input[type=checkbox]') : null;
      var textEl = row.querySelector ? row.querySelector('.note-task-text') : null;
      var text = textEl ? textEl.textContent : String(row.textContent || '');
      return {
        id: String(row.getAttribute('data-task-id') || ('t' + (i + 1))),
        text: text.trim().replace(/\s+/g, ' ').slice(0, 500),
        done: !!(cb && cb.checked)
      };
    });
  }

  function normalizeNote(n) {
    var note = Object.assign({}, n);
    note.pinned = !!n.pinned && String(n.pinned) !== '0';
    note.contentHtml = String(n.contentHtml || '');
    note.plainText = String(n.plainText || '');
    note.tags = String(n.tags || '');
    note.folderId = String(n.folderId || '');
    note.tasks = tasksFromHtml(note.contentHtml);
    try {
      var raw = JSON.parse(n.tasksJson || '[]');
      if (!note.tasks.length && Array.isArray(raw)) note.tasks = raw;
    } catch (e) { /* abaikan */ }
    return note;
  }

  function folderName(folders, id) {
    if (!id) return 'Tanpa folder';
    var f = folders.filter(function (x) { return x.id === id; })[0];
    return f ? f.name : 'Tanpa folder';
  }

  function descendantIds(folders, id) {
    var out = { };
    function walk(pid) {
      folders.forEach(function (f) {
        if (String(f.parentId || '') === pid && !out[f.id]) { out[f.id] = 1; walk(f.id); }
      });
    }
    walk(id);
    return out;
  }

  function folderOptionsHtml(folders, selected, excludeId) {
    var skip = excludeId ? descendantIds(folders, excludeId) : {};
    if (excludeId) skip[excludeId] = 1;
    var html = '<option value="">Tanpa folder</option>';
    function walk(pid, depth) {
      folders.filter(function (f) { return String(f.parentId || '') === pid && !skip[f.id]; })
        .sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); })
        .forEach(function (f) {
          var prefix = '';
          for (var i = 0; i < depth; i++) prefix += '— ';
          html += '<option value="' + ui.attr(f.id) + '"' + (String(selected || '') === String(f.id) ? ' selected' : '') + '>' + ui.esc(prefix + f.name) + '</option>';
          walk(f.id, depth + 1);
        });
    }
    walk('', 0);
    return html;
  }

  function taskBlock(items) {
    return '<div class="note-tasks">' + items.map(function (text) {
      return '<div class="note-task" data-task-id="' + uid('tk') + '"><input type="checkbox"><span class="note-task-text">' + ui.esc(text) + '</span></div>';
    }).join('') + '</div>';
  }

  var TEMPLATES = [
    {
      value: 'plan', label: 'Rencana mengajar',
      html: '<h2>Tujuan pembelajaran</h2><p>Tuliskan target yang ingin dicapai pada sesi ini.</p>' +
        '<h2>Materi &amp; alat</h2><ul><li>Materi utama</li><li>Alat peraga</li></ul>' +
        '<h2>Langkah kegiatan</h2><ol><li>Pemanasan (5 menit)</li><li>Kegiatan inti (20 menit)</li><li>Penutup &amp; refleksi (5 menit)</li></ol>' +
        '<h2>Persiapan</h2>' + taskBlock(['Siapkan bahan ajar', 'Cek alat peraga', 'Catat kemajuan siswa']) +
        '<p class="note-callout">Sisipkan catatan tambahan bila ada kebutuhan khusus siswa.</p>'
    },
    {
      value: 'tasks', label: 'Daftar tugas',
      html: '<h2>Daftar tugas</h2>' + taskBlock(['Tugas pertama', 'Tugas kedua', 'Tugas ketiga']) +
        '<h3>Catatan</h3><p>Tambahkan tenggat atau detail di sini.</p>'
    },
    {
      value: 'meeting', label: 'Catatan rapat',
      html: '<h2>Informasi rapat</h2><p><b>Tanggal:</b> ' + ui.esc(ui.todayLong()) + '<br><b>Peserta:</b> </p>' +
        '<h2>Agenda</h2><ol><li>Pembukaan</li><li>Pembahasan utama</li><li>Rencana tindak lanjut</li></ol>' +
        '<h2>Keputusan</h2><blockquote>Tuliskan keputusan penting rapat.</blockquote>' +
        '<h2>Tindak lanjut</h2>' + taskBlock(['Tugas dan penanggung jawab', 'Tenggat penyelesaian'])
    },
    {
      value: 'observation', label: 'Observasi siswa',
      html: '<h2>Identitas observasi</h2><p><b>Nama siswa:</b> <br><b>Tanggal:</b> ' + ui.esc(ui.todayLong()) + '</p>' +
        '<h2>Hasil pengamatan</h2><p>Apa yang terlihat pada sesi ini?</p>' +
        '<h2>Kekuatan</h2><ul><li>Kemampuan yang sudah baik</li></ul>' +
        '<h2>Yang perlu dilatih</h2><ul><li>Area yang perlu penguatan</li></ul>' +
        '<h2>Rencana tindak lanjut</h2>' + taskBlock(['Diskusikan dengan orang tua', 'Siapkan latihan tambahan'])
    },
    {
      value: 'journal', label: 'Jurnal harian',
      html: '<h2>Jurnal ' + ui.esc(ui.todayLong()) + '</h2><p>Apa yang terjadi hari ini?</p>' +
        '<h2>Hal yang berjalan baik</h2><ul><li> </li></ul>' +
        '<h2>Hal yang perlu diperbaiki</h2><ul><li> </li></ul>' +
        '<h2>Rencana besok</h2>' + taskBlock(['Rencana pertama'])
    }
  ];

  /* =====================================================
     VIEW (admin & guru)
     ===================================================== */
  function notesPage(ctx) {
    return api.call('notes.list').then(function (data) {
      return {
        html: '<div class="notes-page">' +
          '<div class="notes-page-head">' +
            '<div><div class="eyebrow">Ruang pribadi · ' + ui.esc(ui.roleLabel(ctx.role)) + '</div>' +
            '<h1>Catatan</h1><p class="page-sub">Tulis ide, rencana mengajar, tugas, dan catatan penting dalam satu tempat.</p></div>' +
            '<div class="page-actions">' +
              '<button type="button" class="btn btn-outline" data-top-folder>' + ui.icon('folderPlus', 15) + ' Folder baru</button>' +
              '<button type="button" class="btn btn-primary" data-top-new>' + ui.icon('plus', 15) + ' Catatan baru</button>' +
            '</div>' +
          '</div>' +
          '<div class="notes-shell" id="notesShell">' +
            '<aside class="notes-side">' +
              '<div class="notes-brand"><span class="notes-brand-ic">' + ui.icon('note', 20) + '</span>' +
                '<div><b>Catatan pribadi</b><span>Hanya terlihat oleh Anda</span></div></div>' +
              '<div class="notes-viewnav">' +
                '<button type="button" class="notes-view" data-view="all">' + ui.icon('note', 16) + '<span>Semua catatan</span><b id="nCountAll">0</b></button>' +
                '<button type="button" class="notes-view" data-view="tasks">' + ui.icon('checkSquare', 16) + '<span>Tugas</span><b id="nCountTasks">0</b></button>' +
                '<button type="button" class="notes-view" data-view="starred">' + ui.icon('star', 16) + '<span>Berbintang</span><b id="nCountStar">0</b></button>' +
              '</div>' +
              '<div class="notes-side-head"><span>Folder</span><button type="button" class="icon-btn plain" data-new-folder title="Folder baru">' + ui.icon('plus', 15) + '</button></div>' +
              '<div class="notes-folders" id="notesFolders"></div>' +
              '<div class="notes-side-head"><span>Tag</span></div>' +
              '<div class="notes-taglist" id="notesTags"></div>' +
            '</aside>' +
            '<section class="notes-listpane">' +
              '<div class="notes-list-head">' +
                '<div><h2 id="notesListTitle">Semua catatan</h2><span id="notesListCount">0 catatan</span></div>' +
                '<button type="button" class="icon-btn" data-new-note title="Catatan baru">' + ui.icon('plus', 17) + '</button>' +
              '</div>' +
              '<div class="notes-search"><span>' + ui.icon('search', 15) + '</span><input id="notesSearch" type="search" placeholder="Cari judul, isi, atau tag…" autocomplete="off" /></div>' +
              '<div class="notes-list" id="notesList"></div>' +
            '</section>' +
            '<section class="notes-editorpane" id="notesEditor">' +
              '<div class="notes-empty" id="notesEmpty">' +
                '<span class="notes-empty-ic">' + ui.icon('note', 30) + '</span>' +
                '<h3>Pilih atau buat catatan</h3>' +
                '<p>Catatan bisa berisi teks berformat, checklist, tabel, tulisan tangan, dan klip halaman web.</p>' +
                '<button type="button" class="btn btn-primary" data-new-note>' + ui.icon('plus', 15) + ' Catatan baru</button>' +
              '</div>' +
              '<div class="notes-editor-wrap" id="notesEditorWrap" hidden>' +
                '<div class="notes-editor-head">' +
                  '<button type="button" class="icon-btn notes-back" id="notesBack" title="Kembali">' + ui.icon('arrowLeft', 18) + '</button>' +
                  '<input class="notes-title" id="noteTitle" placeholder="Judul catatan" maxlength="200" autocomplete="off" />' +
                  '<div class="notes-editor-actions">' +
                    '<span class="notes-save-status" id="noteStatus"></span>' +
                    '<button type="button" class="icon-btn notes-pin" id="notePin" title="Sematkan catatan">' + ui.icon('star', 18) + '</button>' +
                    '<button type="button" class="btn btn-primary btn-sm" id="noteSave">Simpan</button>' +
                    '<button type="button" class="icon-btn notes-del" id="noteDelete" title="Hapus catatan">' + ui.icon('trash', 17) + '</button>' +
                  '</div>' +
                '</div>' +
                '<div class="notes-toolbar" id="noteToolbar">' +
                  '<select class="note-tb-select" id="noteBlock" title="Gaya teks">' +
                    '<option value="">Gaya teks</option><option value="p">Paragraf</option><option value="h1">Judul 1</option>' +
                    '<option value="h2">Judul 2</option><option value="h3">Judul 3</option>' +
                  '</select>' +
                  '<button type="button" class="note-tb-btn fmt" data-cmd="bold" title="Tebal"><b>B</b></button>' +
                  '<button type="button" class="note-tb-btn fmt" data-cmd="italic" title="Miring"><i>I</i></button>' +
                  '<button type="button" class="note-tb-btn fmt" data-cmd="underline" title="Garis bawah"><u>U</u></button>' +
                  '<button type="button" class="note-tb-btn fmt" data-cmd="strike" title="Coret"><s>S</s></button>' +
                  '<button type="button" class="note-tb-btn fmt" data-cmd="highlight" title="Stabilo"><span class="tb-hl">A</span></button>' +
                  '<button type="button" class="note-tb-btn" data-cmd="clear" title="Hapus format">Bersih</button>' +
                  '<span class="note-tb-sep"></span>' +
                  '<button type="button" class="note-tb-btn" data-cmd="ul">• Daftar</button>' +
                  '<button type="button" class="note-tb-btn" data-cmd="ol">1. Daftar</button>' +
                  '<button type="button" class="note-tb-btn" data-cmd="task">' + ui.icon('checkSquare', 14) + ' Checklist</button>' +
                  '<button type="button" class="note-tb-btn" data-cmd="quote">Kutipan</button>' +
                  '<button type="button" class="note-tb-btn" data-cmd="pre">' + ui.icon('code', 14) + ' Kode</button>' +
                  '<button type="button" class="note-tb-btn" data-cmd="table">' + ui.icon('table', 14) + ' Tabel</button>' +
                  '<button type="button" class="note-tb-btn" data-cmd="link">' + ui.icon('link', 14) + ' Tautan</button>' +
                  '<button type="button" class="note-tb-btn" data-cmd="noteLink">' + ui.icon('note', 14) + ' Catatan</button>' +
                  '<span class="note-tb-sep"></span>' +
                  '<button type="button" class="note-tb-btn" data-cmd="draw">' + ui.icon('pen', 14) + ' Tulisan</button>' +
                  '<button type="button" class="note-tb-btn" data-cmd="clip">' + ui.icon('external', 14) + ' Klip web</button>' +
                  '<span class="note-tb-sep"></span>' +
                  '<select class="note-tb-select" id="noteTemplate" title="Template siap pakai">' +
                    '<option value="">Template…</option>' +
                    TEMPLATES.map(function (t) { return '<option value="' + t.value + '">' + ui.esc(t.label) + '</option>'; }).join('') +
                  '</select>' +
                '</div>' +
                '<div class="notes-content" id="noteContent" contenteditable="true" spellcheck="true" data-placeholder="Mulai menulis…"></div>' +
                '<div class="notes-editor-foot">' +
                  '<div class="notes-meta-grid">' +
                    '<label><span>Folder</span><select class="select" id="noteFolder"></select></label>' +
                    '<label><span>Tag</span><input class="input" id="noteTags" placeholder="mis. ide, rencana" maxlength="300" /></label>' +
                    '<label><span>Jumlah kata</span><b id="noteWords">0</b></label>' +
                  '</div>' +
                  '<div class="notes-backlinks" id="noteBacklinks"></div>' +
                '</div>' +
              '</div>' +
            '</section>' +
          '</div>' +
        '</div>',
        mount: function (root) { return mountNotes(root, ctx, data); }
      };
    });
  }

  /* =====================================================
     MOUNT
     ===================================================== */
  function mountNotes(root, ctx, data) {
    var st = {
      notes: (data.notes || []).map(normalizeNote),
      folders: (data.folders || []).slice(),
      activeId: '',
      view: 'all',
      folderId: '',
      tag: '',
      q: '',
      collapsed: {},
      dirty: false,
      saving: false,
      queued: false,
      rev: 0,
      saveTimer: null,
      range: null,
      lastSaved: ''
    };
    var shell = root.querySelector('#notesShell');
    var el = {
      folders: root.querySelector('#notesFolders'),
      tags: root.querySelector('#notesTags'),
      list: root.querySelector('#notesList'),
      listTitle: root.querySelector('#notesListTitle'),
      listCount: root.querySelector('#notesListCount'),
      search: root.querySelector('#notesSearch'),
      empty: root.querySelector('#notesEmpty'),
      wrap: root.querySelector('#notesEditorWrap'),
      title: root.querySelector('#noteTitle'),
      status: root.querySelector('#noteStatus'),
      pin: root.querySelector('#notePin'),
      content: root.querySelector('#noteContent'),
      folder: root.querySelector('#noteFolder'),
      tagsInput: root.querySelector('#noteTags'),
      words: root.querySelector('#noteWords'),
      backlinks: root.querySelector('#noteBacklinks'),
      block: root.querySelector('#noteBlock'),
      template: root.querySelector('#noteTemplate'),
      toolbar: root.querySelector('#noteToolbar'),
      countAll: root.querySelector('#nCountAll'),
      countTasks: root.querySelector('#nCountTasks'),
      countStar: root.querySelector('#nCountStar')
    };

    function activeNote() {
      return st.notes.filter(function (n) { return n.id === st.activeId; })[0] || null;
    }

    function setStatus(text, tone) {
      el.status.textContent = text || '';
      el.status.className = 'notes-save-status' + (tone ? ' is-' + tone : '');
    }

    /* ---------- selection ---------- */
    function saveRange() {
      var sel = window.getSelection();
      if (!sel || !sel.rangeCount) return;
      var r = sel.getRangeAt(0);
      if (el.content.contains(r.startContainer) && el.content.contains(r.endContainer)) st.range = r.cloneRange();
    }

    function restoreRange() {
      el.content.focus();
      if (st.range && el.content.contains(st.range.startContainer)) {
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(st.range);
      }
    }

    function insertHtml(html) {
      restoreRange();
      var ok = false;
      try { ok = document.execCommand('insertHTML', false, html); } catch (e) { ok = false; }
      if (!ok) el.content.insertAdjacentHTML('beforeend', html);
      prepareTasks();
      syncCheckboxes();
      saveRange();
      markDirty();
    }

    function exec(cmd, val) {
      restoreRange();
      try { document.execCommand(cmd, false, val || null); } catch (e) { /* abaikan */ }
      saveRange();
      markDirty();
      updateWords();
    }

    function normalizeNestedTasks() {
      var lastFor = new WeakMap();
      Array.prototype.slice.call(el.content.querySelectorAll('.note-task')).forEach(function (row) {
        var textEl = row.parentNode && row.parentNode.closest ? row.parentNode.closest('.note-task-text') : null;
        if (!textEl) return;
        var outer = textEl.closest('.note-task');
        if (!outer || outer === row) return;
        var anchor = lastFor.get(outer) || outer;
        anchor.parentNode.insertBefore(row, anchor.nextSibling);
        lastFor.set(outer, row);
      });
      Array.prototype.forEach.call(el.content.querySelectorAll('.note-task-text .note-tasks'), function (w) {
        if (!w.querySelector('.note-task')) w.remove();
      });
    }

    function taskRowFromSelection() {
      var sel = window.getSelection();
      if (!sel || !sel.rangeCount) return null;
      var node = sel.getRangeAt(0).startContainer;
      var host = node && node.nodeType === 1 ? node : (node ? node.parentElement : null);
      var textEl = host && host.closest ? host.closest('.note-task-text') : null;
      return textEl && el.content.contains(textEl) ? textEl.closest('.note-task') : null;
    }

    function focusTaskText(row) {
      var textEl = row && row.querySelector('.note-task-text');
      if (!textEl) return;
      var range = document.createRange();
      range.selectNodeContents(textEl);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      st.range = range.cloneRange();
      el.content.focus();
    }

    function focusEdge(node, atEnd) {
      if (!node) return;
      var target = node.nodeType === 3 ? node.parentNode : node;
      var range = document.createRange();
      range.selectNodeContents(target);
      range.collapse(!atEnd);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      st.range = range.cloneRange();
      el.content.focus();
    }

    function caretAtBlockStart(range, block) {
      var probe = range.cloneRange();
      probe.selectNodeContents(block);
      try { probe.setEnd(range.startContainer, range.startOffset); } catch (err) { return false; }
      return !probe.toString().replace(/[\s\u00a0\u200b]/g, '');
    }

    function splitTasksAt(row, html) {
      var wrap = row.closest('.note-tasks');
      var p = document.createElement('p');
      p.innerHTML = html || '<br>';
      if (!wrap) {
        row.parentNode.insertBefore(p, row);
        row.remove();
        return p;
      }
      var after = document.createElement('div');
      after.className = 'note-tasks';
      while (row.nextSibling) after.appendChild(row.nextSibling);
      row.remove();
      var parent = wrap.parentNode;
      var hasBefore = !!wrap.querySelector('.note-task');
      if (hasBefore) parent.insertBefore(p, wrap.nextSibling);
      else parent.replaceChild(p, wrap);
      if (after.firstChild) parent.insertBefore(after, p.nextSibling);
      return p;
    }

    function removeTaskRow(row) {
      var wrap = row.closest('.note-tasks');
      var prev = row.previousElementSibling;
      row.remove();
      if (wrap && !wrap.querySelector('.note-task')) {
        var p = document.createElement('p');
        p.innerHTML = '<br>';
        wrap.parentNode.replaceChild(p, wrap);
        focusEdge(p, false);
        return;
      }
      if (prev) {
        var prevText = prev.querySelector('.note-task-text');
        if (prevText) { focusEdge(prevText, true); return; }
      }
      var first = wrap && wrap.querySelector('.note-task-text');
      focusEdge(first, false);
    }

    function listWrapper(list) {
      var p = list.parentNode;
      if (!p || p.tagName !== 'P') return null;
      var other = Array.prototype.some.call(p.childNodes, function (n) {
        return n !== list && !(n.nodeType === 3 && !n.nodeValue.trim());
      });
      return other ? null : p;
    }

    function normalizeListWrappers() {
      Array.prototype.forEach.call(el.content.querySelectorAll('p > ul, p > ol'), function (list) {
        var wrapper = listWrapper(list);
        if (!wrapper) return;
        wrapper.parentNode.insertBefore(list, wrapper);
        wrapper.remove();
      });
    }

    function replaceListBlock(list, fragment) {
      var wrapper = listWrapper(list);
      if (wrapper) {
        wrapper.parentNode.insertBefore(fragment, wrapper);
        wrapper.remove();
      } else {
        list.parentNode.insertBefore(fragment, list);
        list.remove();
      }
    }

    function exitListItem(li) {
      var list = li.closest('ul,ol');
      if (!list) return null;
      var p = document.createElement('p');
      p.innerHTML = li.innerHTML || '<br>';
      var before = document.createElement(list.tagName);
      var after = document.createElement(list.tagName);
      Array.prototype.slice.call(list.children).forEach(function (item) {
        if (item === li) return;
        if (item.tagName === 'LI') {
          if (item.compareDocumentPosition(li) & Node.DOCUMENT_POSITION_FOLLOWING) before.appendChild(item);
          else after.appendChild(item);
        }
      });
      var frag = document.createDocumentFragment();
      if (before.firstChild) frag.appendChild(before);
      frag.appendChild(p);
      if (after.firstChild) frag.appendChild(after);
      replaceListBlock(list, frag);
      return p;
    }

    function removeListItem(li) {
      var list = li.closest('ul,ol');
      var prev = li.previousElementSibling;
      li.remove();
      if (list && !list.querySelector('li')) {
        var p = document.createElement('p');
        p.innerHTML = '<br>';
        replaceListBlock(list, p);
        focusEdge(p, false);
        return;
      }
      if (prev) focusEdge(prev, true);
      else if (list) focusEdge(list.querySelector('li'), false);
    }

    function handleTaskEnter(e) {
      var sel = window.getSelection();
      if (!sel || !sel.rangeCount) return false;
      var range = sel.getRangeAt(0);
      var node = range.startContainer;
      var host = node && node.nodeType === 1 ? node : (node ? node.parentElement : null);
      var textEl = host && host.closest ? host.closest('.note-task-text') : null;
      if (!textEl || !el.content.contains(textEl)) return false;
      var current = textEl.closest('.note-task');
      if (!current) return false;
      e.preventDefault();
      var tail = range.cloneRange();
      tail.selectNodeContents(textEl);
      tail.setStart(range.endContainer, range.endOffset);
      var fragment = tail.extractContents();
      var row = document.createElement('div');
      row.className = 'note-task';
      row.setAttribute('data-task-id', uid('tk'));
      row.innerHTML = '<input type="checkbox"><span class="note-task-text"></span>';
      row.querySelector('.note-task-text').appendChild(fragment);
      current.parentNode.insertBefore(row, current.nextSibling);
      prepareTasks();
      var nextText = row.querySelector('.note-task-text');
      var caret = document.createRange();
      caret.setStart(nextText, 0);
      caret.collapse(true);
      sel.removeAllRanges();
      sel.addRange(caret);
      st.range = caret.cloneRange();
      markDirty();
      return true;
    }

    function handleBlockBackspace(e) {
      var sel = window.getSelection();
      if (!sel || !sel.rangeCount) return false;
      var range = sel.getRangeAt(0);
      if (!range.collapsed) return false;
      var node = range.startContainer;
      var host = node && node.nodeType === 1 ? node : (node ? node.parentElement : null);
      if (!host || !host.closest || !el.content.contains(host)) return false;

      var textEl = host.closest('.note-task-text');
      if (textEl) {
        if (!caretAtBlockStart(range, textEl)) return false;
        var row = textEl.closest('.note-task');
        if (!row) return false;
        e.preventDefault();
        if (textEl.textContent.replace(/[\s\u00a0\u200b]/g, '')) {
          var p = splitTasksAt(row, textEl.innerHTML);
          prepareTasks();
          focusEdge(p, false);
        } else {
          removeTaskRow(row);
        }
        markDirty();
        return true;
      }

      var li = host.closest('li');
      if (li && el.content.contains(li) && caretAtBlockStart(range, li)) {
        e.preventDefault();
        if (li.textContent.replace(/[\s\u00a0\u200b]/g, '')) {
          var block = exitListItem(li);
          focusEdge(block, false);
        } else {
          removeListItem(li);
        }
        markDirty();
        return true;
      }
      return false;
    }

    function prepareTasks() {
      Array.prototype.forEach.call(el.content.querySelectorAll('.note-task'), function (row) {
        row.setAttribute('contenteditable', 'false');
      });
      Array.prototype.forEach.call(el.content.querySelectorAll('.note-task-text'), function (t) {
        t.setAttribute('contenteditable', 'true');
      });
      Array.prototype.forEach.call(el.content.querySelectorAll('input[type=checkbox]'), function (cb) {
        cb.setAttribute('contenteditable', 'false');
      });
    }

    function syncCheckboxes() {
      Array.prototype.forEach.call(el.content.querySelectorAll('input[type=checkbox]'), function (cb) {
        if (cb.checked) cb.setAttribute('checked', 'checked'); else cb.removeAttribute('checked');
        var row = cb.closest('.note-task');
        if (row) row.classList.toggle('is-done', cb.checked);
      });
    }

    function collectEditor() {
      syncCheckboxes();
      var html = sanitizeHtml(el.content.innerHTML);
      return {
        folderId: el.folder.value || '',
        title: el.title.value.trim(),
        contentHtml: html,
        plainText: textFromHtml(html),
        tags: el.tagsInput.value,
        tasks: tasksFromHtml(html)
      };
    }

    function updateWords() {
      var text = textFromHtml(el.content.innerHTML);
      var words = text ? text.split(/\s+/).filter(Boolean).length : 0;
      el.words.textContent = ui.angka(words);
    }

    /* ---------- save ---------- */
    function markDirty() {
      st.dirty = true;
      st.rev += 1;
      setStatus('Belum disimpan', 'dirty');
      updateWords();
      clearTimeout(st.saveTimer);
      st.saveTimer = setTimeout(function () { saveActive(true); }, 900);
    }

    async function saveActive(silent) {
      clearTimeout(st.saveTimer);
      var note = activeNote();
      if (!note) return;
      if (st.saving) { st.queued = true; return; }
      var rev = st.rev;
      var fields = collectEditor();
      if (!fields.title) fields.title = 'Tanpa judul';
      st.saving = true;
      setStatus('Menyimpan…', 'saving');
      try {
        var res = await api.call('notes.save', Object.assign({ id: note.id, pinned: note.pinned, sourceUrl: note.sourceUrl }, fields));
        var updated = normalizeNote(res.note);
        st.notes = st.notes.map(function (n) { return n.id === updated.id ? updated : n; });
        st.lastSaved = whenText(updated.updatedAt);
        if (st.rev === rev) {
          st.dirty = false;
          setStatus('Tersimpan ' + st.lastSaved, 'ok');
          if (el.folder.value !== updated.folderId) el.folder.value = updated.folderId;
        } else {
          setStatus('Belum disimpan', 'dirty');
        }
        renderList();
        renderSidebar();
      } catch (err) {
        setStatus('Gagal menyimpan', 'err');
        if (!silent) ui.toast(err.message, 'error', 6500);
      } finally {
        st.saving = false;
        if (st.queued) {
          st.queued = false;
          setTimeout(function () { if (st.dirty) saveActive(true); }, 80);
        }
      }
    }

    async function flush() {
      if (!root.isConnected) return;
      clearTimeout(st.saveTimer);
      if (st.dirty) await saveActive(true);
    }

    activeFlush = flush;

    /* ---------- sidebar ---------- */
    function renderSidebar() {
      var all = st.notes;
      el.countAll.textContent = all.length;
      var taskCount = 0;
      all.forEach(function (n) {
        n.tasks.forEach(function (t) { if (!t.done) taskCount += 1; });
      });
      el.countTasks.textContent = taskCount;
      el.countStar.textContent = all.filter(function (n) { return n.pinned; }).length;
      Array.prototype.forEach.call(root.querySelectorAll('.notes-view'), function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-view') === st.view);
      });

      var html = '';
      function node(f, depth) {
        var kids = st.folders.filter(function (x) { return String(x.parentId || '') === f.id; });
        var count = all.filter(function (n) { return n.folderId === f.id; }).length;
        var open = !st.collapsed[f.id];
        html += '<div class="notes-folder-row' + (st.view === 'folder' && st.folderId === f.id ? ' is-active' : '') + '">' +
          '<span class="nf-indent" style="width:' + (depth * 14) + 'px"></span>' +
          (kids.length ? '<button type="button" class="nf-toggle" data-folder-toggle="' + ui.attr(f.id) + '" title="' + (open ? 'Tutup' : 'Buka') + '">' + ui.icon(open ? 'chevronDown' : 'chevronRight', 13) + '</button>'
            : '<span class="nf-toggle is-empty"></span>') +
          '<button type="button" class="nf-main" data-folder="' + ui.attr(f.id) + '">' + ui.icon('folder', 14) + '<span>' + ui.esc(f.name) + '</span><b>' + count + '</b></button>' +
          '<span class="nf-actions">' +
            '<button type="button" class="nf-act" data-folder-edit="' + ui.attr(f.id) + '" title="Ubah folder">' + ui.icon('pencil', 12) + '</button>' +
            '<button type="button" class="nf-act danger" data-folder-del="' + ui.attr(f.id) + '" title="Hapus folder">' + ui.icon('trash', 12) + '</button>' +
          '</span></div>';
        if (open) kids.sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).forEach(function (k) { node(k, depth + 1); });
      }
      st.folders.filter(function (f) { return !f.parentId; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); })
        .forEach(function (f) { node(f, 0); });
      if (!st.folders.length) html = '<div class="notes-side-empty">Belum ada folder. Buat folder untuk merapikan catatan.</div>';
      el.folders.innerHTML = html;

      var tags = {};
      all.forEach(function (n) {
        parseTags(n.tags).forEach(function (t) {
          var k = t.toLowerCase();
          if (!tags[k]) tags[k] = { label: t, count: 0 };
          tags[k].count += 1;
        });
      });
      var keys = Object.keys(tags).sort(function (a, b) { return tags[b].count - tags[a].count || a.localeCompare(b); });
      el.tags.innerHTML = keys.length ? keys.map(function (k) {
        return '<button type="button" class="notes-tag' + (st.view === 'tag' && st.tag.toLowerCase() === k ? ' is-active' : '') + '" data-tag="' + ui.attr(tags[k].label) + '">#' + ui.esc(tags[k].label) + '<b>' + tags[k].count + '</b></button>';
      }).join('') : '<div class="notes-side-empty">Tag muncul setelah Anda menambahkan tag pada catatan.</div>';
    }

    /* ---------- list ---------- */
    function visibleNotes() {
      var q = st.q.trim().toLowerCase();
      var list = st.notes.filter(function (n) {
        if (q) return (n.title + ' ' + n.plainText + ' ' + n.tags).toLowerCase().indexOf(q) !== -1;
        if (st.view === 'starred' && !n.pinned) return false;
        if (st.view === 'tasks' && !n.tasks.length) return false;
        if (st.view === 'folder' && n.folderId !== st.folderId) return false;
        if (st.view === 'tag' && parseTags(n.tags).map(function (t) { return t.toLowerCase(); }).indexOf(st.tag.toLowerCase()) === -1) return false;
        return true;
      });
      return list.sort(function (a, b) {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
      });
    }

    function listTitle() {
      if (st.q.trim()) return 'Hasil pencarian';
      if (st.view === 'tasks') return 'Tugas';
      if (st.view === 'starred') return 'Berbintang';
      if (st.view === 'folder') return folderName(st.folders, st.folderId);
      if (st.view === 'tag') return '#' + st.tag;
      return 'Semua catatan';
    }

    function renderList() {
      var rows = visibleNotes();
      el.listTitle.textContent = listTitle();
      el.listCount.textContent = rows.length + ' catatan';
      if (st.view === 'tasks' && !st.q.trim()) {
        var tasksHtml = '';
        rows.forEach(function (n) {
          if (!n.tasks.length) return;
          var open = n.tasks.filter(function (t) { return !t.done; }).length;
          tasksHtml += '<div class="notes-task-group">' +
            '<button type="button" class="notes-task-head" data-open="' + ui.attr(n.id) + '"><span>' + ui.icon('note', 13) + ' ' + ui.esc(n.title) + '</span><b>' + open + '/' + n.tasks.length + '</b></button>' +
            n.tasks.map(function (t, i) {
              return '<label class="notes-task-item' + (t.done ? ' is-done' : '') + '"><input type="checkbox" data-task-note="' + ui.attr(n.id) + '" data-task-id="' + ui.attr(t.id) + '" data-task-index="' + i + '"' + (t.done ? ' checked' : '') + ' />' +
                '<span>' + ui.esc(t.text || 'Tugas') + '</span></label>';
            }).join('') +
          '</div>';
        });
        el.list.innerHTML = tasksHtml || ui.empty('checkSquare', 'Belum ada tugas', 'Tambahkan checklist di dalam catatan.');
        return;
      }
      if (!rows.length) {
        el.list.innerHTML = ui.empty(st.q.trim() ? 'search' : 'note',
          st.q.trim() ? 'Catatan tidak ditemukan' : 'Belum ada catatan',
          st.q.trim() ? 'Coba kata kunci lain atau hapus filter.' : 'Mulai dengan menulis catatan baru.');
        return;
      }
      el.list.innerHTML = rows.map(function (n) {
        var snippet = String(n.plainText || '').replace(/\s+/g, ' ').trim().slice(0, 140);
        var tags = parseTags(n.tags).slice(0, 3).map(function (t) { return '<span>#' + ui.esc(t) + '</span>'; }).join('');
        var open = n.tasks.filter(function (t) { return !t.done; }).length;
        return '<button type="button" class="notes-card' + (n.id === st.activeId ? ' is-active' : '') + '" data-open="' + ui.attr(n.id) + '">' +
          '<span class="notes-card-top"><b>' + ui.esc(n.title) + '</b>' + (n.pinned ? '<span class="notes-star">' + ui.icon('star', 13) + '</span>' : '') + '</span>' +
          '<span class="notes-snippet">' + ui.esc(snippet || 'Belum ada isi.') + '</span>' +
          '<span class="notes-card-foot"><span>' + ui.esc(whenText(n.updatedAt)) + '</span>' +
            (open ? '<span class="notes-task-badge">' + ui.icon('checkSquare', 12) + ' ' + open + '</span>' : '') +
            (tags ? '<span class="notes-card-tags">' + tags + '</span>' : '') +
          '</span></button>';
      }).join('');
    }

    /* ---------- editor ---------- */
    function renderBacklinks() {
      var note = activeNote();
      if (!note) { el.backlinks.innerHTML = ''; return; }
      var back = st.notes.filter(function (n) {
        if (n.id === note.id) return false;
        return n.contentHtml.indexOf('data-note-id="' + note.id + '"') !== -1;
      });
      el.backlinks.innerHTML = '<b>Ditautkan dari</b>' + (back.length
        ? back.map(function (n) { return '<button type="button" data-open="' + ui.attr(n.id) + '">' + ui.icon('note', 12) + ' ' + ui.esc(n.title) + '</button>'; }).join('')
        : '<span>Belum ada catatan yang menautkan catatan ini.</span>');
    }

    function openEditor(note, focusTitle) {
      st.activeId = note.id;
      el.empty.hidden = true;
      el.wrap.hidden = false;
      el.title.value = note.title === 'Tanpa judul' && !note.contentHtml ? '' : note.title;
      el.content.innerHTML = sanitizeHtml(note.contentHtml);
      normalizeListWrappers();
      normalizeNestedTasks();
      prepareTasks();
      syncCheckboxes();
      el.folder.innerHTML = folderOptionsHtml(st.folders, note.folderId);
      el.tagsInput.value = note.tags;
      el.pin.classList.toggle('is-active', !!note.pinned);
      el.pin.title = note.pinned ? 'Lepas sematan' : 'Sematkan catatan';
      el.words.textContent = ui.angka(textFromHtml(el.content.innerHTML).split(/\s+/).filter(Boolean).length);
      setStatus(note.updatedAt ? 'Tersimpan ' + whenText(note.updatedAt) : 'Catatan baru', 'ok');
      st.dirty = false;
      st.rev = 0;
      st.range = null;
      shell.classList.add('is-editing');
      renderList();
      renderBacklinks();
      if (focusTitle) {
        setTimeout(function () { el.title.focus(); el.title.select(); }, 60);
      } else {
        setTimeout(function () { el.content.focus(); }, 40);
      }
    }

    function closeEditorIfEmpty() {
      if (st.activeId) return;
      el.empty.hidden = false;
      el.wrap.hidden = true;
    }

    async function openNote(id, focusTitle) {
      if (st.activeId === id) {
        shell.classList.add('is-editing');
        if (focusTitle) { el.title.focus(); el.title.select(); }
        return;
      }
      await flush();
      var note = st.notes.filter(function (n) { return n.id === id; })[0];
      if (!note) return;
      openEditor(note, focusTitle);
    }

    async function createNote(folderId) {
      await flush();
      var btn = root.querySelector('[data-new-note]');
      ui.busy(btn, true, 'Membuat…');
      try {
        var target = folderId !== undefined ? folderId : (st.view === 'folder' ? st.folderId : '');
        var res = await api.call('notes.save', {
          title: 'Catatan baru', folderId: target, contentHtml: '', plainText: '',
          tags: '', tasks: [], pinned: false, sourceUrl: ''
        });
        var note = normalizeNote(res.note);
        st.notes.unshift(note);
        st.view = target ? 'folder' : 'all';
        st.folderId = target || '';
        st.tag = '';
        st.q = '';
        el.search.value = '';
        renderSidebar();
        openEditor(note, true);
      } catch (err) {
        ui.toast(err.message, 'error', 6500);
      } finally {
        ui.busy(btn, false);
      }
    }

    async function deleteActive() {
      var note = activeNote();
      if (!note) return;
      var yes = await ui.confirm({
        title: 'Hapus catatan?',
        message: '"' + note.title + '" akan dihapus permanen.',
        confirmText: 'Hapus catatan', tone: 'danger'
      });
      if (!yes) return;
      clearTimeout(st.saveTimer);
      while (st.saving) await new Promise(function (r) { setTimeout(r, 120); });
      try {
        await api.call('notes.delete', { id: note.id });
        st.notes = st.notes.filter(function (n) { return n.id !== note.id; });
        st.activeId = '';
        st.dirty = false;
        clearTimeout(st.saveTimer);
        shell.classList.remove('is-editing');
        closeEditorIfEmpty();
        renderSidebar();
        renderList();
        ui.toast('Catatan dihapus.', 'success');
      } catch (err) { ui.toast(err.message, 'error', 6500); }
    }

    async function togglePin() {
      await flush();
      var note = activeNote();
      if (!note) return;
      note.pinned = !note.pinned;
      el.pin.classList.toggle('is-active', !!note.pinned);
      el.pin.title = note.pinned ? 'Lepas sematan' : 'Sematkan catatan';
      try {
        var res = await api.call('notes.save', {
          id: note.id, folderId: note.folderId, title: note.title, contentHtml: note.contentHtml,
          plainText: note.plainText, tags: note.tags, tasks: note.tasks, pinned: note.pinned, sourceUrl: note.sourceUrl
        });
        var updated = normalizeNote(res.note);
        st.notes = st.notes.map(function (n) { return n.id === updated.id ? updated : n; });
        renderList(); renderSidebar();
        ui.toast(note.pinned ? 'Catatan disematkan.' : 'Sematan dilepas.', 'success');
      } catch (err) {
        note.pinned = !note.pinned;
        el.pin.classList.toggle('is-active', !!note.pinned);
        ui.toast(err.message, 'error', 6500);
      }
    }

    /* ---------- task toggles in list ---------- */
    async function toggleTask(noteId, taskId, index, done) {
      var note = st.notes.filter(function (n) { return n.id === noteId; })[0];
      if (!note) return;
      if (st.activeId === noteId && st.dirty) {
        await flush();
        note = st.notes.filter(function (n) { return n.id === noteId; })[0];
        if (!note) return;
      }
      var doc = document.implementation.createHTMLDocument('t');
      var wrap = doc.createElement('div');
      wrap.innerHTML = note.contentHtml;
      var rows = Array.prototype.slice.call(wrap.querySelectorAll('.note-task'));
      var row = rows.filter(function (r) { return String(r.getAttribute('data-task-id') || '') === String(taskId); })[0] || rows[index];
      if (!row) return;
      var cb = row.querySelector('input[type=checkbox]');
      if (!cb) return;
      cb.checked = done;
      if (done) cb.setAttribute('checked', 'checked'); else cb.removeAttribute('checked');
      row.setAttribute('class', 'note-task' + (done ? ' is-done' : ''));
      var html = sanitizeHtml(wrap.innerHTML);
      note.contentHtml = html;
      note.plainText = textFromHtml(html);
      note.tasks = tasksFromHtml(html);
      try {
        var res = await api.call('notes.save', {
          id: note.id, folderId: note.folderId, title: note.title, contentHtml: note.contentHtml,
          plainText: note.plainText, tags: note.tags, tasks: note.tasks, pinned: note.pinned, sourceUrl: note.sourceUrl
        });
        var updated = normalizeNote(res.note);
        st.notes = st.notes.map(function (n) { return n.id === updated.id ? updated : n; });
        if (st.activeId === note.id) {
          Array.prototype.forEach.call(el.content.querySelectorAll('.note-task'), function (r) {
            if (String(r.getAttribute('data-task-id') || '') !== String(taskId)) return;
            var box = r.querySelector('input[type=checkbox]');
            if (box) box.checked = done;
            r.classList.toggle('is-done', done);
          });
          syncCheckboxes();
        }
        prepareTasks();
        renderSidebar();
      } catch (err) {
        ui.toast(err.message, 'error', 6500);
        renderList();
      }
    }

    /* ---------- folders ---------- */
    function openFolderModal(folder) {
      var isEdit = !!folder;
      var m = ui.modal({
        title: isEdit ? 'Ubah folder' : 'Folder baru',
        subtitle: 'Susun catatan bertingkat sesuai kebutuhan.',
        size: 'sm',
        body: '<form id="folderForm"><div class="field"><label>Nama folder <span class="req">*</span></label>' +
          '<input class="input" name="name" maxlength="60" value="' + ui.attr(isEdit ? folder.name : '') + '" placeholder="mis. Rencana Mengajar" /></div>' +
          '<div class="field"><label>Folder induk</label><select class="select" name="parentId">' +
          folderOptionsHtml(st.folders, isEdit ? folder.parentId : (st.view === 'folder' ? st.folderId : ''), isEdit ? folder.id : '') +
          '</select></div></form>',
        footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="button" class="btn btn-primary" id="folderSaveBtn">Simpan</button>',
        onMount: function (wrap, close) {
          wrap.querySelector('[data-close]').onclick = close;
          var form = wrap.querySelector('#folderForm');
          wrap.querySelector('#folderSaveBtn').onclick = async function () {
            var d = ui.serialize(form);
            if (!d.name || !d.name.trim()) { ui.fieldError(form, 'name', 'Nama folder wajib diisi.'); return; }
            var btn = this;
            ui.busy(btn, true, 'Menyimpan…');
            try {
              var res = await api.call('notes.folderSave', { id: isEdit ? folder.id : '', name: d.name, parentId: d.parentId });
              var saved = res.folder;
              if (isEdit) st.folders = st.folders.map(function (f) { return f.id === saved.id ? saved : f; });
              else st.folders.push(saved);
              close();
              renderSidebar();
              if (st.activeId) {
                var active = activeNote();
                if (active) el.folder.innerHTML = folderOptionsHtml(st.folders, active.folderId);
              }
              ui.toast(isEdit ? 'Folder diperbarui.' : 'Folder dibuat.', 'success');
            } catch (err) {
              ui.busy(btn, false);
              ui.toast(err.message, 'error', 6500);
            }
          };
        }
      });
      return m;
    }

    async function deleteFolder(folder) {
      var yes = await ui.confirm({
        title: 'Hapus folder?',
        message: '"' + folder.name + '" akan dihapus. Catatan dan subfolder di dalamnya dipindahkan ke folder induknya.',
        confirmText: 'Hapus folder', tone: 'danger'
      });
      if (!yes) return;
      try {
        var res = await api.call('notes.folderDelete', { id: folder.id });
        st.folders = st.folders.filter(function (f) { return f.id !== folder.id; })
          .map(function (f) { return String(f.parentId || '') === folder.id ? Object.assign({}, f, { parentId: res.parentId || '' }) : f; });
        st.notes = st.notes.map(function (n) { return n.folderId === folder.id ? Object.assign({}, n, { folderId: res.parentId || '' }) : n; });
        if (st.view === 'folder' && st.folderId === folder.id) { st.view = 'all'; st.folderId = ''; }
        if (st.activeId) {
          var active = activeNote();
          if (active) el.folder.innerHTML = folderOptionsHtml(st.folders, active.folderId);
        }
        renderSidebar();
        renderList();
        ui.toast('Folder dihapus.', 'success');
      } catch (err) { ui.toast(err.message, 'error', 6500); }
    }

    /* ---------- media ---------- */
    async function uploadData(kind, data, name) {
      var res = await api.call('notes.upload', { kind: kind, data: data, name: name });
      return res;
    }

    /* ---------- web clip ---------- */
    function openClip() {
      ui.modal({
        title: 'Klip halaman web',
        subtitle: 'Simpan judul, ringkasan, dan tautan halaman.',
        size: 'md',
        body: '<form id="clipForm"><div class="field"><label>Alamat halaman <span class="req">*</span></label>' +
          '<div class="row" style="gap:8px"><input class="input" name="url" style="flex:1" placeholder="https://…" />' +
          '<button type="button" class="btn btn-outline btn-sm" id="clipFetch">Ambil otomatis</button></div></div>' +
          '<div class="field"><label>Judul</label><input class="input" name="title" placeholder="Judul halaman" /></div>' +
          '<div class="field"><label>Kutipan / ringkasan</label><textarea class="textarea" name="text" rows="5" placeholder="Tempel kutipan penting…"></textarea></div>' +
          '<div class="hint" id="clipHint">Tempelkan tautan lalu tekan Ambil otomatis. Bila gagal, isi judul dan kutipan secara manual.</div></form>',
        footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="button" class="btn btn-primary" id="clipInsert">Sisipkan</button>',
        onMount: function (wrap, close) {
          var form = wrap.querySelector('#clipForm');
          var hint = wrap.querySelector('#clipHint');
          wrap.querySelector('[data-close]').onclick = close;
          wrap.querySelector('#clipFetch').onclick = async function () {
            var url = form.elements.url.value.trim();
            if (!/^https?:\/\//i.test(url)) { hint.textContent = 'Masukkan alamat http/https yang valid.'; return; }
            var btn = this;
            ui.busy(btn, true, 'Mengambil…');
            try {
              var res = await api.call('notes.clip', { url: url });
              if (res.title && !form.elements.title.value.trim()) form.elements.title.value = res.title;
              if (res.text && !form.elements.text.value.trim()) form.elements.text.value = res.text;
              hint.textContent = res.warning || ('Diambil dari ' + (res.site || 'halaman web') + '. Periksa dan sesuaikan kutipan.');
            } catch (err) {
              hint.textContent = err.message;
            } finally {
              ui.busy(btn, false);
            }
          };
          wrap.querySelector('#clipInsert').onclick = function () {
            var url = form.elements.url.value.trim();
            if (!/^https?:\/\//i.test(url)) { hint.textContent = 'Masukkan alamat http/https yang valid.'; return; }
            var title = form.elements.title.value.trim() || url;
            var text = form.elements.text.value.trim();
            var site = (url.match(/^https?:\/\/([^\/?#]+)/i) || [])[1] || '';
            var html = '<div class="note-clip"><a href="' + ui.attr(url) + '" target="_blank" rel="noopener">' + ui.esc(title) + '</a>' +
              (text ? '<p>' + ui.esc(text) + '</p>' : '') + '<span>' + ui.esc(site) + '</span></div><p><br></p>';
            insertHtml(html);
            close();
            ui.toast('Klip halaman disisipkan.', 'success');
          };
        }
      });
    }

    /* ---------- simple link modals ---------- */
    function insertLink() {
      var selected = '';
      try {
        var sel = window.getSelection();
        if (sel && !sel.isCollapsed) selected = String(sel.toString() || '');
      } catch (e) { /* abaikan */ }
      ui.modal({
        title: 'Sisipkan tautan',
        size: 'sm',
        body: '<div class="field"><label>Teks tautan</label><input class="input" id="linkText" value="' + ui.attr(selected) + '" /></div>' +
          '<div class="field"><label>Alamat</label><input class="input" id="linkUrl" placeholder="https://…" /></div>',
        footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="button" class="btn btn-primary" id="linkInsert">Sisipkan</button>',
        onMount: function (wrap, close) {
          wrap.querySelector('[data-close]').onclick = close;
          wrap.querySelector('#linkInsert').onclick = function () {
            var url = wrap.querySelector('#linkUrl').value.trim();
            var text = wrap.querySelector('#linkText').value.trim() || url;
            if (!/^https?:\/\//i.test(url)) { ui.toast('Alamat tautan harus http/https.', 'error'); return; }
            close();
            insertHtml('<a href="' + ui.attr(url) + '" target="_blank" rel="noopener">' + ui.esc(text) + '</a>');
          };
        }
      });
    }

    function insertNoteLink() {
      var note = activeNote();
      var others = st.notes.filter(function (n) { return !note || n.id !== note.id; });
      var m = ui.modal({
        title: 'Tautkan catatan',
        subtitle: 'Tautan ini membuat backlink antar catatan.',
        size: 'sm',
        body: '<div class="notes-search" style="margin-bottom:10px"><span>' + ui.icon('search', 15) + '</span><input id="noteLinkSearch" type="search" placeholder="Cari catatan…" /></div>' +
          '<div class="notes-link-list" id="noteLinkList"></div>',
        footer: '<button type="button" class="btn btn-ghost" data-close>Tutup</button>',
        onMount: function (wrap, close) {
          wrap.querySelector('[data-close]').onclick = close;
          var input = wrap.querySelector('#noteLinkSearch');
          var list = wrap.querySelector('#noteLinkList');
          function draw() {
            var q = input.value.trim().toLowerCase();
            var rows = others.filter(function (n) { return !q || (n.title + ' ' + n.tags).toLowerCase().indexOf(q) !== -1; });
            list.innerHTML = rows.length ? rows.map(function (n) {
              return '<button type="button" class="notes-link-item" data-pick="' + ui.attr(n.id) + '">' + ui.icon('note', 14) + '<span>' + ui.esc(n.title) + '</span></button>';
            }).join('') : '<div class="notes-side-empty">Tidak ada catatan lain.</div>';
          }
          input.oninput = draw;
          draw();
          list.addEventListener('click', function (e) {
            var b = e.target.closest('[data-pick]');
            if (!b) return;
            var n = others.filter(function (x) { return x.id === b.getAttribute('data-pick'); })[0];
            if (!n) return;
            close();
            insertHtml('<a href="#/' + ctx.role + '/catatan?note=' + encodeURIComponent(n.id) + '" data-note-id="' + ui.attr(n.id) + '" class="note-link">' + ui.esc(n.title) + '</a> ');
          });
        }
      });
      return m;
    }

    /* ---------- handwriting ---------- */
    function openHandwriting() {
      var m = ui.modal({
        title: 'Tulisan tangan',
        subtitle: 'Gunakan mouse, stylus, atau jari. Pilih kertas dan alat tulis.',
        size: 'lg',
        body: '<div class="hw-wrap">' +
          '<div class="hw-tools">' +
            '<select class="select hw-small" id="hwPaper"><option value="plain">Kertas polos</option><option value="lines">Kertas garis</option><option value="dots">Kertas titik</option></select>' +
            '<select class="select hw-small" id="hwSize"><option value="2">Tipis</option><option value="3.5" selected>Sedang</option><option value="5">Tebal</option></select>' +
            '<span class="hw-colors" id="hwColors">' +
              '<button type="button" class="hw-color is-active" data-color="#1f2937" style="--c:#1f2937"></button>' +
              '<button type="button" class="hw-color" data-color="#1d4ed8" style="--c:#1d4ed8"></button>' +
              '<button type="button" class="hw-color" data-color="#c0392b" style="--c:#c0392b"></button>' +
              '<button type="button" class="hw-color" data-color="#f5a524" style="--c:#f5a524"></button>' +
            '</span>' +
            '<span class="hw-tools-sep"></span>' +
            '<button type="button" class="hw-tool is-active" data-hw-tool="pen">' + ui.icon('pen', 14) + ' Pena</button>' +
            '<button type="button" class="hw-tool" data-hw-tool="highlighter">' + ui.icon('palette', 14) + ' Stabilo</button>' +
            '<button type="button" class="hw-tool" data-hw-tool="eraser">' + ui.icon('trash', 14) + ' Hapus</button>' +
            '<button type="button" class="hw-tool" data-hw-tool="lasso">Lasso</button>' +
            '<button type="button" class="hw-btn" id="hwUndo">Undo</button>' +
            '<button type="button" class="hw-btn" id="hwClear">Bersihkan</button>' +
          '</div>' +
          '<div class="hw-stage hw-paper-plain" id="hwStage"><canvas id="hwCanvas"></canvas></div>' +
          '<div class="hw-status" id="hwStatus">Tarik pena untuk mulai menulis.</div>' +
        '</div>',
        footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button>' +
          '<button type="button" class="btn btn-primary" id="hwInsert">Sisipkan gambar</button>',
        onClose: function () { window.removeEventListener('resize', onResize); },
        onMount: function (wrap, close) {
          var stage = wrap.querySelector('#hwStage');
          var canvas = wrap.querySelector('#hwCanvas');
          var statusEl = wrap.querySelector('#hwStatus');
          var ctx2d = canvas.getContext('2d');
          var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
          var W = 700, H = 440;
          var strokes = [];
          var current = null;
          var tool = 'pen';
          var color = '#1f2937';
          var size = 3.5;
          var selections = [];
          var lasso = null;
          var drag = null;

          function setup() {
            W = Math.max(280, Math.floor(stage.clientWidth));
            H = Math.max(320, Math.min(520, Math.round(W * 0.62)));
            canvas.width = Math.round(W * dpr);
            canvas.height = Math.round(H * dpr);
            canvas.style.width = W + 'px';
            canvas.style.height = H + 'px';
            redraw();
          }

          function ctxSetup(alpha) {
            ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx2d.lineCap = 'round';
            ctx2d.lineJoin = 'round';
            ctx2d.globalAlpha = alpha == null ? 1 : alpha;
          }

          function drawStroke(s) {
            if (!s.points.length) return;
            var isHi = s.tool === 'highlighter';
            ctxSetup(isHi ? 0.32 : 1);
            ctx2d.strokeStyle = s.color;
            ctx2d.fillStyle = s.color;
            ctx2d.lineWidth = isHi ? s.size * 3.2 : s.size;
            ctx2d.beginPath();
            ctx2d.moveTo(s.points[0].x, s.points[0].y);
            for (var i = 1; i < s.points.length; i++) ctx2d.lineTo(s.points[i].x, s.points[i].y);
            if (s.points.length === 1) {
              ctx2d.arc(s.points[0].x, s.points[0].y, ctx2d.lineWidth / 2, 0, Math.PI * 2);
              ctx2d.fill();
            } else {
              ctx2d.stroke();
            }
          }

          function boxOf(points) {
            var b = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
            points.forEach(function (p) {
              b.x1 = Math.min(b.x1, p.x); b.y1 = Math.min(b.y1, p.y);
              b.x2 = Math.max(b.x2, p.x); b.y2 = Math.max(b.y2, p.y);
            });
            return b;
          }

          function redraw() {
            ctxSetup(1);
            ctx2d.clearRect(0, 0, W, H);
            strokes.forEach(drawStroke);
            ctx2d.globalAlpha = 1;
            if (selections.length) {
              var pts = [];
              selections.forEach(function (s) { pts = pts.concat(s.points); });
              var b = boxOf(pts);
              ctx2d.save();
              ctx2d.strokeStyle = '#146b5f';
              ctx2d.setLineDash([5, 4]);
              ctx2d.lineWidth = 1;
              ctx2d.strokeRect(b.x1 - 4, b.y1 - 4, b.x2 - b.x1 + 8, b.y2 - b.y1 + 8);
              ctx2d.restore();
            }
            if (lasso && lasso.length > 1) {
              ctx2d.save();
              ctx2d.strokeStyle = '#2f6fb3';
              ctx2d.setLineDash([6, 4]);
              ctx2d.lineWidth = 1.4;
              ctx2d.beginPath();
              ctx2d.moveTo(lasso[0].x, lasso[0].y);
              lasso.slice(1).forEach(function (p) { ctx2d.lineTo(p.x, p.y); });
              ctx2d.stroke();
              ctx2d.restore();
            }
          }

          function pos(e) {
            var r = canvas.getBoundingClientRect();
            return { x: e.clientX - r.left, y: e.clientY - r.top };
          }

          function pointInPoly(pt, poly) {
            var inside = false;
            for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
              var xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
              if (((yi > pt.y) !== (yj > pt.y)) && (pt.x < (xj - xi) * (pt.y - yi) / (yj - yi) + xi)) inside = !inside;
            }
            return inside;
          }

          function strokeCenter(s) {
            var b = boxOf(s.points);
            return { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 };
          }

          function eraseAt(p) {
            var before = strokes.length;
            strokes = strokes.filter(function (s) {
              var r = Math.max(size * 3, 10);
              return !s.points.some(function (pt) {
                var dx = pt.x - p.x, dy = pt.y - p.y;
                return dx * dx + dy * dy <= r * r;
              });
            });
            if (strokes.length !== before) redraw();
          }

          canvas.addEventListener('pointerdown', function (e) {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            e.preventDefault();
            canvas.setPointerCapture(e.pointerId);
            var p = pos(e);
            if (tool === 'lasso') {
              if (selections.length) {
                var pts = [];
                selections.forEach(function (s) { pts = pts.concat(s.points); });
                var b = boxOf(pts);
                if (p.x >= b.x1 - 8 && p.x <= b.x2 + 8 && p.y >= b.y1 - 8 && p.y <= b.y2 + 8) {
                  drag = { p0: p, moved: false };
                  return;
                }
              }
              lasso = [p];
              selections = [];
              redraw();
              return;
            }
            if (tool === 'eraser') { eraseAt(p); return; }
            current = { tool: tool, color: color, size: size, points: [p] };
            strokes.push(current);
            redraw();
          });

          canvas.addEventListener('pointermove', function (e) {
            var p = pos(e);
            if (tool === 'lasso' && lasso && !drag) {
              lasso.push(p);
              redraw();
              return;
            }
            if (drag && selections.length) {
              var dx = p.x - drag.p0.x, dy = p.y - drag.p0.y;
              if (dx || dy) {
                selections.forEach(function (s) { s.points.forEach(function (pt) { pt.x += dx; pt.y += dy; }); });
                drag.p0 = p;
                drag.moved = true;
                redraw();
              }
              return;
            }
            if (tool === 'eraser' && e.buttons === 1) { eraseAt(p); return; }
            if (!current) return;
            current.points.push(p);
            redraw();
          });

          canvas.addEventListener('pointerup', function (e) {
            if (tool === 'lasso' && lasso && !drag) {
              selections = strokes.filter(function (s) { return pointInPoly(strokeCenter(s), lasso); });
              statusEl.textContent = selections.length ? selections.length + ' goresan dipilih. Tarik untuk memindahkan.' : 'Tidak ada goresan di dalam lasso.';
              lasso = null;
              redraw();
              return;
            }
            drag = null;
            current = null;
            try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
            statusEl.textContent = strokes.length ? strokes.length + ' goresan.' : 'Tarik pena untuk mulai menulis.';
          });

          canvas.addEventListener('pointercancel', function () { current = null; drag = null; lasso = null; redraw(); });

          wrap.querySelectorAll('[data-hw-tool]').forEach(function (b) {
            b.onclick = function () {
              tool = b.getAttribute('data-hw-tool');
              wrap.querySelectorAll('[data-hw-tool]').forEach(function (x) { x.classList.toggle('is-active', x === b); });
              selections = [];
              lasso = null;
              redraw();
              statusEl.textContent = tool === 'lasso' ? 'Lasso: lingkari goresan, lalu tarik untuk memindahkan.' : 'Alat: ' + b.textContent.trim().replace(/\s+/g, ' ');
            };
          });
          wrap.querySelectorAll('.hw-color').forEach(function (b) {
            b.onclick = function () {
              color = b.getAttribute('data-color');
              wrap.querySelectorAll('.hw-color').forEach(function (x) { x.classList.toggle('is-active', x === b); });
              if (tool === 'eraser' || tool === 'lasso') { tool = 'pen'; wrap.querySelectorAll('[data-hw-tool]').forEach(function (x) { x.classList.toggle('is-active', x.getAttribute('data-hw-tool') === 'pen'); }); }
            };
          });
          wrap.querySelector('#hwSize').onchange = function () { size = Number(this.value) || 3.5; };
          wrap.querySelector('#hwPaper').onchange = function () {
            stage.className = 'hw-stage hw-paper-' + this.value;
            redraw();
          };
          wrap.querySelector('#hwUndo').onclick = function () {
            if (selections.length) { selections = []; redraw(); return; }
            strokes.pop();
            redraw();
          };
          wrap.querySelector('#hwClear').onclick = function () {
            strokes = [];
            selections = [];
            redraw();
            statusEl.textContent = 'Kanvas dikosongkan.';
          };

          function exportDataUrl() {
            var out = document.createElement('canvas');
            out.width = canvas.width;
            out.height = canvas.height;
            var c = out.getContext('2d');
            c.fillStyle = '#ffffff';
            c.fillRect(0, 0, out.width, out.height);
            c.setTransform(dpr, 0, 0, dpr, 0, 0);
            c.lineCap = 'round';
            c.lineJoin = 'round';
            strokes.forEach(function (s) {
              var isHi = s.tool === 'highlighter';
              c.globalAlpha = isHi ? 0.32 : 1;
              c.strokeStyle = s.color;
              c.fillStyle = s.color;
              c.lineWidth = isHi ? s.size * 3.2 : s.size;
              c.beginPath();
              c.moveTo(s.points[0].x, s.points[0].y);
              for (var i = 1; i < s.points.length; i++) c.lineTo(s.points[i].x, s.points[i].y);
              if (s.points.length === 1) { c.arc(s.points[0].x, s.points[0].y, c.lineWidth / 2, 0, Math.PI * 2); c.fill(); }
              else c.stroke();
            });
            c.globalAlpha = 1;
            return out.toDataURL('image/png');
          }

          wrap.querySelector('#hwInsert').onclick = async function () {
            if (!strokes.length) { statusEl.textContent = 'Kanvas masih kosong.'; return; }
            var btn = this;
            ui.busy(btn, true, 'Mengunggah…');
            try {
              var data = exportDataUrl();
              var res = await uploadData('image', data, 'Tulisan tangan');
              insertHtml('<p><img class="note-drawing" src="' + ui.attr(res.url) + '" alt="Tulisan tangan" /></p><p><br></p>');
              close();
              ui.toast('Tulisan tangan disisipkan.', 'success');
            } catch (err) {
              ui.busy(btn, false);
              statusEl.textContent = err.message;
            }
          };

          function onResize() { setup(); }
          window.addEventListener('resize', onResize);
          setTimeout(setup, 40);
        }
      });
      return m;
    }

    /* ---------- toolbar ---------- */
    function applyTemplate(value) {
      var tpl = TEMPLATES.filter(function (t) { return t.value === value; })[0];
      if (!tpl) return;
      var hasContent = textFromHtml(el.content.innerHTML).length > 0;
      function apply() {
        el.content.innerHTML = sanitizeHtml(tpl.html);
        normalizeNestedTasks();
        prepareTasks();
        markDirty();
        el.content.focus();
      }
      if (hasContent) {
        ui.confirm({
          title: 'Ganti isi dengan template?',
          message: 'Isi catatan saat ini akan diganti dengan template "' + tpl.label + '".',
          confirmText: 'Ganti isi', tone: 'danger'
        }).then(function (yes) { if (yes) apply(); });
      } else {
        apply();
      }
    }

    function handleCommand(cmd) {
      if (cmd === 'bold') exec('bold');
      else if (cmd === 'italic') exec('italic');
      else if (cmd === 'underline') exec('underline');
      else if (cmd === 'strike') exec('strikeThrough');
      else if (cmd === 'highlight') exec('hiliteColor', '#fde68a');
      else if (cmd === 'clear') exec('removeFormat');
      else if (cmd === 'ul') { exec('insertUnorderedList'); normalizeListWrappers(); }
      else if (cmd === 'ol') { exec('insertOrderedList'); normalizeListWrappers(); }
      else if (cmd === 'quote') exec('formatBlock', 'blockquote');
      else if (cmd === 'pre') exec('formatBlock', 'pre');
      else if (cmd === 'task') {
        var current = taskRowFromSelection();
        if (current) {
          var row = document.createElement('div');
          row.className = 'note-task';
          row.setAttribute('data-task-id', uid('tk'));
          row.innerHTML = '<input type="checkbox"><span class="note-task-text">Tugas baru</span>';
          current.parentNode.insertBefore(row, current.nextSibling);
          prepareTasks();
          focusTaskText(row);
          markDirty();
        } else {
          insertHtml('<div class="note-tasks"><div class="note-task" data-task-id="' + uid('tk') + '"><input type="checkbox"><span class="note-task-text">Tugas baru</span></div></div><p><br></p>');
          focusLastTask();
        }
      } else if (cmd === 'table') {
        insertHtml('<table class="note-table"><thead><tr><th>Kolom 1</th><th>Kolom 2</th><th>Kolom 3</th></tr></thead>' +
          '<tbody><tr><td> </td><td> </td><td> </td></tr><tr><td> </td><td> </td><td> </td></tr><tr><td> </td><td> </td><td> </td></tr></tbody></table><p><br></p>');
      } else if (cmd === 'link') insertLink();
      else if (cmd === 'noteLink') insertNoteLink();
      else if (cmd === 'draw') openHandwriting();
      else if (cmd === 'clip') openClip();
    }

    function focusLastTask() {
      var rows = el.content.querySelectorAll('.note-task-text');
      var last = rows[rows.length - 1];
      if (!last) return;
      var range = document.createRange();
      range.selectNodeContents(last);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      st.range = range.cloneRange();
      el.content.focus();
    }

    el.toolbar.addEventListener('mousedown', function (e) {
      if (e.target.closest('button')) e.preventDefault();
    });
    el.toolbar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cmd]');
      if (!b) return;
      handleCommand(b.getAttribute('data-cmd'));
    });
    el.block.addEventListener('change', function () {
      if (!this.value) return;
      exec('formatBlock', this.value);
      this.value = '';
    });
    el.template.addEventListener('change', function () {
      var v = this.value;
      this.value = '';
      if (v) applyTemplate(v);
    });

    /* ---------- editor events ---------- */
    el.content.addEventListener('keydown', function (e) {
      if (e.isComposing) return;
      if (e.key === 'Enter') {
        if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
        handleTaskEnter(e);
        return;
      }
      if (e.key === 'Backspace') {
        if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
        handleBlockBackspace(e);
      }
    });
    el.content.addEventListener('input', function () {
      saveRange();
      markDirty();
    });
    el.content.addEventListener('mouseup', saveRange);
    el.content.addEventListener('keyup', saveRange);
    el.content.addEventListener('change', function (e) {
      if (e.target && e.target.matches && e.target.matches('input[type=checkbox]')) {
        var row = e.target.closest('.note-task');
        if (row) row.classList.toggle('is-done', e.target.checked);
        markDirty();
        setTimeout(function () { saveActive(true); }, 250);
      }
    });
    el.content.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-note-id]');
      if (a) {
        e.preventDefault();
        openNote(a.getAttribute('data-note-id'));
      }
    });
    el.content.addEventListener('paste', function (e) {
      var html = e.clipboardData && e.clipboardData.getData('text/html');
      if (html) {
        e.preventDefault();
        insertHtml(sanitizeHtml(html));
      }
    });
    el.content.addEventListener('drop', function (e) {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) e.preventDefault();
    });

    el.title.addEventListener('input', markDirty);
    el.tagsInput.addEventListener('input', markDirty);
    el.folder.addEventListener('change', markDirty);
    el.pin.onclick = togglePin;
    root.querySelector('#noteSave').onclick = function () { saveActive(false); };
    root.querySelector('#noteDelete').onclick = deleteActive;
    root.querySelector('#notesBack').onclick = function () {
      flush();
      shell.classList.remove('is-editing');
    };

    root.querySelectorAll('[data-new-note]').forEach(function (b) { b.onclick = function () { createNote(); }; });
    root.querySelectorAll('[data-new-folder], [data-top-folder]').forEach(function (b) { b.onclick = function () { openFolderModal(null); }; });
    var topNew = root.querySelector('[data-top-new]');
    if (topNew) topNew.onclick = function () { createNote(); };

    el.search.addEventListener('input', function () {
      st.q = this.value;
      renderList();
    });

    root.querySelector('.notes-viewnav').addEventListener('click', function (e) {
      var b = e.target.closest('[data-view]');
      if (!b) return;
      st.view = b.getAttribute('data-view');
      st.folderId = '';
      st.tag = '';
      st.q = '';
      el.search.value = '';
      renderSidebar();
      renderList();
    });
    el.folders.addEventListener('click', function (e) {
      var toggle = e.target.closest('[data-folder-toggle]');
      if (toggle) {
        var id = toggle.getAttribute('data-folder-toggle');
        st.collapsed[id] = !st.collapsed[id];
        renderSidebar();
        return;
      }
      var edit = e.target.closest('[data-folder-edit]');
      if (edit) {
        e.stopPropagation();
        var f1 = st.folders.filter(function (f) { return f.id === edit.getAttribute('data-folder-edit'); })[0];
        if (f1) openFolderModal(f1);
        return;
      }
      var del = e.target.closest('[data-folder-del]');
      if (del) {
        e.stopPropagation();
        var f2 = st.folders.filter(function (f) { return f.id === del.getAttribute('data-folder-del'); })[0];
        if (f2) deleteFolder(f2);
        return;
      }
      var main = e.target.closest('[data-folder]');
      if (main) {
        st.view = 'folder';
        st.folderId = main.getAttribute('data-folder');
        st.tag = '';
        st.q = '';
        el.search.value = '';
        renderSidebar();
        renderList();
      }
    });
    el.tags.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tag]');
      if (!b) return;
      st.view = 'tag';
      st.tag = b.getAttribute('data-tag');
      st.folderId = '';
      st.q = '';
      el.search.value = '';
      renderSidebar();
      renderList();
    });
    el.list.addEventListener('click', function (e) {
      var open = e.target.closest('[data-open]');
      if (open) openNote(open.getAttribute('data-open'));
    });
    el.list.addEventListener('change', function (e) {
      var cb = e.target.closest('input[data-task-note]');
      if (!cb) return;
      toggleTask(cb.getAttribute('data-task-note'), cb.getAttribute('data-task-id'), Number(cb.getAttribute('data-task-index') || 0), cb.checked);
      var row = cb.closest('.notes-task-item');
      if (row) row.classList.toggle('is-done', cb.checked);
    });
    el.backlinks.addEventListener('click', function (e) {
      var b = e.target.closest('[data-open]');
      if (b) openNote(b.getAttribute('data-open'));
    });

    renderSidebar();
    renderList();
    closeEditorIfEmpty();

    var initial = (ctx.params && ctx.params.note) || '';
    if (initial) {
      var found = st.notes.filter(function (n) { return n.id === initial; })[0];
      if (found) openEditor(found, false);
    }
  }

  BMK.views.admin = BMK.views.admin || {};
  BMK.views.guru = BMK.views.guru || {};
  BMK.views.admin.catatan = notesPage;
  BMK.views.guru.catatan = notesPage;
})();
