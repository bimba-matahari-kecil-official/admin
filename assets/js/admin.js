(function () {
  window.BMK = window.BMK || {};
  BMK.views = BMK.views || {};
  var V = BMK.views.admin = {};
  var ui = BMK.ui;
  var api = BMK.api;
  var S = BMK.shared;
  var C = BMK.const;

  function call(action, data) { return api.call(action, data); }
  function firstName(name) { return String(name || 'Admin').trim().split(/\s+/)[0]; }
  function todayIso() { return ui.isoDate(new Date()); }
  function periodParam(ctx) { return (ctx.params && ctx.params.periode) || ui.periodeNow(); }

  /* =====================================================
     DASHBOARD
     ===================================================== */
  V.dashboard = async function (ctx) {
    var data = await call('dashboard.admin');
    var st = data.stats;
    var html = ui.pageHead({
      eyebrow: 'Ringkasan · ' + ui.periodeLabel(data.periode),
      title: 'Selamat datang, ' + firstName(ctx.user.nama),
      subtitle: 'Pantau perkembangan belajar, kehadiran, tagihan, dan gaji dalam satu tempat.',
      actions: '<a class="btn btn-outline" href="#/admin/biaya" data-route>' + ui.icon('wallet', 15) + ' Administrasi</a>' +
        '<a class="btn btn-primary" href="#/admin/anak" data-route>' + ui.icon('userPlus', 15) + ' Data anak</a>'
    });

    if (data.defaultPasswordWarning) {
      html += '<div class="alert alert-warning mb-16">' + ui.icon('shield', 16) + '<span><b>Kata sandi admin masih bawaan.</b> Segera ganti melalui <a href="#/admin/pengaturan" data-route class="bold">Pengaturan → Akun</a>.</span></div>';
    }
    if (!data.wa.configured) {
      html += '<div class="alert alert-info mb-16">' + ui.icon('message', 16) + '<span>WhatsApp Fonnte belum terhubung. Laporan biaya tetap bisa dikirim lewat tautan WA manual. <a href="#/admin/pengaturan" data-route class="bold">Hubungkan sekarang</a>.</span></div>';
    }

    html += '<div class="welcome-card"><div class="welcome-copy">' +
        '<div class="welcome-kicker">' + ui.esc(ui.todayLong()) + '</div>' +
        '<h2>' + st.siswa + ' anak aktif, ' + st.pengajar + ' pengajar mendampingi</h2>' +
        '<p>' + (st.jadwalHariIni ? 'Kehadiran hari ini tercatat ' + (st.hadirHariIni || 0) + ' dari ' + st.jadwalHariIni + ' siswa terjadwal. ' : 'Tidak ada jadwal belajar hari ini. ') +
          (st.menungguVerifikasi ? st.menungguVerifikasi + ' bukti pembayaran menunggu verifikasi.' : 'Tidak ada bukti pembayaran yang menunggu.') + '</p>' +
        '<div class="welcome-actions">' +
          '<a class="btn btn-sun btn-sm" href="#/admin/biaya" data-route>' + ui.icon('receipt', 14) + ' Laporan biaya</a>' +
          '<a class="btn btn-sm" style="background:rgba(255,255,255,.1);color:#fff" href="#/admin/lpmb" data-route>' + ui.icon('fileCheck', 14) + ' ACC rapor (' + st.lpmbMenunggu + ')</a>' +
        '</div></div>' +
        '<div class="welcome-art">' + ui.icon('sun', 46) + '<span class="orbit"></span></div>' +
      '</div>';

    html += '<div class="stat-grid">' +
      ui.stat('child', 'Siswa aktif', ui.angka(st.siswa), { hint: (st.enrollmentAktif || 0) + ' paket berjalan', tone: 'blue' }) +
      ui.stat('graduation', 'Pengajar aktif', ui.angka(st.pengajar), { hint: st.paket + ' paket belajar' }) +
      ui.stat('wallet', 'Lunas bulan ini', ui.rupiah(st.tagihanLunas), { hint: 'dari ' + ui.rupiah(st.tagihanBulan), tone: 'amber' }) +
      ui.stat('circleDollar', 'Belum terbayar', ui.rupiah(st.outstanding), { hint: (st.tagihanCount - st.tagihanLunasCount) + ' tagihan berjalan', tone: st.outstanding ? 'red' : 'dark' }) +
    '</div>';

    var pendingBlocks = '';
    if (data.pendingBills.length) {
      pendingBlocks += '<div class="section-head-sm"><h3>Bukti pembayaran</h3><a class="link-btn" href="#/admin/biaya?status=menunggu_verifikasi" data-route>Lihat semua</a></div>';
      data.pendingBills.forEach(function (b) {
        pendingBlocks += '<div class="list-row">' + S.photo(b.anakFoto, b.anakNama, 'sm') +
          '<div class="list-main"><b>' + ui.esc(b.anakNama) + '</b><span>' + ui.esc(ui.periodeLabel(b.periode)) + ' · Dibayar ' + ui.rupiah(b.dibayar) + ' · Sisa ' + ui.rupiah(b.sisa) + '</span></div>' +
          '<div class="list-end">' + ui.statusBadge(b.status) + '</div></div>';
      });
    }
    if (data.lpmbPending.length) {
      pendingBlocks += '<div class="section-head-sm mt-16"><h3>Rapor menunggu ACC</h3><a class="link-btn" href="#/admin/lpmb" data-route>Buka</a></div>';
      data.lpmbPending.forEach(function (l) {
        pendingBlocks += '<div class="list-row">' + S.photo(l.anakFoto, l.anakNama, 'sm') +
          '<div class="list-main"><b>' + ui.esc(l.anakNama) + '</b><span>' + ui.esc(ui.periodeLabel(l.periode)) + ' · ' + ui.esc(l.pengajarNama) + '</span></div>' +
          '<div class="list-end">' + ui.statusBadge(l.status) + '</div></div>';
      });
    }
    if (!pendingBlocks) {
      pendingBlocks = ui.empty('checkCircle', 'Semua beres', 'Tidak ada tagihan atau rapor yang menunggu tindakan.');
    }

    var studentRows = data.students.slice(0, 6).map(function (s) {
      return '<div class="list-row">' + S.photo(s.fotoUrl, s.nama, 'sm') +
        '<div class="list-main"><b>' + ui.esc(s.nama) + '</b><span>' + ui.esc(s.paketNama || '—') + ' · ' + ui.esc(s.jadwalTeks || 'Jadwal belum diatur') + '</span>' +
          (s.sesiPaket ? '<span class="cell-sub">Sesi ' + Number(s.sesiHadir || 0) + '/' + Number(s.sesiPaket) + ' terlaksana · ' + (Number(s.sesiSisa || 0) ? 'kurang ' + Number(s.sesiSisa || 0) + ' pertemuan' : 'selesai') + '</span>' : '') + '</div>' +
        '<div class="list-end stack"><b>' + ui.esc(s.pengajarNama || '—') + '</b><span>' + ui.esc(s.kelas || '') + '</span></div></div>';
    }).join('') || ui.empty('child', 'Belum ada siswa aktif', 'Tambahkan data anak dan pilih paket serta jadwal.');

    var reportRows = data.reports.slice(0, 4).map(function (r) {
      return '<div class="list-row"><span class="day-badge">' + ui.esc(String(ui.toDate(r.tanggal).getDate())) + '</span>' +
        '<div class="list-main"><b>' + ui.esc(r.anakNama) + '</b><span>' + ui.esc(r.materi) + '</span></div>' +
        '<div class="list-end">' + ui.esc(r.pengajarNama) + '</div></div>';
    }).join('') || ui.empty('clipboard', 'Belum ada laporan hari ini', 'Laporan pengajar akan tampil di sini.');

    var att = data.attendanceToday;
    var totalAtt = att.hadir + att.izin + att.sakit + att.alpha + att.belum;
    function attRow(label, value, tone) {
      var pct = totalAtt ? Math.round(value / totalAtt * 100) : 0;
      return '<div class="row-between" style="margin-bottom:9px"><span class="small bold">' + label + '</span><span class="small text-muted">' + value + ' anak</span></div>' +
        ui.progress(pct, tone);
    }

    html += '<div class="grid grid-main-aside mt-16"><div class="stack">' +
        ui.card({
          title: 'Siswa aktif', subtitle: 'Paket dan jadwal berjalan',
          actions: '<a class="btn btn-ghost btn-sm" href="#/admin/anak" data-route>Kelola ' + ui.icon('arrowRight', 13) + '</a>',
          body: studentRows
        }) +
        ui.card({
          title: 'Laporan belajar hari ini', subtitle: st.laporanHariIni + ' laporan masuk',
          actions: '<a class="btn btn-ghost btn-sm" href="#/admin/harian" data-route>Semua ' + ui.icon('arrowRight', 13) + '</a>',
          body: reportRows
        }) +
      '</div><div class="stack">' +
        ui.card({ title: 'Perlu perhatian', body: pendingBlocks }) +
        ui.card({
          title: 'Kehadiran hari ini', subtitle: st.jadwalHariIni ? (st.absenHariIni || 0) + ' dari ' + st.jadwalHariIni + ' siswa terjadwal tercatat' : 'Tidak ada jadwal hari ini',
          body: attRow('Hadir', att.hadir, '') + attRow('Izin', att.izin, 'amber') + attRow('Sakit', att.sakit, 'amber') + attRow('Tanpa keterangan', att.alpha, 'red') + attRow('Belum dicatat', att.belum, 'amber')
        }) +
      '</div></div>';

    return { html: html };
  };

  /* =====================================================
     DATA ANAK
     ===================================================== */
  V.anak = async function (ctx) {
    var data = await call('anak.list');
    var html = ui.pageHead({
      eyebrow: 'Manajemen data',
      title: 'Data anak',
      subtitle: 'Kelola identitas anak, orang tua, paket, dan jadwal belajarnya.',
      actions: '<button type="button" class="btn btn-primary" id="addChild">' + ui.icon('userPlus', 15) + ' Tambah anak</button>'
    });
    if (!data.parents.length) {
      html += '<div class="alert alert-warning mb-16">' + ui.icon('alert', 16) + '<span>Belum ada akun orang tua. Buat akun orang tua terlebih dahulu di <a class="bold" href="#/admin/pengaturan" data-route>Pengaturan → Akun</a>.</span></div>';
    }
    html += ui.card({
      body: '<div class="data-toolbar"><div class="search-box">' + ui.icon('search', 15) + '<input class="input" id="childSearch" placeholder="Cari nama anak, orang tua, paket…" /></div>' +
        '<span class="pill-count" id="childCount">' + data.children.length + ' anak</span></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr>' +
          '<th>Anak</th><th>Orang tua</th><th>Paket & jadwal</th><th>Sesi</th><th>Pengajar</th><th>Tagihan</th><th>Status</th><th></th>' +
        '</tr></thead><tbody id="childRows"></tbody></table></div>'
    });

    function rows(list) {
      if (!list.length) return S.emptyRow(8, 'Belum ada data anak yang cocok.');
      return list.map(function (c) {
        return '<tr>' +
          '<td><div class="person-cell">' + ui.avatar(c.nama, c.fotoUrl, 'sm', 'sun') +
            '<div class="pc-info"><b>' + ui.esc(c.nama) + '</b><span>' + ui.esc([c.kelas, c.sekolah].filter(Boolean).join(' · ') || 'Kelas belum diisi') + '</span></div></div></td>' +
          '<td><b class="cell-strong">' + ui.esc(c.ortuNama || '—') + '</b><span class="cell-sub">' + ui.esc(c.ortuPhone || '') + '</span></td>' +
          '<td>' + (c.paketNama ? '<b>' + ui.esc(c.paketNama) + '</b><span class="cell-sub">' + ui.esc(c.jadwalTeks) + '</span>' : '<span class="text-muted">Belum memilih paket</span>') + '</td>' +
          '<td>' + (c.sesiPaket ? '<b class="cell-strong">' + Number(c.sesiHadir || 0) + '/' + Number(c.sesiPaket) + '</b><span class="cell-sub">' + (Number(c.sesiSisa || 0) ? 'kurang ' + Number(c.sesiSisa || 0) + ' pertemuan' : 'semua sesi terlaksana') + '</span>' : '<span class="text-muted">—</span>') + '</td>' +
          '<td>' + ui.esc(c.pengajarNama || '—') + '</td>' +
          '<td class="num">' + (c.unpaidTotal ? '<span class="text-red bold">' + ui.rupiah(c.unpaidTotal) + '</span><span class="cell-sub">' + c.unpaidCount + ' tagihan</span>' : '<span class="text-green bold">Lunas</span>') + '</td>' +
          '<td>' + ui.statusBadge(c.status || 'aktif') + '</td>' +
          '<td><div class="cell-actions">' +
            '<button type="button" class="icon-btn" title="Edit" data-edit="' + ui.attr(c.id) + '">' + ui.icon('pencil', 15) + '</button>' +
            '<button type="button" class="icon-btn" title="' + (c.enrollmentId ? 'Kelola jadwal & paket' : 'Atur paket') + '" data-enroll="' + ui.attr(c.id) + '">' + ui.icon(c.enrollmentId ? 'calendar' : 'book', 15) + '</button>' +
            (c.ortuPhone ? '<a class="icon-btn" title="WhatsApp orang tua" href="' + ui.attr(ui.waLink(c.ortuPhone, 'Halo Bapak/Ibu ' + c.ortuNama + ', kami ingin menyampaikan informasi tentang ' + c.nama + '.')) + '" target="_blank" rel="noopener">' + ui.icon('message', 15) + '</a>' : '') +
          '</div></td></tr>';
      }).join('');
    }

    return {
      html: html,
      mount: function (root) {
        var list = data.children.slice();
        var rowsEl = root.querySelector('#childRows');
        var countEl = root.querySelector('#childCount');
        function draw() {
          rowsEl.innerHTML = rows(list);
          countEl.textContent = list.length + ' anak';
        }
        draw();
        root.querySelector('#childSearch').addEventListener('input', ui.debounce(function (e) {
          var q = String(e.target.value || '').toLowerCase();
          var filtered = data.children.filter(function (c) {
            return [c.nama, c.ortuNama, c.ortuPhone, c.paketNama, c.pengajarNama, c.kelas, c.sekolah].join(' ').toLowerCase().indexOf(q) !== -1;
          });
          list = filtered;
          draw();
        }, 180));
        root.querySelector('#addChild').onclick = function () { openChild(null); };
        root.addEventListener('click', function (e) {
          var edit = e.target.closest('[data-edit]');
          if (edit) {
            var row = data.children.filter(function (c) { return c.id === edit.getAttribute('data-edit'); })[0];
            if (row) openChild(row);
            return;
          }
          var enr = e.target.closest('[data-enroll]');
          if (enr) {
            var child = data.children.filter(function (c) { return c.id === enr.getAttribute('data-enroll'); })[0];
            if (child) openEnroll(child);
          }
        });

        function openChild(row) {
          var isEdit = !!row;
          var body = '<form id="childForm" novalidate><div class="form-grid">' +
            '<div class="form-grid two">' +
              '<div class="field"><label>Nama lengkap <span class="req">*</span></label><input class="input" name="nama" value="' + ui.attr(row ? row.nama : '') + '" required /></div>' +
              '<div class="field"><label>Nama panggilan</label><input class="input" name="panggilan" value="' + ui.attr(row ? row.panggilan : '') + '" /></div>' +
            '</div>' +
            '<div class="form-grid two">' +
              '<div class="field"><label>Jenis kelamin <span class="req">*</span></label><div class="radio-row" style="padding-top:3px">' +
                '<label class="radio-pill"><input type="radio" name="gender" value="laki" ' + (!row || row.gender === 'laki' ? 'checked' : '') + '><span>Laki-laki</span></label>' +
                '<label class="radio-pill"><input type="radio" name="gender" value="perempuan" ' + (row && row.gender === 'perempuan' ? 'checked' : '') + '><span>Perempuan</span></label>' +
              '</div></div>' +
              '<div class="field"><label>Tanggal lahir <span class="req">*</span></label><input class="input" type="date" name="tglLahir" max="' + todayIso() + '" value="' + ui.attr(row ? row.tglLahir : '') + '" required /></div>' +
            '</div>' +
            '<div class="form-grid two">' +
              '<div class="field"><label>Sekolah</label><input class="input" name="sekolah" value="' + ui.attr(row ? row.sekolah : '') + '" /></div>' +
              '<div class="field"><label>Kelas</label><input class="input" name="kelas" value="' + ui.attr(row ? row.kelas : '') + '" /></div>' +
            '</div>' +
            (isEdit
              ? '<div class="note-box">Orang tua: <b>' + ui.esc(row.ortuNama) + '</b> · ' + ui.esc(row.ortuPhone || 'tanpa nomor') + '</div>'
              : '<div class="field"><label>Akun orang tua <span class="req">*</span></label><select class="select" name="ortuId">' + S.options(data.parents, '', 'Pilih orang tua') + '</select></div>') +
            '<div class="field"><label>Catatan kebutuhan belajar</label><textarea class="textarea" name="catatan" placeholder="Contoh: perlu penguatan membaca.">' + ui.esc(row ? row.catatan : '') + '</textarea></div>' +
            '<div class="field"><label>Foto anak</label>' + S.uploadTile('childPhoto', { existing: row ? row.fotoUrl : '', title: 'Unggah foto anak', hint: 'JPG/PNG, otomatis dikompres' }) + '</div>' +
            (isEdit ? '<label class="switch"><input type="checkbox" name="aktif" ' + (row.status !== 'nonaktif' ? 'checked' : '') + '><span class="track"></span> Status aktif</label>' : '') +
          '</div></form>';
          var m = ui.modal({
            title: isEdit ? 'Edit data anak' : 'Tambah data anak',
            subtitle: isEdit ? row.nama : 'Lengkapi identitas buah hati',
            size: 'lg',
            body: body,
            footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="button" class="btn btn-primary" id="childSave">' + ui.icon('check', 15) + ' Simpan data</button>',
            onMount: function (el, close) {
              el.querySelector('[data-close]').onclick = close;
              var form = el.querySelector('#childForm');
              el.querySelector('#childSave').onclick = async function () {
                ui.clearErrors(form);
                var d = ui.serialize(form);
                if (!d.nama || d.nama.length < 2) { ui.fieldError(form, 'nama', 'Masukkan nama lengkap anak.'); return; }
                if (!d.gender) { ui.toast('Pilih jenis kelamin anak.', 'error'); return; }
                if (!d.tglLahir) { ui.fieldError(form, 'tglLahir', 'Tanggal lahir wajib diisi.'); return; }
                if (!isEdit && !d.ortuId) { ui.fieldError(form, 'ortuId', 'Pilih akun orang tua.'); return; }
                var btn = this;
                ui.busy(btn, true, 'Menyimpan…');
                try {
                  var payload = {
                    id: isEdit ? row.id : '',
                    ortuId: isEdit ? row.ortuId : d.ortuId,
                    nama: d.nama, panggilan: d.panggilan, gender: d.gender, tglLahir: d.tglLahir,
                    sekolah: d.sekolah, kelas: d.kelas, catatan: d.catatan,
                    status: isEdit ? (d.aktif ? 'aktif' : 'nonaktif') : 'aktif',
                    foto: await S.uploadValue('childPhoto', row ? row.fotoUrl : '')
                  };
                  await call('anak.save', payload);
                  close();
                  ui.toast(isEdit ? 'Data anak diperbarui.' : 'Data anak ditambahkan.', 'success');
                  ctx.refresh();
                } catch (err) {
                  ui.busy(btn, false);
                  ui.toast(err.message, 'error', 5500);
                }
              };
            }
          });
          return m;
        }

        async function openEnroll(child) {
          if (child.enrollmentId) { openSchedule(child); return; }
          var m = ui.modal({
            title: 'Atur paket & jadwal',
            subtitle: child.nama,
            body: '<div class="loading-block">' + ui.spinner(20) + '<span>Memuat jadwal…</span></div>',
            size: 'md'
          });
          try {
            var slotsData = await call('jadwal.list');
            var packages = (slotsData.packages || []).filter(function (p) { return p.aktif; });
            var freeSlots = (slotsData.slots || []).filter(function (s) { return s.status !== 'terisi' && s.status !== 'nonaktif' && !s.bentrok; });
            m.el.querySelector('.modal-body').innerHTML = '<form id="enrollForm"><div class="form-grid">' +
              '<div class="field"><label>Paket belajar <span class="req">*</span></label><select class="select" name="paketId">' + S.options(packages, '', 'Pilih paket') + '</select></div>' +
              '<div class="field"><label>Jadwal <span class="req">*</span></label><select class="select" name="slotId"><option value="">Pilih paket terlebih dahulu</option></select><div class="hint">Jadwal yang sudah terisi atau bentrok dengan pengajar pada jam yang sama tidak ditampilkan.</div></div>' +
              '<div class="note-box">Sistem akan membuat tagihan bulan berjalan sesuai harga paket.</div>' +
            '</div></form>';
            var footer = document.createElement('div');
            footer.className = 'modal-foot';
            footer.innerHTML = '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="button" class="btn btn-primary" id="enrollSave">' + ui.icon('check', 15) + ' Simpan paket</button>';
            m.el.querySelector('.modal').appendChild(footer);
            m.el.querySelector('[data-close]').onclick = m.close;
            var form = m.el.querySelector('#enrollForm');
            var pkgSel = form.querySelector('[name="paketId"]');
            var slotSel = form.querySelector('[name="slotId"]');
            pkgSel.onchange = function () {
              var list = freeSlots.filter(function (s) { return s.paketId === pkgSel.value; });
              slotSel.innerHTML = '<option value="">Pilih jadwal</option>' + list.map(function (s) {
                return '<option value="' + ui.attr(s.id) + '">' + ui.esc(s.hari + ', ' + s.jamMulai + '–' + s.jamSelesai + ' · ' + s.pengajarNama) + '</option>';
              }).join('');
            };
            m.el.querySelector('#enrollSave').onclick = async function () {
              if (!pkgSel.value) { ui.toast('Pilih paket belajar.', 'error'); return; }
              if (!slotSel.value) { ui.toast('Pilih jadwal belajar.', 'error'); return; }
              var btn = this;
              ui.busy(btn, true, 'Memproses…');
              try {
                await call('anak.enroll', { anakId: child.id, paketId: pkgSel.value, slotId: slotSel.value });
                m.close();
                ui.toast('Paket dan jadwal berhasil diatur.', 'success');
                ctx.refresh();
              } catch (err) {
                ui.busy(btn, false);
                ui.toast(err.message, 'error', 6000);
              }
            };
          } catch (err) {
            m.el.querySelector('.modal-body').innerHTML = ui.empty('alert', 'Jadwal gagal dimuat', err.message);
          }
        }

        function openSchedule(child) {
          var state = { changed: false };
          var m = ui.modal({
            title: 'Jadwal ' + child.nama,
            subtitle: 'Perbaiki hari atau jam bila orang tua salah memilih saat pendaftaran.',
            size: 'md',
            body: '<div class="loading-block">' + ui.spinner(20) + '<span>Memuat jadwal…</span></div>',
            footer: '<button type="button" class="btn btn-ghost" data-close>Tutup</button>',
            onMount: function (el, close) {
              el.querySelector('[data-close]').onclick = close;
              load();
            },
            onClose: function () { if (state.changed) ctx.refresh(); }
          });

          function timeText(s) { return s.hari + ' · ' + s.jamMulai + '–' + s.jamSelesai; }

          function bodyHtml(d) {
            var full = d.slots.length >= d.maxSesi;
            var addBlock;
            if (full) {
              addBlock = '<div class="alert alert-info mt-16">' + ui.icon('info', 16) +
                '<span>Batas ' + d.maxSesi + ' sesi per pendaftaran sudah tercapai. Lepas salah satu jadwal bila ingin mengganti hari/jam melalui daftar kosong.</span></div>';
            } else if (!d.available.length) {
              addBlock = '<div class="alert alert-warning mt-16">' + ui.icon('alert', 16) +
                '<span>Belum ada jadwal kosong untuk paket dan pengajar ini. Tambahkan dulu melalui menu <b>Paket &amp; Jadwal</b>.</span></div>';
            } else {
              addBlock = '<div class="field mt-16"><label>Tambah jadwal</label><div class="row" style="gap:8px">' +
                '<select class="select" id="addSlotSel" style="flex:1"><option value="">Pilih jadwal kosong</option>' +
                d.available.map(function (s) {
                  return '<option value="' + ui.attr(s.id) + '">' + ui.esc(timeText(s)) + '</option>';
                }).join('') + '</select>' +
                '<button type="button" class="btn btn-outline" id="addSlotBtn">' + ui.icon('plus', 15) + ' Tambah</button></div>' +
                '<div class="hint">Hanya jadwal kosong dengan paket dan pengajar yang sama yang ditampilkan.</div></div>';
            }
            return '<div class="info-list">' +
                S.infoItem('Paket', d.enrollment.paketNama || '—') +
                S.infoItem('Pengajar', d.enrollment.pengajarNama || '—') +
                S.infoItem('Sesi terpasang', d.slots.length + ' dari maks. ' + d.maxSesi) +
                (child.sesiPaket ? S.infoItem('Sesi terlaksana', Number(child.sesiHadir || 0) + ' dari ' + Number(child.sesiPaket) + ' sesi') : '') +
                S.infoItem('Tagihan belum lunas', ui.rupiah(child.unpaidTotal || 0)) +
              '</div>' +
              '<div class="mt-16">' + d.slots.map(function (s) {
                return '<div class="list-row"><div class="list-main"><b>' + ui.esc(timeText(s)) + '</b><span>' +
                  ui.esc(d.enrollment.paketNama + (d.enrollment.pengajarNama ? ' · ' + d.enrollment.pengajarNama : '')) + '</span></div>' +
                  '<div class="cell-actions">' +
                  '<button type="button" class="icon-btn" title="Ubah hari &amp; jam" data-time="' + ui.attr(s.id) + '">' + ui.icon('pencil', 15) + '</button>' +
                  (d.slots.length > 1 ? '<button type="button" class="icon-btn" title="Lepas jadwal" data-detach="' + ui.attr(s.id) + '">' + ui.icon('trash', 15) + '</button>' : '') +
                  '</div></div>';
              }).join('') + '</div>' +
              addBlock +
              '<div class="note-box mt-16">Perubahan langsung berlaku pada absensi dan laporan pengajar. Jadwal yang dilepas tidak dihapus: slot kembali berstatus <b>Tersedia</b> dan riwayat lama tetap tersimpan. Untuk mengganti paket, nonaktifkan pendaftaran berjalan melalui Google Sheets lalu buat pendaftaran baru.</div>';
          }

          function draw(d) {
            var bodyEl = m.el.querySelector('.modal-body');
            bodyEl.innerHTML = bodyHtml(d);
            var addBtn = bodyEl.querySelector('#addSlotBtn');
            if (addBtn) {
              var sel = bodyEl.querySelector('#addSlotSel');
              addBtn.onclick = async function () {
                if (!sel.value) { ui.toast('Pilih jadwal yang ingin ditambahkan.', 'error'); return; }
                ui.busy(addBtn, true, 'Menambah…');
                try {
                  var res = await call('anak.slotAdd', { anakId: child.id, slotId: sel.value });
                  state.changed = true;
                  ui.toast('Jadwal ' + res.jadwalDitambah + ' ditambahkan.', 'success');
                  await load();
                } catch (err) {
                  ui.busy(addBtn, false);
                  ui.toast(err.message, 'error', 6500);
                }
              };
            }
            bodyEl.querySelectorAll('[data-time]').forEach(function (btn) {
              btn.onclick = function () {
                var s = d.slots.filter(function (x) { return x.id === btn.getAttribute('data-time'); })[0];
                if (s) openTimeEdit(s);
              };
            });
            bodyEl.querySelectorAll('[data-detach]').forEach(function (btn) {
              btn.onclick = async function () {
                var s = d.slots.filter(function (x) { return x.id === btn.getAttribute('data-detach'); })[0];
                if (!s) return;
                var yes = await ui.confirm({
                  title: 'Lepas jadwal ini?',
                  message: 'Jadwal ' + timeText(s) + ' dilepas dari ' + child.nama + '. Slot kembali berstatus Tersedia dan riwayat absensi tetap tersimpan.',
                  confirmText: 'Lepas jadwal', tone: 'danger'
                });
                if (!yes) return;
                try {
                  await call('anak.slotRemove', { anakId: child.id, slotId: s.id });
                  state.changed = true;
                  ui.toast('Jadwal dilepas. Slot kembali tersedia.', 'success');
                  await load();
                } catch (err) { ui.toast(err.message, 'error', 6500); }
              };
            });
          }

          async function load() {
            try {
              draw(await call('anak.jadwal', { anakId: child.id }));
            } catch (err) {
              var bodyEl = m && m.el ? m.el.querySelector('.modal-body') : null;
              if (bodyEl) bodyEl.innerHTML = ui.empty('alert', 'Jadwal gagal dimuat', err.message);
            }
          }

          function openTimeEdit(s) {
            ui.modal({
              title: 'Ubah hari & jam',
              subtitle: child.nama + ' · ' + timeText(s),
              size: 'sm',
              body: '<form id="timeForm"><div class="form-grid">' +
                '<div class="field"><label>Hari <span class="req">*</span></label><select class="select" name="hari">' +
                  S.options(C.HARI.map(function (h) { return { value: h, label: h }; }), s.hari) + '</select></div>' +
                '<div class="form-grid two">' +
                  '<div class="field"><label>Jam mulai <span class="req">*</span></label><select class="select" name="jamMulai">' + S.time24Options(s.jamMulai) + '</select></div>' +
                  '<div class="field"><label>Jam selesai <span class="req">*</span></label><select class="select" name="jamSelesai">' + S.time24Options(s.jamSelesai) + '</select></div>' +
                '</div></div><div class="hint">Jadwal ini dipakai ' + ui.esc(child.nama) + '. Bentrok dengan sesi lain atau pengajar akan ditolak sistem.</div></form>',
              footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="button" class="btn btn-primary" id="timeSave">Simpan</button>',
              onMount: function (el, close) {
                el.querySelector('[data-close]').onclick = close;
                var form = el.querySelector('#timeForm');
                el.querySelector('#timeSave').onclick = async function () {
                  var d = ui.serialize(form);
                  if (!d.hari) { ui.toast('Pilih hari.', 'error'); return; }
                  if (d.jamMulai >= d.jamSelesai) { ui.fieldError(form, 'jamSelesai', 'Jam selesai harus lebih besar dari jam mulai.'); return; }
                  var btn = this;
                  ui.busy(btn, true, 'Menyimpan…');
                  try {
                    await call('jadwal.save', {
                      id: s.id, paketId: s.paketId, pengajarId: s.pengajarId,
                      hari: d.hari, jamMulai: d.jamMulai, jamSelesai: d.jamSelesai, kuota: s.kuota, status: 'tersedia'
                    });
                    close();
                    state.changed = true;
                    ui.toast('Hari & jam diperbarui.', 'success');
                    await load();
                  } catch (err) {
                    ui.busy(btn, false);
                    ui.toast(err.message, 'error', 6500);
                  }
                };
              }
            });
          }
        }
      }
    };
  };

  /* =====================================================
     DATA PENGAJAR
     ===================================================== */
  V.guru = async function (ctx) {
    var data = await call('guru.list');
    var html = ui.pageHead({
      eyebrow: 'Manajemen data',
      title: 'Data pengajar',
      subtitle: 'Atur profil pengajar, akun masuk, serta tanda tangan digital.',
      actions: '<button type="button" class="btn btn-primary" id="addTeacher">' + ui.icon('userPlus', 15) + ' Tambah pengajar</button>'
    });
    html += ui.card({
      body: '<div class="table-wrap"><table class="data-table teacher-table"><thead><tr>' +
        '<th>Pengajar</th><th>Kontak</th><th>Spesialisasi</th><th>Area lokasi</th><th>Siswa</th><th>Hadir bulan ini</th><th>Status</th><th></th>' +
      '</tr></thead><tbody>' + (data.teachers.length ? data.teachers.map(function (t) {
        return '<tr>' +
          '<td><div class="person-cell">' + ui.avatar(t.nama, t.fotoUrl, 'sm', 'sun') + '<div class="pc-info"><b>' + ui.esc(t.nama) + '</b><span>@' + ui.esc(t.username || '—') + '</span>' +
            '<span class="teacher-mobile-meta">' + ui.esc(t.spesialisasi || '—') + ' · ' + ui.esc(t.area || '—') + '</span>' +
            '<span class="teacher-mobile-meta">' + ui.esc(t.phone || '—') + (t.email ? ' · ' + ui.esc(t.email) : '') + '</span>' +
            '<span class="teacher-mobile-meta">' + t.siswa + ' siswa · ' + t.hadirBulan + ' sesi hadir</span>' +
            '<span class="teacher-mobile-status">' + ui.statusBadge(t.status) + '</span>' +
          '</div></div></td>' +
          '<td>' + ui.esc(t.phone || '—') + '<span class="cell-sub">' + ui.esc(t.email || '') + '</span></td>' +
          '<td>' + ui.esc(t.spesialisasi || '—') + '</td>' +
          '<td>' + ui.esc(t.area || '—') + '</td>' +
          '<td class="num">' + t.siswa + '</td>' +
          '<td class="num">' + t.hadirBulan + ' sesi</td>' +
          '<td>' + ui.statusBadge(t.status) + '</td>' +
          '<td><div class="cell-actions">' +
            '<button type="button" class="icon-btn" title="Edit" data-edit="' + ui.attr(t.id) + '">' + ui.icon('pencil', 15) + '</button>' +
            '<button type="button" class="icon-btn" title="Reset kata sandi" data-reset="' + ui.attr(t.userId) + '">' + ui.icon('key', 15) + '</button>' +
            '<button type="button" class="icon-btn" title="' + (t.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan') + '" data-toggle="' + ui.attr(t.userId) + '" data-status="' + ui.attr(t.status) + '">' + ui.icon('shield', 15) + '</button>' +
            (t.phone ? '<a class="icon-btn" title="WhatsApp" href="' + ui.attr(ui.waLink(t.phone, 'Halo ' + t.nama + ', salam dari Bimba Matahari Kecil.')) + '" target="_blank" rel="noopener">' + ui.icon('message', 15) + '</a>' : '') +
          '</div></td></tr>';
      }).join('') : S.emptyRow(8, 'Belum ada pengajar.')) + '</tbody></table></div>'
    });

    return {
      html: html,
      mount: function (root) {
        root.querySelector('#addTeacher').onclick = function () { openTeacher(null); };
        root.addEventListener('click', function (e) {
          var edit = e.target.closest('[data-edit]');
          if (edit) {
            var t = data.teachers.filter(function (x) { return x.id === edit.getAttribute('data-edit'); })[0];
            if (t) openTeacher(t);
            return;
          }
          var reset = e.target.closest('[data-reset]');
          if (reset) { resetPassword(reset.getAttribute('data-reset')); return; }
          var toggle = e.target.closest('[data-toggle]');
          if (toggle) {
            var current = toggle.getAttribute('data-status');
            var next = current === 'aktif' ? 'nonaktif' : 'aktif';
            ui.confirm({
              title: next === 'nonaktif' ? 'Nonaktifkan pengajar?' : 'Aktifkan pengajar?',
              message: next === 'nonaktif' ? 'Pengajar tidak akan bisa masuk dan menerima laporan baru.' : 'Pengajar dapat kembali masuk ke aplikasi.',
              confirmText: next === 'nonaktif' ? 'Nonaktifkan' : 'Aktifkan',
              tone: next === 'nonaktif' ? 'danger' : ''
            }).then(async function (yes) {
              if (!yes) return;
              try {
                await call('users.setActive', { id: toggle.getAttribute('data-toggle'), status: next });
                ui.toast('Status akun diperbarui.', 'success');
                ctx.refresh();
              } catch (err) { ui.toast(err.message, 'error'); }
            });
          }
        });

        function openTeacher(t) {
          var isEdit = !!t;
          var body = '<form id="teacherForm" novalidate><div class="form-grid">' +
            '<div class="form-grid two">' +
              '<div class="field"><label>Nama lengkap <span class="req">*</span></label><input class="input" name="nama" value="' + ui.attr(t ? t.nama : '') + '" required /></div>' +
              '<div class="field"><label>Spesialisasi</label><input class="input" name="spesialisasi" value="' + ui.attr(t ? t.spesialisasi : '') + '" placeholder="contoh: Calistung & SD" /></div>' +
            '</div>' +
            '<div class="field"><label>Area lokasi mengajar <span class="req">*</span></label><input class="input" name="area" value="' + ui.attr(t ? ((t.areas && t.areas.length ? t.areas.join('; ') : t.area) || '') : '') + '" placeholder="contoh: Sukamaju; Cibiru" /><div class="hint">Bisa lebih dari satu area — pisahkan dengan titik koma (;). Tampil pada pilihan jadwal saat pendaftaran siswa baru.</div></div>' +
            '<div class="form-grid two">' +
              '<div class="field"><label>Nomor WhatsApp</label><input class="input" name="phone" value="' + ui.attr(t ? t.phone : '') + '" placeholder="08xxxxxxxxxx" /></div>' +
              '<div class="field"><label>Email</label><input class="input" type="email" name="email" value="' + ui.attr(t ? t.email : '') + '" /></div>' +
            '</div>' +
            (isEdit
              ? '<div class="note-box">Akun: <b>@' + ui.esc(t.username) + '</b>. Username diubah dari menu Pengaturan → Akun.</div>'
              : '<div class="form-grid two">' +
                  '<div class="field"><label>Username <span class="req">*</span></label><input class="input" name="username" placeholder="4–20 karakter" autocomplete="off" /></div>' +
                  '<div class="field"><label>Kata sandi awal <span class="req">*</span></label><input class="input" type="text" name="password" placeholder="minimal 6 karakter" autocomplete="new-password" /></div>' +
                '</div>') +
            '<div class="form-grid two">' +
              '<div class="field"><label>Status</label><select class="select" name="status"><option value="aktif"' + (!t || t.status === 'aktif' ? ' selected' : '') + '>Aktif</option><option value="nonaktif"' + (t && t.status === 'nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div>' +
            '</div>' +
            '<div class="form-grid two">' +
              '<div class="field"><label>Foto pengajar</label>' + S.uploadTile('teacherPhoto', { existing: t ? t.fotoUrl : '', title: 'Unggah foto', hint: 'JPG/PNG' }) + '</div>' +
              '<div class="field"><label>Tanda tangan</label>' + S.uploadTile('teacherTtd', { existing: t ? t.ttdUrl : '', icon: 'pencil', title: 'Unggah tanda tangan', hint: 'Background putih, JPG/PNG' }) + '</div>' +
            '</div>' +
          '</div></form>';
          ui.modal({
            title: isEdit ? 'Edit pengajar' : 'Tambah pengajar',
            subtitle: isEdit ? '@' + t.username : 'Buat akun pengajar baru',
            size: 'lg',
            body: body,
            footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="button" class="btn btn-primary" id="teacherSave">' + ui.icon('check', 15) + ' Simpan</button>',
            onMount: function (el, close) {
              el.querySelector('[data-close]').onclick = close;
              var form = el.querySelector('#teacherForm');
              el.querySelector('#teacherSave').onclick = async function () {
                ui.clearErrors(form);
                var d = ui.serialize(form);
                if (!d.nama) { ui.fieldError(form, 'nama', 'Nama pengajar wajib diisi.'); return; }
                if (!d.area) { ui.fieldError(form, 'area', 'Area lokasi mengajar wajib diisi.'); return; }
                if (!isEdit && (!d.username || !d.password)) { ui.toast('Username dan kata sandi awal wajib diisi.', 'error'); return; }
                var btn = this;
                ui.busy(btn, true, 'Menyimpan…');
                try {
                  await call('guru.save', {
                    id: isEdit ? t.id : '',
                    nama: d.nama, phone: d.phone, email: d.email, spesialisasi: d.spesialisasi, area: d.area,
                    status: d.status,
                    username: d.username, password: d.password,
                    foto: await S.uploadValue('teacherPhoto', t ? t.fotoUrl : ''),
                    ttd: await S.uploadValue('teacherTtd', t ? t.ttdUrl : '')
                  });
                  close();
                  ui.toast(isEdit ? 'Data pengajar diperbarui.' : 'Pengajar baru ditambahkan.', 'success');
                  ctx.refresh();
                } catch (err) {
                  ui.busy(btn, false);
                  ui.toast(err.message, 'error', 5500);
                }
              };
            }
          });
        }

        function resetPassword(userId) {
          ui.confirm({
            title: 'Reset kata sandi',
            message: 'Sistem akan membuat kata sandi baru. Berikan kata sandi tersebut kepada pengajar.',
            confirmText: 'Buat kata sandi'
          }).then(async function (yes) {
            if (!yes) return;
            try {
              var res = await call('users.resetPassword', { id: userId });
              ui.modal({
                title: 'Kata sandi baru',
                size: 'sm',
                body: '<p class="confirm-text">Kata sandi untuk <b>' + ui.esc(res.nama) + '</b> (@' + ui.esc(res.username) + '):</p>' +
                  '<div class="note-box mt-12" style="font-size:18px;font-weight:800;letter-spacing:.08em;text-align:center">' + ui.esc(res.password) + '</div>' +
                  '<p class="small text-muted mt-12">Catat dan kirimkan melalui WhatsApp. Kata sandi tidak dapat dilihat lagi setelah jendela ini ditutup.</p>',
                footer: '<button type="button" class="btn btn-outline" id="copyPwd">' + ui.icon('copy', 14) + ' Salin</button><button type="button" class="btn btn-primary" data-close>Tutup</button>',
                onMount: function (el, close) {
                  el.querySelector('[data-close]').onclick = close;
                  el.querySelector('#copyPwd').onclick = function () { ui.copy(res.password); };
                }
              });
            } catch (err) { ui.toast(err.message, 'error'); }
          });
        }
      }
    };
  };

  /* =====================================================
     PAKET & JADWAL
     ===================================================== */
  V.paket = async function (ctx) {
    var res = await Promise.all([call('paket.list'), call('jadwal.list')]);
    var packages = res[0].packages || [];
    var slots = res[1].slots || [];
    var teachers = res[1].teachers || [];

    var html = ui.pageHead({
      eyebrow: 'Manajemen data',
      title: 'Paket & jadwal',
      subtitle: 'Atur paket belajar, tarif, pengajar, dan slot jadwal. Satu slot hanya untuk satu siswa.',
      actions: '<button type="button" class="btn btn-outline" id="addSlot">' + ui.icon('calendar', 15) + ' Tambah jadwal</button>' +
        '<button type="button" class="btn btn-primary" id="addPackage">' + ui.icon('plus', 15) + ' Tambah paket</button>'
    });

    html += '<div class="section-head-sm"><h3>Paket belajar</h3><span class="pill-count">' + packages.length + ' paket</span></div>';
    html += '<div class="grid grid-3">' + (packages.length ? packages.map(function (p) {
      return '<div class="card card-hover"><div class="card-body">' +
        '<div class="row-between"><span class="badge badge-' + (p.aktif ? 'green' : 'gray') + '">' + (p.aktif ? 'Aktif' : 'Nonaktif') + '</span><span class="small text-muted">' + p.siswaAktif + ' siswa</span></div>' +
        '<h2 style="font-family:var(--display);font-size:22px;margin-top:10px">' + ui.esc(p.nama) + '</h2>' +
        '<p class="small text-muted" style="min-height:36px;margin-top:5px">' + ui.nl2br(p.deskripsi || '—') + '</p>' +
        '<div class="pkg-price" style="font-size:25px;margin:12px 0 4px">' + ui.rupiah(p.harga) + ' <small>/bulan</small></div>' +
        '<div class="pkg-meta"><span>' + p.sesiPerBulan + ' sesi</span><span>' + p.durasiMenit + ' menit</span></div>' +
        '<div class="row mt-12" style="flex-wrap:wrap">' +
          '<button type="button" class="btn btn-outline btn-sm" data-pkg-edit="' + ui.attr(p.id) + '">' + ui.icon('pencil', 13) + ' Edit</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-pkg-toggle="' + ui.attr(p.id) + '">' + (p.aktif ? 'Nonaktifkan' : 'Aktifkan') + '</button>' +
        '</div></div></div>';
    }).join('') : '<div class="card" style="grid-column:1/-1"><div class="card-body">' + ui.empty('book', 'Belum ada paket', 'Tambahkan paket belajar pertama.', '<button class="btn btn-primary" id="emptyAddPackage">Tambah paket</button>') + '</div></div>') + '</div>';

    var slotChildren = {};
    slots.forEach(function (s) {
      if (s.anakId && !slotChildren[s.anakId]) slotChildren[s.anakId] = s.anakNama || 'Siswa';
    });
    var childIds = Object.keys(slotChildren).sort(function (a, b) {
      return String(slotChildren[a]).localeCompare(String(slotChildren[b]));
    });
    var slotTeachers = {};
    slots.forEach(function (s) {
      if (s.pengajarId && !slotTeachers[s.pengajarId]) slotTeachers[s.pengajarId] = s.pengajarNama || 'Pengajar';
    });
    var teacherIds = Object.keys(slotTeachers).sort(function (a, b) {
      return String(slotTeachers[a]).localeCompare(String(slotTeachers[b]));
    });

    function slotOccupied(s) {
      return s.terisi != null ? !!s.terisi : (s.status === 'terisi' || !!s.anakId);
    }

    html += '<div class="mt-24 section-head-sm"><h3>Jadwal & slot</h3><span class="pill-count">' + slots.filter(slotOccupied).length + ' terisi</span></div>';
    html += ui.card({
      body: '<div class="data-toolbar"><div class="filter-row slot-filters">' +
        '<select class="select" id="slotFilterPackage"><option value="">Semua paket</option>' +
        packages.map(function (p) { return '<option value="' + ui.attr(p.id) + '">' + ui.esc(p.nama) + '</option>'; }).join('') +
        '</select>' +
        '<select class="select" id="slotFilterDay"><option value="">Semua hari</option>' +
        C.HARI.map(function (h) { return '<option value="' + ui.attr(h) + '">' + ui.esc(h) + '</option>'; }).join('') +
        '</select>' +
        '<select class="select" id="slotFilterTeacher"><option value="">Semua pengajar</option>' +
        teacherIds.map(function (id) { return '<option value="' + ui.attr(id) + '">' + ui.esc(slotTeachers[id]) + '</option>'; }).join('') +
        '</select>' +
        '<select class="select" id="slotFilterChild"><option value="">Semua siswa</option>' +
        childIds.map(function (id) { return '<option value="' + ui.attr(id) + '">' + ui.esc(slotChildren[id]) + '</option>'; }).join('') +
        '</select>' +
        '</div><span class="small text-muted">Jadwal yang sudah dipakai siswa tidak dapat dihapus.</span></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Hari</th><th>Jam</th><th>Paket</th><th>Pengajar</th><th>Status</th><th>Siswa</th><th></th></tr></thead><tbody id="slotRows"></tbody></table></div>'
    });

    return {
      html: html,
      mount: function (root) {
        root.querySelector('#addPackage').onclick = function () { openPackage(null); };
        var emptyAdd = root.querySelector('#emptyAddPackage');
        if (emptyAdd) emptyAdd.onclick = function () { openPackage(null); };
        root.querySelector('#addSlot').onclick = function () { openSlot(null); };

        var pkgSel = root.querySelector('#slotFilterPackage');
        var daySel = root.querySelector('#slotFilterDay');
        var teacherSel = root.querySelector('#slotFilterTeacher');
        var childSel = root.querySelector('#slotFilterChild');

        function drawSlots() {
          var pkg = pkgSel.value, day = daySel.value, teacher = teacherSel.value, child = childSel.value;
          var list = slots.filter(function (s) {
            if (pkg && s.paketId !== pkg) return false;
            if (day && s.hari !== day) return false;
            if (teacher && s.pengajarId !== teacher) return false;
            if (child && s.anakId !== child) return false;
            return true;
          });
          var body = root.querySelector('#slotRows');
          if (!list.length) { body.innerHTML = S.emptyRow(7, 'Belum ada jadwal untuk filter ini.'); return; }
          body.innerHTML = list.map(function (s) {
            var occupied = slotOccupied(s);
            var statusTitle = s.status === 'terisi' && !occupied && s.bentrokPaket
              ? ' title="Pengajar sudah mengisi paket ' + ui.attr(s.bentrokPaket) + ' pada hari dan jam ini."'
              : '';
            return '<tr><td><b class="cell-strong">' + ui.esc(s.hari) + '</b></td>' +
              '<td class="nowrap">' + ui.esc(s.jamMulai + '–' + s.jamSelesai) + '</td>' +
              '<td>' + ui.esc(s.paketNama) + '</td>' +
              '<td>' + ui.esc(s.pengajarNama) + '</td>' +
              '<td' + statusTitle + '>' + ui.statusBadge(s.status) + '</td>' +
              '<td>' + ui.esc(s.anakNama || '—') + '</td>' +
              '<td><div class="cell-actions">' +
                (occupied ? '<button type="button" class="icon-btn" data-slot-move="' + ui.attr(s.id) + '" title="Pindahkan kelas">' + ui.icon('arrowRight', 15) + '</button>' : '') +
                '<button type="button" class="icon-btn" data-slot-edit="' + ui.attr(s.id) + '" title="Edit">' + ui.icon('pencil', 15) + '</button>' +
                (!occupied ? '<button type="button" class="icon-btn" data-slot-del="' + ui.attr(s.id) + '" title="Hapus">' + ui.icon('trash', 15) + '</button>' : '') +
              '</div></td></tr>';
          }).join('');
        }
        drawSlots();
        pkgSel.onchange = drawSlots;
        daySel.onchange = drawSlots;
        teacherSel.onchange = drawSlots;
        childSel.onchange = drawSlots;

        root.addEventListener('click', function (e) {
          var pe = e.target.closest('[data-pkg-edit]');
          if (pe) {
            var p = packages.filter(function (x) { return x.id === pe.getAttribute('data-pkg-edit'); })[0];
            if (p) openPackage(p);
            return;
          }
          var pt = e.target.closest('[data-pkg-toggle]');
          if (pt) {
            var pkg = packages.filter(function (x) { return x.id === pt.getAttribute('data-pkg-toggle'); })[0];
            if (!pkg) return;
            call('paket.save', {
              id: pkg.id, nama: pkg.nama, sesiPerBulan: pkg.sesiPerBulan, durasiMenit: pkg.durasiMenit,
              harga: pkg.harga, deskripsi: pkg.deskripsi, aktif: !pkg.aktif
            }).then(function () {
              ui.toast('Status paket diperbarui.', 'success');
              ctx.refresh();
            }).catch(function (err) { ui.toast(err.message, 'error'); });
            return;
          }
          var sm = e.target.closest('[data-slot-move]');
          if (sm) {
            var moveSlot = slots.filter(function (x) { return x.id === sm.getAttribute('data-slot-move'); })[0];
            if (moveSlot) openMove(moveSlot);
            return;
          }
          var se = e.target.closest('[data-slot-edit]');
          if (se) {
            var slot = slots.filter(function (x) { return x.id === se.getAttribute('data-slot-edit'); })[0];
            if (slot) openSlot(slot);
            return;
          }
          var sd = e.target.closest('[data-slot-del]');
          if (sd) {
            ui.confirm({ title: 'Hapus jadwal?', message: 'Jadwal yang dihapus tidak dapat dikembalikan.', confirmText: 'Hapus', tone: 'danger' }).then(async function (yes) {
              if (!yes) return;
              try {
                await call('jadwal.remove', { id: sd.getAttribute('data-slot-del') });
                ui.toast('Jadwal dihapus.', 'success');
                ctx.refresh();
              } catch (err) { ui.toast(err.message, 'error'); }
            });
          }
        });

        function openPackage(p) {
          var isEdit = !!p;
          ui.modal({
            title: isEdit ? 'Edit paket' : 'Tambah paket',
            size: 'md',
            body: '<form id="pkgForm"><div class="form-grid">' +
              '<div class="field"><label>Nama paket <span class="req">*</span></label><input class="input" name="nama" value="' + ui.attr(p ? p.nama : '') + '" placeholder="contoh: Reguler" /></div>' +
              '<div class="form-grid two">' +
                '<div class="field"><label>Sesi per bulan</label><input class="input" type="number" min="1" max="60" name="sesiPerBulan" value="' + ui.attr(p ? p.sesiPerBulan : 8) + '" /></div>' +
                '<div class="field"><label>Durasi (menit)</label><input class="input" type="number" min="15" max="240" step="15" name="durasiMenit" value="' + ui.attr(p ? p.durasiMenit : 90) + '" /></div>' +
              '</div>' +
              '<div class="field"><label>Harga per bulan (Rp) <span class="req">*</span></label><input class="input" type="number" min="0" step="5000" name="harga" value="' + ui.attr(p ? p.harga : '') + '" /></div>' +
              '<div class="field"><label>Deskripsi</label><textarea class="textarea" name="deskripsi">' + ui.esc(p ? p.deskripsi : '') + '</textarea></div>' +
              '<label class="switch"><input type="checkbox" name="aktif" ' + (!p || p.aktif ? 'checked' : '') + '><span class="track"></span> Tampilkan sebagai paket aktif</label>' +
            '</div></form>',
            footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="button" class="btn btn-primary" id="pkgSave">Simpan paket</button>',
            onMount: function (el, close) {
              el.querySelector('[data-close]').onclick = close;
              var form = el.querySelector('#pkgForm');
              el.querySelector('#pkgSave').onclick = async function () {
                var d = ui.serialize(form);
                if (!d.nama) { ui.fieldError(form, 'nama', 'Nama paket wajib diisi.'); return; }
                if (!d.harga) { ui.fieldError(form, 'harga', 'Harga paket wajib diisi.'); return; }
                var btn = this;
                ui.busy(btn, true, 'Menyimpan…');
                try {
                  await call('paket.save', {
                    id: isEdit ? p.id : '', nama: d.nama, sesiPerBulan: d.sesiPerBulan, durasiMenit: d.durasiMenit,
                    harga: d.harga, deskripsi: d.deskripsi, aktif: d.aktif
                  });
                  close();
                  ui.toast(isEdit ? 'Paket diperbarui.' : 'Paket ditambahkan.', 'success');
                  ctx.refresh();
                } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 5500); }
              };
            }
          });
        }

        function openSlot(s) {
          var isEdit = !!s;
          var demoSlot = isEdit && /demo/i.test(String(s.paketNama || ''));
          var inUse = !!s && s.status === 'terisi';
          var pkgOptions = packages.filter(function (p) { return p.aktif || (s && p.id === s.paketId); });
          var subtitle = inUse
            ? 'Jadwal sedang dipakai ' + s.anakNama + '. Jika pengajar diganti, laporan harian dan rapor LPMB dilanjutkan oleh pengajar baru dan orang tua mendapat informasi.'
            : '';
          ui.modal({
            title: isEdit ? 'Edit jadwal' : 'Tambah jadwal',
            subtitle: subtitle,
            size: 'md',
            body: '<form id="slotForm"><div class="form-grid">' +
              '<div class="field"><label>Paket <span class="req">*</span></label><select class="select" name="paketId"' + (demoSlot || inUse ? ' disabled' : '') + '>' + S.options(pkgOptions, s ? s.paketId : '', 'Pilih paket') + '</select>' +
              (demoSlot ? '<div class="hint">Jenis paket demo tidak dapat diganti. Pengajar, hari, jam, dan kuota tetap dapat diubah.</div>'
                : (inUse ? '<div class="hint">Paket tidak dapat diganti karena jadwal sedang dipakai siswa.</div>' : '')) + '</div>' +
              '<div class="field"><label>Pengajar <span class="req">*</span></label><select class="select" name="pengajarId">' + S.options(teachers, s ? s.pengajarId : '', 'Pilih pengajar') + '</select>' +
              (inUse ? '<div class="hint">Mengganti pengajar memindahkan data anak dan laporan ke pengajar baru.</div>' : '') + '</div>' +
              '<div class="form-grid two">' +
                '<div class="field"><label>Hari <span class="req">*</span></label><select class="select" name="hari">' + S.options(C.HARI.map(function (h) { return { value: h, label: h }; }), s ? s.hari : 'Senin') + '</select></div>' +
                '<div class="field"><label>Kuota</label><input class="input" type="number" min="1" max="10" name="kuota" value="' + ui.attr(s ? s.kuota : 1) + '" /></div>' +
              '</div>' +
              '<div class="form-grid two">' +
                '<div class="field"><label>Jam mulai <span class="req">*</span></label><select class="select" name="jamMulai">' + S.time24Options(s ? s.jamMulai : '15:00') + '</select></div>' +
                '<div class="field"><label>Jam selesai <span class="req">*</span></label><select class="select" name="jamSelesai">' + S.time24Options(s ? s.jamSelesai : '16:30') + '</select></div>' +
              '</div>' +
              '<div class="field"><label>Status</label><select class="select" name="status"' + (inUse ? ' disabled' : '') + '><option value="tersedia"' + (!s || s.status !== 'nonaktif' ? ' selected' : '') + '>Tersedia</option><option value="nonaktif"' + (s && s.status === 'nonaktif' ? ' selected' : '') + '>Nonaktif</option></select>' +
              (inUse ? '<div class="hint">Status terisi mengikuti siswa yang terdaftar.</div>' : '') + '</div>' +
            '</div></form>',
            footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="button" class="btn btn-primary" id="slotSave">Simpan jadwal</button>',
            onMount: function (el, close) {
              el.querySelector('[data-close]').onclick = close;
              var form = el.querySelector('#slotForm');
              el.querySelector('#slotSave').onclick = async function () {
                var d = ui.serialize(form);
                var paketId = d.paketId || (s ? s.paketId : '');
                var pengajarId = d.pengajarId || (s ? s.pengajarId : '');
                var hari = d.hari || (s ? s.hari : '');
                var jamMulai = d.jamMulai || (s ? s.jamMulai : '');
                var jamSelesai = d.jamSelesai || (s ? s.jamSelesai : '');
                var kuota = d.kuota || (s ? s.kuota : 1);
                if (!paketId || !pengajarId) { ui.toast('Pilih paket dan pengajar.', 'error'); return; }
                if (!jamMulai || !jamSelesai) { ui.toast('Lengkapi jam mulai dan selesai.', 'error'); return; }
                if (jamMulai >= jamSelesai) { ui.fieldError(form, 'jamSelesai', 'Jam selesai harus lebih besar dari jam mulai.'); return; }
                var btn = this;
                ui.busy(btn, true, 'Menyimpan…');
                try {
                  await call('jadwal.save', {
                    id: isEdit ? s.id : '', paketId: paketId, pengajarId: pengajarId,
                    hari: hari, jamMulai: jamMulai, jamSelesai: jamSelesai, kuota: kuota,
                    status: inUse ? 'tersedia' : (d.status || 'tersedia')
                  });
                  close();
                  if (isEdit && inUse && String(pengajarId) !== String(s.pengajarId)) {
                    ui.toast('Jadwal diperbarui. Data anak dipindahkan ke pengajar baru.', 'success', 5500);
                  } else {
                    ui.toast(isEdit ? 'Jadwal diperbarui.' : 'Jadwal ditambahkan.', 'success');
                  }
                  ctx.refresh();
                } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 5500); }
              };
            }
          });
        }

        function openMove(s) {
          var dayOrder = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
          var targets = slots.filter(function (t) {
            return t.id !== s.id && t.paketId === s.paketId && !slotOccupied(t) && t.status !== 'nonaktif' && !t.bentrok;
          }).sort(function (a, b) {
            var da = dayOrder.indexOf(a.hari), db = dayOrder.indexOf(b.hari);
            if (da !== db) return (da < 0 ? 99 : da) - (db < 0 ? 99 : db);
            return String(a.jamMulai).localeCompare(String(b.jamMulai));
          });
          var optionsHtml = '<option value="">Pilih jadwal tujuan</option>' + targets.map(function (t) {
            return '<option value="' + ui.attr(t.id) + '">' + ui.esc(t.hari + ' · ' + t.jamMulai + '–' + t.jamSelesai + ' · ' + t.pengajarNama) + '</option>';
          }).join('');
          ui.modal({
            title: 'Pindahkan siswa',
            subtitle: s.anakNama + ' · ' + s.hari + ' ' + s.jamMulai + '–' + s.jamSelesai + ' (' + s.paketNama + ')',
            size: 'md',
            body: '<div class="form-grid">' +
              '<div class="alert alert-info">' + ui.icon('info', 16) +
                '<span><b>Jadwal lama tidak dihapus.</b> Slot ' + ui.esc(s.hari + ' ' + s.jamMulai + '–' + s.jamSelesai) +
                ' kembali berstatus Tersedia dan riwayat absensi serta laporan tetap tersimpan.</span></div>' +
              (targets.length
                ? '<div class="field"><label>Jadwal tujuan <span class="req">*</span></label><select class="select" id="moveTarget">' + optionsHtml + '</select>' +
                  '<div class="hint">Hanya jadwal kosong dengan paket ' + ui.esc(s.paketNama) + ' yang ditampilkan. Bila pengajar berbeda, sesi lain anak ini ikut pindah ke pengajar baru.</div></div>'
                : '<div class="alert alert-warning">' + ui.icon('alert', 16) +
                  '<span>Belum ada jadwal kosong pada paket ini. Tambahkan jadwal baru melalui tombol <b>Tambah jadwal</b> terlebih dahulu.</span></div>') +
            '</div>',
            footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button>' +
              (targets.length ? '<button type="button" class="btn btn-primary" id="moveSave">Pindahkan</button>' : ''),
            onMount: function (el, close) {
              el.querySelector('[data-close]').onclick = close;
              var btn = el.querySelector('#moveSave');
              if (!btn) return;
              btn.onclick = async function () {
                var targetId = el.querySelector('#moveTarget').value;
                if (!targetId) { ui.toast('Pilih jadwal tujuan.', 'error'); return; }
                ui.busy(btn, true, 'Memindahkan…');
                try {
                  var res = await call('jadwal.move', { id: s.id, targetId: targetId });
                  close();
                  ui.toast('Siswa dipindahkan ke ' + res.ke + (res.pengajarBaru ? ' bersama ' + res.pengajarBaru : '') +
                    '. Jadwal lama tetap tersedia.', 'success', 6000);
                  ctx.refresh();
                } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 6000); }
              };
            }
          });
        }
      }
    };
  };

  /* =====================================================
     LAPORAN HARIAN (ADMIN)
     ===================================================== */
  function adminDayNameOfIso(iso) {
    var parts = String(iso || '').split('-');
    if (parts.length !== 3) return '';
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return C.HARI[d.getDay()] || '';
  }
  function adminSlotsOnDay(s, dayName) {
    var list = s && Array.isArray(s.slots) ? s.slots.filter(function (sl) { return sl.hari === dayName; }) : [];
    if (!list.length && s && s.hari === dayName && (s.jamMulai || s.jamSelesai)) {
      list = [{ slotId: s.slotId || '', hari: s.hari, jamMulai: s.jamMulai || '', jamSelesai: s.jamSelesai || '' }];
    }
    return list;
  }

  V.harian = async function (ctx) {
    var results = await Promise.all([call('harian.list'), call('guru.list')]);
    var data = results[0];
    var teacherList = results[1].teachers || [];
    var teacherMap = {};
    teacherList.forEach(function (t) { teacherMap[String(t.id)] = t; });
    var teacherOptions = teacherList.map(function (t) {
      return { id: t.id, label: t.nama + (String(t.status) === 'nonaktif' ? ' (nonaktif)' : '') };
    });
    var reports = data.reports || [];
    var attendance = [];
    var today = todayIso();

    function periodList() {
      return Object.keys(reports.reduce(function (acc, r) { acc[String(r.tanggal).slice(0, 7)] = 1; return acc; }, {})).sort().reverse();
    }
    function periodSelectHtml(selected) {
      return '<option value="">Semua periode</option>' + periodList().map(function (p) {
        return '<option value="' + ui.attr(p) + '"' + (p === selected ? ' selected' : '') + '>' + ui.esc(ui.periodeLabel(p)) + '</option>';
      }).join('');
    }
    function studentByIdEnrollment(list, eid) {
      return list.filter(function (s) { return String(s.enrollmentId) === String(eid); })[0] || null;
    }
    var initialPeriod = periodList().indexOf(ui.periodeNow()) !== -1 ? ui.periodeNow() : '';

    var html = ui.pageHead({
      eyebrow: 'Pembelajaran',
      title: 'Laporan harian',
      subtitle: 'Pantau materi, capaian belajar, foto, video, dan paraf pengajar setiap sesi. Admin dapat menambah laporan untuk sesi yang sudah diabsen pengajar.',
      actions: '<button type="button" class="btn btn-primary" id="newReport">' + ui.icon('plus', 15) + ' Tambah laporan</button>' +
        '<a class="btn btn-outline" href="#/admin/lpmb" data-route>' + ui.icon('fileCheck', 15) + ' Rapor LPMB</a>'
    });
    html += ui.card({
      body: '<div class="data-toolbar"><div class="filter-row">' +
          '<select class="select" id="dailyPeriod">' + periodSelectHtml(initialPeriod) + '</select>' +
          '<select class="select" id="dailyChild"><option value="">Semua anak</option>' + S.options(data.filters.children, '') + '</select>' +
        '</div><div class="search-box">' + ui.icon('search', 15) + '<input class="input" id="dailySearch" placeholder="Cari anak, pengajar, materi…" /></div></div>' +
        '<div id="dailyGrid"></div>'
    });

    return {
      html: html,
      mount: function (root) {
        var grid = root.querySelector('#dailyGrid');
        var periodSel = root.querySelector('#dailyPeriod');
        var childSel = root.querySelector('#dailyChild');
        var search = root.querySelector('#dailySearch');
        var studentCache = {};

        function loadStudents(tid) {
          if (!tid) return Promise.resolve([]);
          if (studentCache[tid]) return Promise.resolve(studentCache[tid]);
          return call('guru.students', { teacherId: tid }).then(function (r) {
            studentCache[tid] = r.students || [];
            if (r.teacher) teacherMap[String(tid)] = Object.assign({}, teacherMap[String(tid)] || {}, r.teacher);
            return studentCache[tid];
          });
        }

        var attendancePromise = null;
        function loadAttendance() {
          if (attendancePromise) return attendancePromise;
          var p = call('absensi.list').then(function (attRes) {
            attendance = attRes.attendance || [];
            return attendance;
          });
          attendancePromise = p.catch(function (err) {
            attendancePromise = null;
            throw err;
          });
          return attendancePromise;
        }

        function refreshPeriods(preferred) {
          var current = periodSel.value;
          var next = preferred != null ? preferred : current;
          var list = periodList();
          if (next && list.indexOf(next) === -1) next = '';
          periodSel.innerHTML = periodSelectHtml(next);
          periodSel.value = next;
        }

        function draw() {
          var p = periodSel.value, c = childSel.value, q = String(search.value || '').toLowerCase();
          var list = reports.filter(function (r) {
            if (p && String(r.tanggal).slice(0, 7) !== p) return false;
            if (c && String(r.anakId) !== c) return false;
            if (q && [r.anakNama, r.pengajarNama, r.materi, r.capaian, r.ortuNama].join(' ').toLowerCase().indexOf(q) === -1) return false;
            return true;
          });
          if (!list.length) {
            grid.innerHTML = '<div class="card"><div class="card-body">' + ui.empty('clipboard', 'Belum ada laporan', 'Laporan akan tampil setelah pengajar atau admin mengisi aktivitas belajar.') + '</div></div>';
            return;
          }
          grid.innerHTML = '<div class="grid grid-2">' + list.map(function (r) {
            return S.reportCard(r, {
              showChild: true,
              action: '<button type="button" class="btn btn-outline btn-sm" data-edit-report="' + ui.attr(r.id) + '">' + ui.icon('pencil', 13) + ' Edit</button>'
            });
          }).join('') + '</div>';
          S.bindMedia(grid);
        }

        async function reloadReports(preferredPeriod) {
          var lr = await call('harian.list');
          reports = lr.reports || [];
          refreshPeriods(preferredPeriod);
          draw();
        }

        periodSel.onchange = draw;
        childSel.onchange = draw;
        search.addEventListener('input', ui.debounce(draw, 180));
        root.querySelector('#newReport').onclick = openPicker;
        root.addEventListener('click', function (e) {
          var edit = e.target.closest('[data-edit-report]');
          if (edit) editReport(edit);
        });
        draw();

        var prefetchTeacher = teacherList.filter(function (t) { return String(t.status) !== 'nonaktif'; })[0] || teacherList[0];
        if (prefetchTeacher) loadStudents(String(prefetchTeacher.id)).catch(function () {});
        loadAttendance().catch(function () {});

        function openPicker() {
          if (!teacherList.length) { ui.toast('Belum ada data pengajar.', 'info'); return; }
          var activeTeacher = teacherList.filter(function (t) { return String(t.status) !== 'nonaktif'; })[0] || teacherList[0];
          var defaultTid = String(activeTeacher.id);
          ui.modal({
            title: 'Tambah laporan harian',
            subtitle: 'Pilih pengajar dan tanggal, lalu pilih sesi yang sudah diabsen hadir oleh pengajar.',
            size: 'lg',
            body: '<div class="form-grid">' +
              '<div class="form-grid two">' +
                '<div class="field"><label>Pengajar <span class="req">*</span></label><select class="select" id="pickTeacher">' + S.options(teacherOptions, defaultTid) + '</select></div>' +
                '<div class="field"><label>Tanggal laporan <span class="req">*</span></label><input class="input" type="date" id="pickDate" max="' + ui.attr(today) + '" value="' + ui.attr(today) + '" /></div>' +
              '</div>' +
              '<div class="field"><label>Sesi siswa</label><div id="pickSessions" class="stack-sm"></div></div>' +
              '<div class="hint">Laporan baru hanya dapat ditambahkan jika pengajar sudah mengisi absensi hadir pada sesi tersebut. Laporan yang sudah ada tetap dapat dibuka dan diperbarui.</div>' +
            '</div>',
            footer: '<button type="button" class="btn btn-ghost" data-close>Tutup</button>',
            onMount: function (el, close) {
              var teacherSel = el.querySelector('#pickTeacher');
              var dateInput = el.querySelector('#pickDate');
              var box = el.querySelector('#pickSessions');
              var selectedTid = defaultTid;
              var selectedDate = today;
              var loaded = [];
              var seq = 0;

              function findReport(s, sl, index) {
                var recs = reports.filter(function (r) {
                  return String(r.enrollmentId) === String(s.enrollmentId) && String(r.tanggal).slice(0, 10) === selectedDate;
                });
                return recs.filter(function (r) {
                  var sid = String(r.slotId || '');
                  return sid ? sid === String(sl.slotId || '') : index === 0;
                })[0] || null;
              }
              function findAttendance(s, sl, index) {
                var recs = attendance.filter(function (a) {
                  if (String(a.enrollmentId) !== String(s.enrollmentId)) return false;
                  if (String(a.tanggal).slice(0, 10) !== selectedDate) return false;
                  var sid = String(a.slotId || '');
                  return sid ? sid === String(sl.slotId || '') : index === 0;
                });
                var hadir = recs.filter(function (a) { return String(a.status) === 'hadir'; })[0] || null;
                return { hadir: hadir, rec: hadir || recs[0] || null };
              }
              function sessionsForPicker() {
                var dayName = adminDayNameOfIso(selectedDate);
                var list = [];
                loaded.forEach(function (s) {
                  adminSlotsOnDay(s, dayName).forEach(function (sl, i) {
                    var att = findAttendance(s, sl, i);
                    list.push({ s: s, slot: sl, rep: findReport(s, sl, i), att: att.rec, hadir: !!att.hadir });
                  });
                });
                return list;
              }
              function drawSessions() {
                if (!loaded.length) {
                  box.innerHTML = ui.empty('users', 'Belum ada siswa', 'Pengajar ini belum memiliki siswa bimbingan.');
                  return;
                }
                var dayName = adminDayNameOfIso(selectedDate);
                var list = sessionsForPicker();
                if (!list.length) {
                  box.innerHTML = ui.empty('calendar', 'Tidak ada sesi jadwal', 'Tidak ada sesi jadwal pada ' + dayName + '. Pilih tanggal lain untuk mengisi laporan.');
                  return;
                }
                box.innerHTML = list.map(function (item) {
                  var s = item.s, sl = item.slot, r = item.rep;
                  var times = sl.jamMulai + '–' + sl.jamSelesai;
                  var canFill = !!r || item.hadir;
                  var attLabel = item.att ? (({ hadir: 'hadir', izin: 'izin', sakit: 'sakit', alpha: 'tanpa keterangan' })[String(item.att.status)] || String(item.att.status)) : '';
                  var meta = (sl.hari || dayName) + ', ' + times + (s.paketNama ? ' · ' + s.paketNama : '') +
                    (r ? ' · sudah diisi' : (item.hadir ? ' · sudah absensi' : (item.att ? ' · absensi ' + attLabel : ' · belum absensi')));
                  var badge = r ? ui.badge('Sudah diisi', 'green')
                    : (item.hadir ? ui.badge('Sudah absensi', 'teal')
                    : (item.att ? ui.statusBadge(item.att.status) : ui.badge('Belum absensi', 'gray')));
                  return '<button type="button" class="list-row" data-pick="' + ui.attr(s.enrollmentId) + '" data-pick-slot="' + ui.attr(sl.slotId || '') + '"' +
                    (canFill ? '' : ' disabled title="Pengajar belum mengisi absensi hadir untuk sesi ini."') +
                    ' style="width:100%;background:none;border:0;text-align:left;cursor:' + (canFill ? 'pointer' : 'not-allowed') + ';opacity:' + (canFill ? '1' : '.62') + '">' +
                    S.photo(s.fotoUrl, s.nama, 'sm') + '<div class="list-main"><b>' + ui.esc(s.nama) + '</b><span>' + ui.esc(meta) + '</span></div>' +
                    '<div class="list-end">' + badge + (canFill ? ui.icon('chevronRight', 16) : '') + '</div></button>';
                }).join('');
              }
              async function loadForTeacher() {
                var mySeq = ++seq;
                loaded = [];
                box.innerHTML = '<div class="small text-muted">Memuat data siswa…</div>';
                try {
                  var results = await Promise.all([loadStudents(selectedTid), loadAttendance()]);
                  if (mySeq !== seq) return;
                  loaded = results[0];
                  drawSessions();
                } catch (err) {
                  if (mySeq !== seq) return;
                  box.innerHTML = ui.empty('users', 'Gagal memuat data', err.message || 'Coba lagi.');
                }
              }

              teacherSel.onchange = function () {
                selectedTid = teacherSel.value;
                loadForTeacher();
              };
              dateInput.onchange = function () {
                selectedDate = dateInput.value && dateInput.value <= today ? dateInput.value : today;
                dateInput.value = selectedDate;
                drawSessions();
              };
              el.addEventListener('click', function (ev) {
                var b = ev.target.closest('[data-pick]');
                if (!b || b.disabled) return;
                var eid = b.getAttribute('data-pick');
                var sid = b.getAttribute('data-pick-slot') || '';
                var pick = sessionsForPicker().filter(function (x) {
                  return String(x.s.enrollmentId) === String(eid) && String(x.slot.slotId || '') === sid;
                })[0];
                if (!pick) return;
                if (!pick.rep && !pick.hadir) {
                  ui.toast('Pengajar belum mengisi absensi hadir untuk sesi ini.', 'info');
                  return;
                }
                close();
                openReport(pick.s, pick.slot, pick.rep, teacherMap[String(selectedTid)] || null, selectedDate);
              });
              el.querySelector('[data-close]').onclick = close;
              loadForTeacher();
            }
          });
        }

        async function editReport(btn) {
          var rec = reports.filter(function (x) { return String(x.id) === btn.getAttribute('data-edit-report'); })[0];
          if (!rec) { ui.toast('Laporan tidak ditemukan.', 'error'); return; }
          var tid = String(rec.pengajarId || '');
          var teacher = teacherMap[tid] || { id: tid, nama: rec.pengajarNama || '', ttdUrl: '' };
          btn.disabled = true;
          try {
            var list = tid ? await loadStudents(tid) : [];
            var st = studentByIdEnrollment(list, rec.enrollmentId);
            if (!st) {
              st = {
                enrollmentId: rec.enrollmentId, id: rec.anakId, pengajarId: tid, nama: rec.anakNama || 'Siswa',
                paketNama: rec.paketNama || '', jadwalTeks: rec.jadwalTeks || '', slots: []
              };
            }
            var esl = rec.slotId ? ((st.slots || []).filter(function (x) { return String(x.slotId) === String(rec.slotId); })[0] || null) : null;
            btn.disabled = false;
            openReport(st, esl, rec, teacher, String(rec.tanggal || today).slice(0, 10));
          } catch (err) {
            btn.disabled = false;
            ui.toast(err.message, 'error', 6000);
          }
        }

        function openReport(s, slot, existing, teacher, baseDate) {
          teacher = teacher || teacherMap[String(existing ? existing.pengajarId : s.pengajarId)] || {};
          var teacherTtd = teacher.ttdUrl || '';
          var baseTanggal = existing ? String(existing.tanggal || today).slice(0, 10) : (baseDate || today);
          var teacherId = existing ? existing.pengajarId : (s.pengajarId || teacher.id || '');
          var sesiTeks = slot ? (slot.hari + ', ' + slot.jamMulai + '–' + slot.jamSelesai) : ((existing && existing.jadwalTeks) || s.jadwalTeks || 'Jadwal belum diatur');
          ui.modal({
            title: existing ? 'Perbarui laporan harian' : 'Input laporan harian',
            subtitle: s.nama + (teacher.nama ? ' · ' + teacher.nama : '') + ' · ' + sesiTeks,
            size: 'xl',
            body: '<form id="dailyForm"><div class="form-grid">' +
              '<div class="form-grid two">' +
                '<div class="field"><label>Tanggal <span class="req">*</span></label><input class="input" type="date" id="dailyTanggal" name="tanggal" max="' + ui.attr(today) + '" value="' + ui.attr(baseTanggal) + '" title="Tanggal laporan dapat diubah admin" /></div>' +
                '<div class="field"><label>Anak</label><input class="input" value="' + ui.attr(s.nama + ' · ' + (s.paketNama || '')) + '" disabled /></div>' +
              '</div>' +
              '<div class="field"><label>Jadwal sesi</label><select class="select" id="dailySlot" name="slotId"></select><div class="hint">Pilihan jadwal mengikuti hari pada tanggal laporan.</div></div>' +
              '<div class="field"><label>Materi pembelajaran <span class="req">*</span></label><textarea class="textarea" name="materi" placeholder="Contoh: Membaca suku kata ba-bi-bu, berhitung penjumlahan 1–10.">' + ui.esc(existing ? existing.materi : '') + '</textarea></div>' +
              '<div class="field"><label>Capaian belajar <span class="req">*</span></label><textarea class="textarea" name="capaian" placeholder="Jelaskan perkembangan dan capaian anak pada sesi ini.">' + ui.esc(existing ? existing.capaian : '') + '</textarea></div>' +
              '<div class="field"><label>Catatan tambahan</label><textarea class="textarea" name="catatan" placeholder="Catatan untuk orang tua (opsional).">' + ui.esc(existing ? existing.catatan : '') + '</textarea></div>' +
              '<div class="form-section"><div class="form-section-title">' + ui.icon('image', 14) + ' Foto kegiatan (maks 3)</div><div class="grid grid-3">' +
                S.uploadTile('dailyPhoto1', { existing: existing && existing.fotoUrls ? existing.fotoUrls[0] : '', icon: 'camera', title: 'Foto 1', hint: 'Galeri atau kamera, otomatis dikompres' }) +
                S.uploadTile('dailyPhoto2', { existing: existing && existing.fotoUrls ? existing.fotoUrls[1] : '', icon: 'camera', title: 'Foto 2', hint: 'Galeri atau kamera, otomatis dikompres' }) +
                S.uploadTile('dailyPhoto3', { existing: existing && existing.fotoUrls ? existing.fotoUrls[2] : '', icon: 'camera', title: 'Foto 3', hint: 'Galeri atau kamera, otomatis dikompres' }) +
              '</div></div>' +
              '<div class="form-section"><div class="form-section-title">' + ui.icon('video', 14) + ' Video kegiatan (maks 1)</div><div class="grid grid-2">' +
                S.uploadTile('dailyVideo1', { existing: existing && existing.videoUrls ? existing.videoUrls[0] : '', video: true, title: 'Video kegiatan', hint: 'Klip pendek, maks 8 MB' }) +
              '</div><div class="hint">Video maksimal 8 MB per laporan (±30 detik).</div></div>' +
              S.signaturePanel('dailyParaf', existing ? existing.parafUrl : teacherTtd, 'Paraf digital pengajar') +
            '</div></form>',
            footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="button" class="btn btn-primary" id="dailySave">' + ui.icon('check', 15) + ' Simpan laporan</button>',
            onMount: function (el, close) {
              el.querySelector('[data-close]').onclick = close;
              var form = el.querySelector('#dailyForm');
              var tanggalInput = el.querySelector('#dailyTanggal');
              var slotSel = el.querySelector('#dailySlot');
              var pad = ui.signaturePad(el.querySelector('#dailyParaf'));
              function refreshSlots(preferred) {
                var iso = String(tanggalInput.value || baseTanggal || today);
                var dn = adminDayNameOfIso(iso);
                var list = adminSlotsOnDay(s, dn);
                var current = preferred != null ? String(preferred) : String(slotSel.value || '');
                if (!list.length) {
                  if (existing && existing.slotId && iso === String(existing.tanggal || '').slice(0, 10)) {
                    var fbLabel = existing.jadwalTeks || (dn + ' (jadwal laporan)');
                    slotSel.innerHTML = '<option value="' + ui.attr(existing.slotId) + '">' + ui.esc(fbLabel) + '</option>';
                  } else {
                    slotSel.innerHTML = '<option value="">Tanpa jadwal sesi</option>';
                  }
                  slotSel.disabled = true;
                  slotSel.value = slotSel.options[0] ? slotSel.options[0].value : '';
                  return;
                }
                slotSel.innerHTML = list.map(function (sl) {
                  return '<option value="' + ui.attr(sl.slotId) + '">' + ui.esc(sl.hari + ', ' + sl.jamMulai + '–' + sl.jamSelesai) + '</option>';
                }).join('');
                var values = list.map(function (sl) { return String(sl.slotId || ''); });
                var wanted = current && values.indexOf(String(current)) !== -1 ? String(current) : '';
                if (!wanted && existing && existing.slotId && iso === String(existing.tanggal || '').slice(0, 10) && values.indexOf(String(existing.slotId)) !== -1) {
                  wanted = String(existing.slotId);
                }
                if (!wanted && slot && slot.slotId && values.indexOf(String(slot.slotId)) !== -1) wanted = String(slot.slotId);
                if (!wanted) wanted = values[0];
                slotSel.value = wanted;
                slotSel.disabled = list.length <= 1;
              }
              refreshSlots(existing ? existing.slotId : (slot ? slot.slotId : ''));
              tanggalInput.addEventListener('change', function () { refreshSlots(''); });
              el.querySelector('#dailySave').onclick = async function () {
                var btn = this;
                var d = ui.serialize(form);
                if (!d.tanggal) { ui.fieldError(form, 'tanggal', 'Tanggal laporan wajib diisi.'); return; }
                if (d.tanggal > today) { ui.fieldError(form, 'tanggal', 'Tanggal laporan tidak boleh di masa depan.'); return; }
                if (!d.materi || d.materi.length < 2) { ui.fieldError(form, 'materi', 'Materi pembelajaran wajib diisi.'); return; }
                if (!d.capaian || d.capaian.length < 2) { ui.fieldError(form, 'capaian', 'Capaian belajar wajib diisi.'); return; }
                ui.busy(btn, true, 'Menyimpan…');
                try {
                  var foto = [];
                  for (var i = 1; i <= 3; i++) {
                    var f = await S.uploadValue('dailyPhoto' + i, existing && existing.fotoUrls ? existing.fotoUrls[i - 1] : '');
                    if (f) foto.push(f);
                  }
                  var video = [];
                  for (var j = 1; j <= 1; j++) {
                    var v = await S.uploadValue('dailyVideo' + j, existing && existing.videoUrls ? existing.videoUrls[j - 1] : '');
                    if (v) video.push(v);
                  }
                  var paraf = pad.isEmpty() ? (existing ? existing.parafUrl : teacherTtd) : pad.toDataURL();
                  await call('harian.save', {
                    id: existing ? existing.id : '',
                    enrollmentId: s.enrollmentId,
                    pengajarId: teacherId,
                    slotId: slotSel.value || '',
                    tanggal: d.tanggal || baseTanggal,
                    materi: d.materi, capaian: d.capaian,
                    catatan: d.catatan, foto: foto, video: video, paraf: paraf
                  });
                  close();
                  ui.toast('Laporan ' + s.nama + ' disimpan.', 'success');
                  await reloadReports(String(d.tanggal || baseTanggal).slice(0, 7));
                } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 6000); }
              };
            }
          });
        }
      }
    };
  };

  /* =====================================================
     LAPORAN LPMB (ADMIN)
     ===================================================== */
  V.lpmb = async function (ctx) {
    var data = await call('lpmb.list');
    var rows = data.lpmb || [];
    var html = ui.pageHead({
      eyebrow: 'Pembelajaran',
      title: 'Laporan hasil LPMB',
      subtitle: 'Tinjau rapor perkembangan anak, lalu setujui dengan tanda tangan admin.',
      actions: '<a class="btn btn-outline" href="#/admin/harian" data-route>' + ui.icon('clipboard', 15) + ' Laporan harian</a>'
    });
    if (!ctx.user.ttdUrl) {
      html += '<div class="alert alert-warning mb-16">' + ui.icon('pencil', 16) + '<span>Tanda tangan admin belum diunggah. Persetujuan memakai tanda tangan pada <a class="bold" href="#/admin/pengaturan" data-route>Pengaturan</a> bila tersedia.</span></div>';
    }
    html += ui.card({
      body: '<div class="tabs" id="lpmbTabs">' +
          '<button type="button" class="tab active" data-lpmb-status="">Semua <span class="tab-count">' + rows.length + '</span></button>' +
          '<button type="button" class="tab" data-lpmb-status="menunggu_acc">Menunggu ACC <span class="tab-count">' + data.pending + '</span></button>' +
          '<button type="button" class="tab" data-lpmb-status="disetujui">Disetujui</button>' +
          '<button type="button" class="tab" data-lpmb-status="ditolak">Ditolak</button>' +
        '</div><div class="table-wrap"><table class="data-table lpmb-table"><thead><tr><th>Anak</th><th>Periode</th><th>Pengajar</th><th>Rata-rata</th><th>Status</th><th></th></tr></thead><tbody id="lpmbRows"></tbody></table></div>'
    });

    return {
      html: html,
      mount: function (root) {
        var current = '';
        var body = root.querySelector('#lpmbRows');
        function draw() {
          var list = rows.filter(function (r) { return !current || r.status === current; });
          if (!list.length) { body.innerHTML = S.emptyRow(6, 'Belum ada rapor untuk status ini.'); return; }
          body.innerHTML = list.map(function (r) {
            var avg = S.avgScore(r.nilai);
            var p = ui.predikat(avg);
            return '<tr><td><div class="person-cell">' + S.photo(r.anakFoto, r.anakNama, 'sm') + '<div class="pc-info"><b>' + ui.esc(r.anakNama) + '</b><span>' + ui.esc([r.kelas, r.sekolah].filter(Boolean).join(' · ')) + '</span>' +
              '<span class="cell-sub lpmb-mobile-meta">' + ui.esc(ui.periodeLabel(r.periode)) + ' · ' + ui.esc(ui.tanggal(r.tanggal, 'short')) + '</span>' +
              '<span class="lpmb-mobile-status">' + ui.statusBadge(r.status) + '</span></div></div></td>' +
              '<td><b class="cell-strong">' + ui.esc(ui.periodeLabel(r.periode)) + '</b><span class="cell-sub">' + ui.esc([r.paketNama, ui.tanggal(r.tanggal, 'short')].filter(Boolean).join(' · ')) + '</span></td>' +
              '<td>' + ui.esc(r.pengajarNama) + '</td>' +
              '<td class="num"><b>' + avg + '</b> ' + ui.badge(p.grade, p.tone) + '</td>' +
              '<td>' + ui.statusBadge(r.status) +
                (r.status === 'menunggu_acc' && r.biayaSelesai === false ? '<span class="cell-sub">Pembayaran belum lunas · sisa ' + ui.rupiah(r.biayaSisa) + '</span>' : '') + '</td>' +
              '<td><div class="cell-actions">' +
                '<button type="button" class="btn btn-outline btn-sm" data-lpmb-view="' + ui.attr(r.id) + '">Lihat</button>' +
                (r.status === 'menunggu_acc'
                  ? '<button type="button" class="btn btn-primary btn-sm" data-lpmb-acc="' + ui.attr(r.id) + '"' +
                    (r.biayaSelesai === false ? ' disabled title="Orang tua belum menyelesaikan pembayaran"' : '') + '>ACC</button>'
                  : '') +
              '</div></td></tr>';
          }).join('');
        }
        draw();
        root.querySelector('#lpmbTabs').addEventListener('click', function (e) {
          var b = e.target.closest('[data-lpmb-status]');
          if (!b) return;
          current = b.getAttribute('data-lpmb-status');
          Array.prototype.forEach.call(root.querySelectorAll('#lpmbTabs .tab'), function (t) { t.classList.remove('active'); });
          b.classList.add('active');
          draw();
        });
        root.addEventListener('click', function (e) {
          var v = e.target.closest('[data-lpmb-view]'), a = e.target.closest('[data-lpmb-acc]');
          var id = v ? v.getAttribute('data-lpmb-view') : (a ? a.getAttribute('data-lpmb-acc') : '');
          if (!id) return;
          var row = rows.filter(function (x) { return x.id === id; })[0];
          if (row) openDetail(row, !!a);
        });

        async function printRapor(r, btn) {
          ui.busy(btn, true, 'Menyiapkan…');
          try {
            var res = await Promise.all([
              call('harian.list', { anakId: r.anakId, periode: r.periode }),
              call('absensi.list', { anakId: r.anakId, periode: r.periode }),
              call('settings.get')
            ]);
            var reports = (res[0].reports || []).filter(function (d) {
              if (String(d.anakId) !== String(r.anakId)) return false;
              if (r.enrollmentId) return String(d.enrollmentId || '') === String(r.enrollmentId);
              return String(d.tanggal).slice(0, 7) === r.periode;
            });
            var att = (res[1].attendance || []).filter(function (a) {
              if (String(a.anakId) !== String(r.anakId)) return false;
              if (r.enrollmentId) return String(a.enrollmentId || '') === String(r.enrollmentId);
              return String(a.tanggal).slice(0, 7) === r.periode;
            });
            ui.printHTML(S.raporHTML(r, reports, att, res[2].bimbel || {}));
          } catch (err) { ui.toast(err.message, 'error', 6000); }
          ui.busy(btn, false);
        }

        function openDetail(r, focusApprove) {
          var avg = S.avgScore(r.nilai);
          var p = ui.predikat(avg);
          var canAcc = r.status === 'menunggu_acc';
          var paidOk = r.biayaSelesai !== false;
          var bodyHtml = '<div class="grid grid-2" style="gap:16px">' +
            '<div>' + '<div class="section-head-sm"><h3>Identitas</h3>' + ui.statusBadge(r.status) + '</div>' +
              '<div class="info-list">' + S.infoItem('Anak', r.anakNama) + S.infoItem('Kelas', r.kelas || '—') +
                S.infoItem('Periode', ui.periodeLabel(r.periode)) + S.infoItem('Paket', r.paketNama || '—') +
                S.infoItem('Pengajar', r.pengajarNama) +
                S.infoItem('Rata-rata', avg + ' (' + p.label + ')') + S.infoItem('Orang tua', r.ortuNama) +
              '</div></div>' +
            '<div><div class="section-head-sm"><h3>Nilai aspek</h3></div><div class="table-wrap"><table class="data-table"><tbody>' + S.lpmbScoreRows(r.nilai) + '</tbody></table></div></div>' +
          '</div>' +
          '<div class="form-section"><div class="form-section-title">' + ui.icon('file', 14) + ' Catatan perkembangan</div><div class="report-text">' + ui.esc(r.catatan || '—') + '</div></div>' +
          (r.rekomendasi ? '<div class="form-section"><div class="form-section-title">' + ui.icon('target', 14) + ' Rekomendasi</div><div class="report-text">' + ui.esc(r.rekomendasi) + '</div></div>' : '') +
          '<div class="grid grid-2 mt-16"><div class="sig-preview">' + (r.parafGuruUrl ? '<img src="' + ui.attr(r.parafGuruUrl) + '" alt="Paraf pengajar" />' : '<span class="sig-empty">Paraf pengajar belum ada</span>') + '</div>' +
            '<div class="sig-preview">' + (r.ttdAdminUrl ? '<img src="' + ui.attr(r.ttdAdminUrl) + '" alt="Tanda tangan admin" />' : '<span class="sig-empty">Belum disetujui admin</span>') + '</div></div>' +
          (canAcc ? '<div class="field mt-16"><label>Catatan admin (wajib untuk penolakan)</label><textarea class="textarea" id="lpmbNote" placeholder="Opsional untuk persetujuan, wajib diisi saat menolak.">' + ui.esc(r.catatanAdmin || '') + '</textarea></div>' : (r.catatanAdmin ? '<div class="note-box mt-16"><b>Catatan admin:</b> ' + ui.esc(r.catatanAdmin) + '</div>' : '')) +
          (canAcc && !paidOk ? '<div class="alert alert-warning mt-16">' + ui.icon('alert', 16) + '<span>Orang tua belum menyelesaikan pembayaran (sisa ' + ui.rupiah(r.biayaSisa || 0) + '). Verifikasi pembayaran di menu <b>Biaya Les</b> hingga lunas agar rapor dapat disetujui.</span></div>' : '') +
          (r.approvedAt && r.status === 'disetujui' ? '<div class="alert alert-success mt-16">' + ui.icon('checkCircle', 16) + '<span>Disetujui oleh ' + ui.esc(r.approvedBy || 'Admin') + ' pada ' + ui.esc(ui.tanggalWaktu(r.approvedAt)) + '.</span></div>' : '');

          ui.modal({
            title: 'Rapor ' + r.anakNama,
            subtitle: ui.periodeLabel(r.periode) + (r.paketNama ? ' · ' + r.paketNama : '') + ' · ' + r.pengajarNama,
            size: 'lg',
            body: bodyHtml,
            footer: '<button type="button" class="btn btn-ghost" data-close>Tutup</button>' +
              '<button type="button" class="btn btn-outline" id="lpmbPrint">' + ui.icon('printer', 15) + ' Cetak / PDF</button>' +
              (canAcc
                ? '<button type="button" class="btn btn-danger-soft" id="lpmbReject">Tolak</button><button type="button" class="btn btn-primary" id="lpmbApprove"' +
                  (paidOk ? '' : ' disabled title="Orang tua belum menyelesaikan pembayaran"') + '>' + ui.icon('check', 15) + ' Setujui & Tanda Tangan</button>'
                : ''),
            onMount: function (el, close) {
              Array.prototype.forEach.call(el.querySelectorAll('[data-close]'), function (b) { b.onclick = close; });
              el.querySelector('#lpmbPrint').onclick = function () { printRapor(r, this); };
              if (!canAcc) return;
              var noteEl = el.querySelector('#lpmbNote');
              el.querySelector('#lpmbApprove').onclick = async function () {
                var btn = this;
                ui.busy(btn, true, 'Menyetujui…');
                try {
                  await call('lpmb.approve', { id: r.id, action: 'approve', catatan: noteEl.value });
                  close();
                  ui.toast('Rapor disetujui dan ditandatangani.', 'success');
                  ctx.refresh();
                } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 5500); }
              };
              el.querySelector('#lpmbReject').onclick = async function () {
                if (!String(noteEl.value || '').trim()) { noteEl.focus(); ui.toast('Tuliskan alasan penolakan terlebih dahulu.', 'error'); return; }
                var btn = this;
                ui.busy(btn, true, 'Menolak…');
                try {
                  await call('lpmb.approve', { id: r.id, action: 'reject', catatan: noteEl.value });
                  close();
                  ui.toast('Rapor dikembalikan ke pengajar.', 'success');
                  ctx.refresh();
                } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 5500); }
              };
            }
          });
        }
      }
    };
  };

  /* =====================================================
     BIAYA LES
     ===================================================== */
  V.biaya = async function (ctx) {
    var periode = periodParam(ctx);
    var data = await call('biaya.list', { periode: periode });
    var state = { data: data, status: (ctx.params && ctx.params.status) || '', q: '' };

    var html = ui.pageHead({
      eyebrow: 'Keuangan',
      title: 'Laporan biaya les',
      subtitle: 'Kelola tagihan, verifikasi bukti pembayaran, dan kirim laporan ke WhatsApp orang tua.',
      actions: '<button type="button" class="btn btn-outline" id="billGenerate">' + ui.icon('refresh', 15) + ' Generate tagihan</button>' +
        '<button type="button" class="btn btn-primary" id="billCreate">' + ui.icon('plus', 15) + ' Buat tagihan</button>'
    });

    function statusOptions(selected) {
      return [
        { value: '', label: 'Semua status' }, { value: 'belum', label: 'Belum bayar' },
        { value: 'sebagian', label: 'Dibayar sebagian' },
        { value: 'menunggu_verifikasi', label: 'Menunggu verifikasi' },
        { value: 'lunas', label: 'Lunas' }, { value: 'ditolak', label: 'Ditolak' }
      ].map(function (o) { return '<option value="' + o.value + '"' + (selected === o.value ? ' selected' : '') + '>' + o.label + '</option>'; }).join('');
    }

    function areaHTML() {
      var d = state.data;
      var q = String(state.q || '').trim().toLowerCase();
      var rows = d.bills.filter(function (b) {
        if (state.status && b.status !== state.status) return false;
        if (q && [b.anakNama, b.ortuNama, b.ortuPhone, b.paketNama].join(' ').toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      var body = rows.length ? rows.map(function (b) {
        return '<tr>' +
          '<td><input type="checkbox" name="billCheck" value="' + ui.attr(b.id) + '" aria-label="Pilih ' + ui.esc(b.anakNama) + '" style="accent-color:var(--teal)"></td>' +
          '<td><div class="person-cell">' + S.photo(b.anakFoto, b.anakNama, 'sm') + '<div class="pc-info"><b>' + ui.esc(b.anakNama) + '</b><span>' + ui.esc(b.paketNama || '') + '</span></div></div></td>' +
          '<td><b class="cell-strong">' + ui.esc(b.ortuNama) + '</b><span class="cell-sub">' + ui.esc(b.ortuPhone || 'tanpa nomor') + '</span></td>' +
          '<td>' + ui.esc(ui.periodeLabel(b.periode)) + '<span class="cell-sub">Jatuh tempo ' + ui.esc(ui.tanggal(b.jatuhTempo, 'short')) + '</span></td>' +
          '<td class="num money">' + ui.rupiah(b.jumlah) + '</td>' +
          '<td class="num money">' + ui.rupiah(b.dibayar) + (b.sesiPaket ? '<span class="cell-sub">' + ui.rupiah(b.hargaPerSesi) + '/sesi</span>' : '') + '</td>' +
          '<td class="num money">' + ui.rupiah(b.sisa) + '</td>' +
          '<td>' + ui.statusBadge(b.status) + (b.payments && b.payments.length ? '<span class="cell-sub">' + b.payments.length + ' pembayaran</span>' : '') + '</td>' +
          '<td><div class="cell-actions">' +
            '<button type="button" class="icon-btn" data-bill-detail="' + ui.attr(b.id) + '" title="Rincian pembayaran">' + ui.icon('receipt', 15) + '</button>' +
            (b.buktiUrl ? '<button type="button" class="icon-btn" data-bill-proof="' + ui.attr(b.id) + '" title="Lihat bukti terbaru">' + ui.icon('image', 15) + '</button>' : '') +
            (b.status === 'menunggu_verifikasi' ? '<button type="button" class="btn btn-primary btn-sm" data-bill-verify="' + ui.attr(b.id) + '">Verifikasi</button>' : '') +
            (Number(b.sisa || 0) > 0 && b.status !== 'menunggu_verifikasi' ? '<button type="button" class="btn btn-outline btn-sm" data-bill-paid="' + ui.attr(b.id) + '">Tandai lunas</button>' : '') +
            '<button type="button" class="icon-btn" data-bill-edit="' + ui.attr(b.id) + '" title="Edit">' + ui.icon('pencil', 15) + '</button>' +
            '<button type="button" class="icon-btn" data-bill-wa="' + ui.attr(b.id) + '" title="Kirim WA">' + ui.icon('message', 15) + '</button>' +
          '</div></td></tr>';
      }).join('') : S.emptyRow(8, 'Tidak ada tagihan untuk filter ini.');

      return '<div class="stat-grid">' +
          ui.stat('receipt', 'Total tagihan', ui.rupiah(d.summary.total), { hint: d.summary.count + ' tagihan', tone: 'blue' }) +
          ui.stat('checkCircle', 'Sudah lunas', ui.rupiah(d.summary.paid), { hint: d.summary.paidCount + ' tagihan', tone: 'dark' }) +
          ui.stat('wallet', 'Belum terbayar', ui.rupiah(d.summary.outstanding), { hint: 'perlu ditindaklanjuti', tone: 'red' }) +
          ui.stat('clock', 'Periode', d.periode === 'semua' ? 'Semua' : ui.periodeLabel(d.periode), { hint: 'pilih periode di filter' }) +
        '</div>' +
        (!d.waConfigured ? '<div class="alert alert-warning mt-16">' + ui.icon('message', 16) + '<span>Fonnte belum terhubung. Aktifkan di <a class="bold" href="#/admin/pengaturan" data-route>Pengaturan</a> agar laporan terkirim otomatis.</span></div>' : '') +
        '<div class="card mt-16"><div class="card-body">' +
          '<div class="data-toolbar"><div class="filter-row">' +
            '<select class="select" id="billPeriod">' + d.periods.map(function (p) {
              return '<option value="' + ui.attr(p) + '"' + (d.periode === p ? ' selected' : '') + '>' + ui.esc(ui.periodeLabel(p)) + '</option>';
            }).join('') + '</select>' +
            '<select class="select" id="billStatus">' + statusOptions(state.status) + '</select>' +
          '</div><div class="row" style="gap:8px;flex-wrap:wrap">' +
            '<div class="search-box">' + ui.icon('search', 15) + '<input class="input" id="billSearch" value="' + ui.attr(state.q) + '" placeholder="Cari anak / orang tua…" /></div>' +
            '<button type="button" class="btn btn-sun btn-sm" id="billSendSelected">' + ui.icon('send', 14) + ' Kirim WA terpilih</button>' +
          '</div></div>' +
          '<div class="table-wrap"><table class="data-table bill-table"><thead><tr><th style="width:30px"><input type="checkbox" id="billCheckAll" aria-label="Pilih semua" style="accent-color:var(--teal)"></th><th>Anak</th><th>Orang tua</th><th>Periode</th><th class="num">Jumlah</th><th class="num">Dibayar</th><th class="num">Sisa</th><th>Status</th><th></th></tr></thead><tbody>' + body + '</tbody></table></div>' +
          '<div class="table-foot"><span id="billSelectedCount">0 tagihan dipilih</span><span>' + (d.waConfigured ? 'WhatsApp siap digunakan' : 'WhatsApp belum terhubung') + '</span></div>' +
        '</div></div>';
    }

    var area = '<div id="billArea">' + areaHTML() + '</div>';

    return {
      html: html + area,
      mount: function (root) {
        var areaEl = root.querySelector('#billArea');
        var applySearch = ui.debounce(function (value) {
          var next = String(value || '');
          if (state.q === next) return;
          state.q = next;
          draw();
        }, 200);
        function draw() {
          var active = document.activeElement;
          var caret = null;
          if (active && active.id === 'billSearch' && areaEl.contains(active)) {
            caret = { start: active.selectionStart, end: active.selectionEnd };
          }
          areaEl.innerHTML = areaHTML();
          if (caret) {
            var input = areaEl.querySelector('#billSearch');
            if (input) {
              input.focus();
              try { input.setSelectionRange(caret.start, caret.end); } catch (err) {}
            }
          }
        }
        function updateCount() {
          var n = areaEl.querySelectorAll('input[name="billCheck"]:checked').length;
          var el = areaEl.querySelector('#billSelectedCount');
          if (el) el.textContent = n + ' tagihan dipilih';
        }
        areaEl.addEventListener('input', function (e) {
          if (e.target && e.target.id === 'billSearch') applySearch(e.target.value);
        });
        areaEl.addEventListener('change', function (e) {
          var t = e.target;
          if (!t) return;
          if (t.id === 'billPeriod') {
            BMK.app.navigate('#/admin/biaya?periode=' + encodeURIComponent(t.value), true);
            return;
          }
          if (t.id === 'billStatus') { state.status = t.value; draw(); return; }
          if (t.id === 'billCheckAll') {
            Array.prototype.forEach.call(areaEl.querySelectorAll('input[name="billCheck"]'), function (c) { c.checked = t.checked; });
            updateCount();
            return;
          }
          if (t.name === 'billCheck') updateCount();
        });
        areaEl.addEventListener('click', function (e) {
          if (e.target.closest('#billSendSelected')) { sendSelected(); return; }
          var t = e.target.closest('[data-bill-verify],[data-bill-proof],[data-bill-detail],[data-bill-paid],[data-bill-edit],[data-bill-wa]');
          if (!t) return;
          var id = t.getAttribute('data-bill-verify') || t.getAttribute('data-bill-proof') || t.getAttribute('data-bill-detail') || t.getAttribute('data-bill-paid') || t.getAttribute('data-bill-edit') || t.getAttribute('data-bill-wa');
          var bill = state.data.bills.filter(function (b) { return b.id === id; })[0];
          if (!bill) return;
          if (t.hasAttribute('data-bill-proof')) { proofModal(bill); return; }
          if (t.hasAttribute('data-bill-detail')) { verifyModal(bill, false); return; }
          if (t.hasAttribute('data-bill-verify') || t.hasAttribute('data-bill-paid')) { verifyModal(bill, t.hasAttribute('data-bill-paid')); return; }
          if (t.hasAttribute('data-bill-edit')) { openBill(bill); return; }
          if (t.hasAttribute('data-bill-wa')) { sendBills([bill.id]); }
        });

        root.querySelector('#billCreate').onclick = function () { openBill(null); };
        root.querySelector('#billGenerate').onclick = function () {
          ui.confirm({
            title: 'Generate tagihan ' + ui.periodeLabel(periode) + '?',
            message: 'Tagihan dibuat untuk semua siswa dengan paket aktif yang belum memiliki tagihan pada periode ini.',
            confirmText: 'Generate'
          }).then(async function (yes) {
            if (!yes) return;
            try {
              var res = await call('biaya.generate', { periode: periode });
              ui.toast(res.created + ' tagihan dibuat, ' + res.skipped + ' dilewati.', 'success', 5000);
              ctx.refresh();
            } catch (err) { ui.toast(err.message, 'error', 5500); }
          });
        };

        function proofModal(bill) {
          ui.modal({
            title: 'Bukti pembayaran',
            subtitle: bill.anakNama + ' · ' + ui.periodeLabel(bill.periode),
            size: 'lg',
            body: '<div style="border-radius:12px;overflow:hidden;background:#0f1614"><img src="' + ui.attr(bill.buktiUrl) + '" alt="Bukti pembayaran" style="width:100%;max-height:66vh;object-fit:contain" /></div>' +
              '<div class="info-list mt-16">' + S.infoItem('Jumlah tagihan', ui.rupiah(bill.jumlah)) + S.infoItem('Sudah dibayar', ui.rupiah(bill.dibayar)) +
                S.infoItem('Sisa', ui.rupiah(bill.sisa)) + S.infoItem('Status', ui.statusBadge(bill.status), true) +
                S.infoItem('Tanggal bukti', ui.tanggal(bill.tanggalBayar)) + S.infoItem('Metode', bill.metode || '—') + '</div>',
            footer: '<button type="button" class="btn btn-primary" data-close>Tutup</button>',
            onMount: function (el, close) { el.querySelector('[data-close]').onclick = close; }
          });
        }

        function paymentRows(bill) {
          var list = bill.payments || [];
          if (!list.length) {
            return '<div class="note-box mt-12">Belum ada pembayaran cicilan tercatat. ' +
              (Number(bill.dibayar || 0) > 0 ? 'Total dibayar: <b>' + ui.rupiah(bill.dibayar) + '</b>.' : 'Orang tua dapat membayar bertahap sesuai sesi.') + '</div>';
          }
          return '<div class="payment-list mt-12">' + list.map(function (p) {
            var pending = p.status === 'menunggu_verifikasi';
            return '<div class="payment-row">' +
              '<button type="button" class="payment-proof" data-pay-proof="' + ui.attr(p.id) + '" title="Lihat bukti"' + (p.buktiUrl ? '' : ' disabled') + '>' +
                (p.buktiUrl ? '<img src="' + ui.attr(p.buktiUrl) + '" alt="Bukti pembayaran" />' : ui.icon('receipt', 18)) +
              '</button>' +
              '<div class="payment-info"><b>' + ui.rupiah(p.jumlah) + '</b>' +
                '<span>' + ui.esc(ui.tanggal(p.tanggalBayar || p.createdAt, 'short')) + ' · ' + ui.esc(p.metode || 'transfer') + '</span>' +
                (p.catatan ? '<span>' + ui.esc(p.catatan) + '</span>' : '') + '</div>' +
              '<div class="payment-side">' + ui.statusBadge(p.status) +
                (pending ? '<span class="row" style="gap:5px;flex-wrap:wrap">' +
                  '<button type="button" class="btn btn-primary btn-sm" data-pay-accept="' + ui.attr(p.id) + '">Terima</button>' +
                  '<button type="button" class="btn btn-danger-soft btn-sm" data-pay-reject="' + ui.attr(p.id) + '">Tolak</button></span>' : '') +
              '</div></div>';
          }).join('') + '</div>';
        }

        function paymentProofModal(p) {
          ui.modal({
            title: 'Bukti pembayaran',
            subtitle: ui.rupiah(p.jumlah) + ' · ' + ui.tanggal(p.tanggalBayar || p.createdAt),
            size: 'lg',
            body: '<div style="border-radius:12px;overflow:hidden;background:#0f1614"><img src="' + ui.attr(p.buktiUrl) + '" alt="Bukti pembayaran" style="width:100%;max-height:66vh;object-fit:contain" /></div>' +
              '<div class="info-list mt-16">' + S.infoItem('Nominal', ui.rupiah(p.jumlah)) + S.infoItem('Status', ui.statusBadge(p.status), true) +
                S.infoItem('Metode', p.metode || '—') + S.infoItem('Catatan', p.catatan || '—') + '</div>',
            footer: '<button type="button" class="btn btn-primary" data-close>Tutup</button>',
            onMount: function (el, close) { el.querySelector('[data-close]').onclick = close; }
          });
        }

        function verifyModal(bill, markPaid) {
          var pendingList = (bill.payments || []).filter(function (p) { return p.status === 'menunggu_verifikasi'; });
          var isPending = pendingList.length > 0;
          var footer = '<button type="button" class="btn btn-ghost" data-close>Batal</button>';
          if (!markPaid) {
            if (isPending) footer += '<button type="button" class="btn btn-danger-soft" id="verifyReject">Tolak semua</button>' +
              '<button type="button" class="btn btn-primary" id="verifyAccept">Terima semua</button>';
            if (Number(bill.sisa || 0) > 0) footer += '<button type="button" class="btn btn-outline" id="verifyMarkPaid">Tandai sisa lunas</button>';
          } else {
            footer += '<button type="button" class="btn btn-primary" id="verifyAccept">Tandai sisa lunas</button>';
          }
          ui.modal({
            title: markPaid ? 'Tandai sisa lunas' : (isPending ? 'Verifikasi pembayaran' : 'Rincian pembayaran'),
            subtitle: bill.anakNama + ' · ' + ui.periodeLabel(bill.periode),
            size: 'lg',
            body: '<div class="info-list">' + S.infoItem('Jumlah tagihan', ui.rupiah(bill.jumlah)) +
                S.infoItem('Sudah dibayar', ui.rupiah(bill.dibayar)) + S.infoItem('Sisa tagihan', ui.rupiah(bill.sisa)) +
                S.infoItem('Orang tua', bill.ortuNama) + S.infoItem('Jatuh tempo', ui.tanggal(bill.jatuhTempo)) +
                S.infoItem('Status', ui.statusBadge(bill.status), true) + '</div>' +
              (bill.sesiPaket ? '<div class="note-box mt-12">Paket ' + bill.sesiPaket + ' sesi · ' + ui.rupiah(bill.hargaPerSesi) + ' per sesi. Pembayaran boleh dicicil beberapa kali hingga lunas.</div>' : '') +
              '<div class="form-section-title mt-16">' + ui.icon('receipt', 14) + ' Riwayat pembayaran</div>' + paymentRows(bill) +
              '<div class="field mt-16"><label>Catatan / alasan penolakan</label><textarea class="textarea" id="verifyNote" placeholder="Wajib diisi bila pembayaran ditolak.">' + ui.esc(bill.catatan || '') + '</textarea></div>',
            footer: footer,
            onMount: function (el, close) {
              Array.prototype.forEach.call(el.querySelectorAll('[data-close]'), function (b) { b.onclick = close; });
              var note = el.querySelector('#verifyNote');
              function paymentById(id) { return (bill.payments || []).filter(function (p) { return p.id === id; })[0]; }
              el.addEventListener('click', function (ev) {
                var proof = ev.target.closest('[data-pay-proof]');
                if (proof) { var p = paymentById(proof.getAttribute('data-pay-proof')); if (p) paymentProofModal(p); return; }
                var acc = ev.target.closest('[data-pay-accept]');
                if (acc) { verifyOne(acc.getAttribute('data-pay-accept'), 'terima', acc); return; }
                var rej = ev.target.closest('[data-pay-reject]');
                if (rej) { verifyOne(rej.getAttribute('data-pay-reject'), 'tolak', rej); return; }
              });
              async function verifyOne(paymentId, action, btn) {
                var noteText = String(note.value || '').trim();
                if (action === 'tolak' && !noteText) { note.focus(); ui.toast('Tuliskan alasan penolakan.', 'error'); return; }
                ui.busy(btn, true, action === 'terima' ? 'Menerima…' : 'Menolak…');
                try {
                  await call('biaya.verify', { id: bill.id, paymentId: paymentId, action: action, catatan: noteText });
                  close();
                  ui.toast(action === 'terima' ? 'Pembayaran diterima dan total tagihan diperbarui.' : 'Pembayaran ditolak.', 'success');
                  ctx.refresh();
                } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 5500); }
              }
              var accept = el.querySelector('#verifyAccept');
              if (accept) accept.onclick = async function () {
                var btn = this;
                ui.busy(btn, true, 'Menyimpan…');
                try {
                  if (markPaid) await call('biaya.markPaid', { id: bill.id, metode: 'manual', catatan: note.value });
                  else await call('biaya.verify', { id: bill.id, action: 'terima', catatan: note.value });
                  close();
                  ui.toast(markPaid ? 'Sisa tagihan ditandai lunas.' : 'Semua pembayaran menunggu diterima.', 'success');
                  ctx.refresh();
                } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 5500); }
              };
              var reject = el.querySelector('#verifyReject');
              if (reject) reject.onclick = async function () {
                if (!String(note.value || '').trim()) { note.focus(); ui.toast('Tuliskan alasan penolakan.', 'error'); return; }
                var btn = this;
                ui.busy(btn, true, 'Menolak…');
                try {
                  await call('biaya.verify', { id: bill.id, action: 'tolak', catatan: note.value });
                  close();
                  ui.toast('Pembayaran ditolak. Orang tua perlu mengunggah ulang.', 'success');
                  ctx.refresh();
                } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 5500); }
              };
              var markBtn = el.querySelector('#verifyMarkPaid');
              if (markBtn) markBtn.onclick = async function () {
                var btn = this;
                ui.busy(btn, true, 'Menyimpan…');
                try {
                  await call('biaya.markPaid', { id: bill.id, metode: 'manual', catatan: note.value });
                  close();
                  ui.toast('Sisa tagihan ditandai lunas.', 'success');
                  ctx.refresh();
                } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 5500); }
              };
            }
          });
        }

        function openBill(bill) {
          var isEdit = !!bill;
          var children = state.data.children || [];
          ui.modal({
            title: isEdit ? 'Edit tagihan' : 'Buat tagihan',
            subtitle: isEdit ? bill.anakNama : 'Tagihan manual untuk satu anak',
            size: 'md',
            body: '<form id="billForm"><div class="form-grid">' +
              '<div class="field"><label>Anak <span class="req">*</span></label>' + (isEdit
                ? '<input class="input" value="' + ui.attr(bill.anakNama + ' · ' + bill.ortuNama) + '" disabled />'
                : '<select class="select" name="anakId">' + S.options(children, '', 'Pilih anak') + '</select>') + '</div>' +
              '<div class="form-grid two">' +
                '<div class="field"><label>Periode <span class="req">*</span></label>' + S.periodSelect('periode', isEdit ? bill.periode : periode) + '</div>' +
                '<div class="field"><label>Jatuh tempo</label><input class="input" type="date" name="jatuhTempo" value="' + ui.attr(isEdit ? bill.jatuhTempo : '') + '" /><div class="hint">Kosongkan agar otomatis 3 hari sebelum akhir sesi paket belajar.</div></div>' +
              '</div>' +
              '<div class="field"><label>Jumlah tagihan (Rp) ' + (isEdit ? '' : '<span class="text-soft">(kosongkan untuk harga paket)</span>') + '</label><input class="input" type="number" min="0" step="1000" name="jumlah" value="' + ui.attr(isEdit ? bill.jumlah : '') + '" /></div>' +
              (isEdit && bill.sesiPaket ? '<div class="note-box">Paket ' + bill.sesiPaket + ' sesi · ' + ui.rupiah(bill.hargaPerSesi) + ' per sesi. Sudah dibayar <b>' + ui.rupiah(bill.dibayar) + '</b>, sisa <b>' + ui.rupiah(bill.sisa) + '</b>.</div>' : '<div class="note-box">Tagihan dapat dibayar bertahap (cicilan) beberapa kali oleh orang tua. Admin memverifikasi setiap pembayaran.</div>') +
              '<div class="field"><label>Catatan</label><textarea class="textarea" name="catatan">' + ui.esc(isEdit ? bill.catatan : '') + '</textarea></div>' +
            '</div></form>',
            footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="button" class="btn btn-primary" id="billSave">Simpan tagihan</button>',
            onMount: function (el, close) {
              el.querySelector('[data-close]').onclick = close;
              var form = el.querySelector('#billForm');
              el.querySelector('#billSave').onclick = async function () {
                var d = ui.serialize(form);
                if (!isEdit && !d.anakId) { ui.toast('Pilih anak.', 'error'); return; }
                if (!d.periode) { ui.toast('Pilih periode tagihan.', 'error'); return; }
                if (isEdit && d.jumlah !== '' && Number(d.jumlah) < Number(bill.dibayar || 0)) {
                  ui.fieldError(form, 'jumlah', 'Jumlah tagihan tidak boleh lebih kecil dari pembayaran yang sudah diterima (' + ui.rupiah(bill.dibayar) + ').');
                  return;
                }
                var btn = this;
                ui.busy(btn, true, 'Menyimpan…');
                try {
                  await call('biaya.save', {
                    id: isEdit ? bill.id : '', anakId: isEdit ? bill.anakId : d.anakId,
                    periode: d.periode, jumlah: d.jumlah, jatuhTempo: d.jatuhTempo, catatan: d.catatan
                  });
                  close();
                  ui.toast(isEdit ? 'Tagihan diperbarui.' : 'Tagihan dibuat.', 'success');
                  ctx.refresh();
                } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 5500); }
              };
            }
          });
        }

        function sendSelected() {
          var ids = Array.prototype.map.call(areaEl.querySelectorAll('input[name="billCheck"]:checked'), function (c) { return c.value; });
          if (ids.length) { sendBills(ids); return; }
          var today = todayIso();
          var due = state.data.bills.filter(function (b) {
            if (['belum', 'sebagian', 'ditolak'].indexOf(b.status) === -1) return false;
            return b.jatuhTempo && String(b.jatuhTempo).slice(0, 10) <= today;
          });
          if (!due.length) { ui.toast('Tidak ada tagihan jatuh tempo berstatus belum bayar, dibayar sebagian, atau ditolak.', 'info', 5000); return; }
          ui.confirm({
            title: 'Kirim pengingat jatuh tempo?',
            message: 'Pengingat dikirim ke ' + due.length + ' tagihan berstatus belum bayar, dibayar sebagian, atau ditolak yang sudah jatuh tempo. Tagihan lain tetap bisa dikirim manual lewat tombol WA pada baris.',
            confirmText: 'Kirim sekarang'
          }).then(function (yes) { if (yes) sendBills(due.map(function (b) { return b.id; })); });
        }

        async function sendBills(ids) {
          if (!state.data.waConfigured) {
            ui.modal({
              title: 'WhatsApp belum terhubung',
              size: 'sm',
              body: '<p class="confirm-text">Token Fonnte belum diatur. Hubungkan WhatsApp lebih dulu agar laporan terkirim otomatis.</p>',
              footer: '<a class="btn btn-primary" href="#/admin/pengaturan" data-route>Buka pengaturan</a>',
              onClose: function () { /* navigasi lewat tautan */ }
            });
            return;
          }
          ui.confirm({
            title: 'Kirim laporan biaya?',
            message: ids.length + ' laporan akan dikirim ke WhatsApp orang tua. Pastikan nomor WhatsApp sudah benar.',
            confirmText: 'Kirim'
          }).then(async function (yes) {
            if (!yes) return;
            try {
              var res = await call('biaya.sendWa', { ids: ids });
              resultModal(res);
              ctx.refresh();
            } catch (err) { ui.toast(err.message, 'error', 6000); }
          });
        }

        function resultModal(res) {
          var body = '<div class="row-between mb-12"><b>Hasil pengiriman</b><span>' + res.sent + ' terkirim · ' + res.failed + ' gagal</span></div>' +
            (res.results || []).map(function (r) {
              return '<div class="list-row"><span class="stat-ic" style="width:30px;height:30px;background:var(--' + (r.ok ? 'green' : 'red') + '-soft);color:var(--' + (r.ok ? 'green' : 'red') + ')">' + ui.icon(r.ok ? 'check' : 'alert', 14) + '</span>' +
                '<div class="list-main"><b>' + ui.esc(r.anakNama || '—') + '</b><span>' + ui.esc(r.ortuNama || '') + ' · ' + ui.esc(r.phone || '') + '</span>' +
                (!r.ok && r.error ? '<span class="text-red">' + ui.esc(r.error) + '</span>' : '') + '</div>' +
                (!r.ok && r.waLink ? '<a class="btn btn-outline btn-sm" href="' + ui.attr(r.waLink) + '" target="_blank" rel="noopener">Buka WA</a>' : '') +
              '</div>';
            }).join('');
          ui.modal({ title: 'Laporan WhatsApp', size: 'md', body: body, footer: '<button type="button" class="btn btn-primary" data-close>Tutup</button>', onMount: function (el, close) { el.querySelector('[data-close]').onclick = close; } });
        }
      }
    };
  };

  /* =====================================================
     GAJI PENGAJAR
     ===================================================== */
  V.gaji = async function (ctx) {
    var periode = periodParam(ctx);
    var res = await Promise.all([call('gaji.list', { periode: periode }), call('settings.get')]);
    var data = res[0];
    var settings = res[1];
    var rows = data.salaries || [];
    var periods = data.periods && data.periods.length ? data.periods : [periode];

    function lpmbLabel(status) {
      if (status === 'menunggu_acc') return 'Menunggu ACC';
      if (status === 'ditolak') return 'Ditolak';
      if (!status || status === 'belum') return 'Belum ACC';
      return status;
    }
    function salaryState(s) {
      var detail = s.rincian || { approved: [], pending: [] };
      var approved = detail.approved || [];
      var pending = detail.pending || [];
      var menunggu = s.menungguAcc != null ? Number(s.menungguAcc) : pending.length;
      return {
        approved: approved,
        pending: pending,
        menunggu: menunggu,
        bisaFinal: s.status === 'dibayar' || (approved.length > 0 && s.bisaBayar !== false)
      };
    }
    function itemAmount(it) {
      return it.subtotal != null ? Number(it.subtotal) : Number(it.sesiHadir || 0) * Number(it.tarif || 0);
    }
    function childLine(it, ok) {
      var subtotal = itemAmount(it);
      return '<div class="rincian-row' + (ok ? '' : ' is-pending') + '">' + S.photo(it.anakFoto, it.anakNama, 'sm') +
        '<div class="rr-main"><b>' + ui.esc(it.anakNama || 'Anak') + '</b><span>' + ui.esc(it.paketNama || 'Paket belajar') + ' · ' +
          (ok ? 'Paket selesai · LPMB disetujui' : 'LPMB ' + lpmbLabel(it.lpmbStatus)) + '</span></div>' +
        '<div class="rr-end">' + (ok ? '<b class="money">' + ui.rupiah(subtotal) + '</b>' : ui.badge(lpmbLabel(it.lpmbStatus), 'amber')) + '</div></div>';
    }

    var html = ui.pageHead({
      eyebrow: 'Keuangan',
      title: 'Gaji pengajar',
      subtitle: 'Satu slip untuk setiap paket belajar yang selesai dan rapornya di-ACC admin. Honor sebesar harga paket; setiap slip dapat dicetak dan dibayar sendiri tanpa menunggu paket lain.',
      actions: '<button type="button" class="btn btn-primary" id="salaryGenerate">' + ui.icon('refresh', 15) + ' Generate dari LPMB</button>'
    });
    html += '<div class="stat-grid">' +
      ui.stat('users', 'Slip periode ini', String(data.summary.count), { hint: 'satu slip per paket ACC' }) +
      ui.stat('banknote', 'Total honor', ui.rupiah(data.summary.total), { tone: 'blue' }) +
      ui.stat('checkCircle', 'Sudah dibayar', ui.rupiah(data.summary.dibayar), { tone: 'dark' }) +
      ui.stat('wallet', 'Belum dibayar', ui.rupiah(data.summary.belum), { tone: data.summary.belum ? 'amber' : '' }) +
    '</div>';

    html += '<div class="card mt-16"><div class="card-body">' +
      '<div class="data-toolbar"><div class="filter-row"><select class="select" id="salaryPeriod">' +
        periods.map(function (p) { return '<option value="' + ui.attr(p) + '"' + (p === periode ? ' selected' : '') + '>' + ui.esc(ui.periodeLabel(p)) + '</option>'; }).join('') +
      '</select></div><span class="small text-muted">Setiap paket anak dengan LPMB disetujui dibuatkan slip sendiri sesuai harga paket. Slip yang sudah dibayar tidak berubah saat generate ulang.</span></div>' +
      (rows.length ? '<div class="grid grid-3">' + rows.map(function (s) {
        var stt = salaryState(s);
        var statusHtml = s.status === 'dibayar' ? ui.statusBadge('dibayar')
          : (stt.approved.length ? ui.badge('Siap dibayar', 'green')
            : (stt.menunggu ? ui.badge('Menunggu ACC LPMB', 'amber') : ui.statusBadge('belum')));
        return '<div class="slip-card"><div class="slip-top"><div class="person-cell">' + S.photo(s.pengajarFoto, s.pengajarNama, 'sm') + '<div class="pc-info"><b>' + ui.esc(s.pengajarNama) + '</b><span>' + ui.esc(s.paketNama ? (s.anakNama ? s.anakNama + ' · ' : '') + s.paketNama : s.periodeLabel) + '</span></div></div>' + statusHtml + '</div>' +
          '<div class="slip-no">' + ui.esc(s.slipNo || '—') + (s.paketNama ? ' · ' + ui.esc(s.periodeLabel) : '') + '</div>' +
          '<div class="slip-amount">' + ui.rupiah(s.total) + '</div>' +
          '<div class="slip-lines"><div><span>Paket belajar (ACC)</span><b>' + (s.jumlahPaket != null ? s.jumlahPaket : stt.approved.length) + ' paket</b></div>' +
            (s.sesiPaket ? '<div><span>Sesi terlaksana</span><b>' + Number(s.sesiHadir || 0) + '/' + Number(s.sesiPaket) + '</b></div>' : '') +
            '<div><span>Bonus</span><b>' + ui.rupiah(s.bonus) + '</b></div>' +
            '<div><span>Potongan</span><b>' + ui.rupiah(s.potongan) + '</b></div></div>' +
          (stt.approved.length || stt.pending.length ? '<details class="slip-rincian"><summary>' + ui.icon('child', 12) + ' Rincian ' + stt.approved.length + ' paket' + (stt.pending.length ? ' · ' + stt.pending.length + ' belum ACC' : '') + '</summary><div class="rincian-rows">' +
            stt.approved.map(function (it) { return childLine(it, true); }).join('') +
            stt.pending.map(function (it) { return childLine(it, false); }).join('') +
          '</div></details>' : '') +
          '<div class="row mt-12" style="flex-wrap:wrap;gap:6px">' +
            '<button type="button" class="btn btn-outline btn-sm" data-slip-print="' + ui.attr(s.id) + '" title="Cetak atau simpan slip sebagai PDF"' + (stt.bisaFinal ? '' : ' disabled') + '>' + ui.icon('printer', 13) + ' Slip / PDF</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-slip-edit="' + ui.attr(s.id) + '">Edit</button>' +
            (s.status === 'dibayar' ? '<span class="badge badge-green">Dibayar ' + ui.esc(ui.tanggal(s.tanggalBayar, 'short')) + '</span>' :
              (stt.bisaFinal ? '<button type="button" class="btn btn-primary btn-sm" data-slip-paid="' + ui.attr(s.id) + '">Bayar</button>' :
                '<button type="button" class="btn btn-outline btn-sm" disabled title="Belum ada anak dengan LPMB yang di-ACC">' + ui.icon('clock', 13) + ' Menunggu ACC</button>')) +
          '</div>' +
          (stt.pending.length ? '<div class="note-box" style="margin-top:9px;font-size:10.5px">' + stt.pending.length + ' anak belum di-ACC dan belum dihitung di slip ini. Setelah LPMB disetujui, klik Generate lagi agar harga paketnya masuk slip.</div>' : '') +
        '</div>';
      }).join('') + '</div>' : ui.empty('banknote', 'Belum ada slip gaji', 'Klik Generate dari LPMB untuk membuat slip periode ini.', '<button class="btn btn-primary" id="emptyGenerate">Generate sekarang</button>')) +
    '</div></div>';

    return {
      html: html,
      mount: function (root) {
        root.querySelector('#salaryPeriod').onchange = function () {
          BMK.app.navigate('#/admin/gaji?periode=' + encodeURIComponent(this.value), true);
        };
        var empty = root.querySelector('#emptyGenerate');
        if (empty) empty.onclick = generate;
        root.querySelector('#salaryGenerate').onclick = generate;
        function generate() {
          ui.confirm({
            title: 'Generate slip ' + ui.periodeLabel(periode) + '?',
            message: 'Sistem membuat satu slip untuk setiap paket belajar yang rapor LPMB-nya sudah di-ACC admin. Slip paket yang sudah dibayar tidak diubah; slip yang belum dibayar diperbarui sesuai rapor terbaru.',
            confirmText: 'Generate'
          }).then(async function (yes) {
            if (!yes) return;
            try {
              var r = await call('gaji.generate', { periode: periode });
              ui.toast(r.created + ' slip dibuat, ' + r.updated + ' diperbarui, ' + r.skipped + ' dilewati.' + (r.pending ? ' ' + r.pending + ' anak masih menunggu ACC dan belum dihitung.' : ''), 'success', 5500);
              ctx.refresh();
            } catch (err) { ui.toast(err.message, 'error', 5500); }
          });
        }
        root.addEventListener('click', function (e) {
          var print = e.target.closest('[data-slip-print]');
          if (print) {
            var ps = rows.filter(function (x) { return x.id === print.getAttribute('data-slip-print'); })[0];
            if (ps && !salaryState(ps).bisaFinal) { ui.toast('Slip belum bisa dicetak. Belum ada anak dengan LPMB yang di-ACC pada slip ini.', 'info', 4500); return; }
            printSlip(ps);
            return;
          }
          var edit = e.target.closest('[data-slip-edit]');
          if (edit) { openEdit(rows.filter(function (x) { return x.id === edit.getAttribute('data-slip-edit'); })[0]); return; }
          var paid = e.target.closest('[data-slip-paid]');
          if (paid) {
            var s = rows.filter(function (x) { return x.id === paid.getAttribute('data-slip-paid'); })[0];
            if (!s) return;
            if (!salaryState(s).bisaFinal) { ui.toast('Gaji belum dapat dibayarkan. Belum ada anak dengan LPMB yang di-ACC pada slip ini.', 'error', 5000); return; }
            markPaid(s);
          }
        });

        function markPaid(s) {
          ui.confirm({
            title: 'Tandai slip dibayar?',
            message: 'Slip ' + s.pengajarNama + (s.paketNama ? ' · ' + s.anakNama + ' · ' + s.paketNama : ' · ' + ui.periodeLabel(s.periode)) + ' sebesar ' + ui.rupiah(s.total) + ' akan ditandai sudah dibayar.',
            confirmText: 'Tandai dibayar'
          }).then(async function (yes) {
            if (!yes) return;
            try {
              await call('gaji.markPaid', { id: s.id });
              ui.toast('Slip gaji ditandai sudah dibayar.', 'success');
              ctx.refresh();
            } catch (err) { ui.toast(err.message, 'error', 5500); }
          });
        }

        function openEdit(s) {
          if (!s) return;
          ui.modal({
            title: 'Edit slip gaji',
            subtitle: s.pengajarNama + ' · ' + (s.paketNama ? (s.anakNama ? s.anakNama + ' · ' : '') + s.paketNama : ui.periodeLabel(s.periode)),
            size: 'md',
            body: '<form id="slipForm"><div class="form-grid">' +
              '<div class="form-grid two">' +
                '<div class="field"><label>Bonus (Rp)</label><input class="input" type="number" min="0" name="bonus" value="' + s.bonus + '" /></div>' +
                '<div class="field"><label>Potongan (Rp)</label><input class="input" type="number" min="0" name="potongan" value="' + s.potongan + '" /></div>' +
              '</div>' +
              '<div class="field"><label>Catatan</label><textarea class="textarea" name="catatan">' + ui.esc(s.catatan || '') + '</textarea></div>' +
              '<div class="note-box">Honor paket sebesar <b>' + ui.rupiah(s.honor != null ? s.honor : 0) + '</b> berasal dari ' + (s.jumlahPaket != null ? s.jumlahPaket : stt.approved.length) + ' paket belajar yang rapor LPMB-nya sudah di-ACC. Total dihitung otomatis: honor paket + bonus − potongan. Klik Generate ulang agar mengikuti LPMB terbaru.</div>' +
            '</div></form>',
            footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="button" class="btn btn-primary" id="slipSave">Simpan</button>',
            onMount: function (el, close) {
              el.querySelector('[data-close]').onclick = close;
              var form = el.querySelector('#slipForm');
              el.querySelector('#slipSave').onclick = async function () {
                var d = ui.serialize(form);
                var btn = this;
                ui.busy(btn, true, 'Menyimpan…');
                try {
                  await call('gaji.update', { id: s.id, bonus: d.bonus, potongan: d.potongan, catatan: d.catatan });
                  close();
                  ui.toast('Slip gaji diperbarui.', 'success');
                  ctx.refresh();
                } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 5500); }
              };
            }
          });
        }

        function printSlip(s) {
          if (!s) return;
          var b = settings.bimbel || {};
          var adminTtd = settings.settings && settings.settings.ttdAdminUrl || '';
          var stt = salaryState(s);
          var honor = s.honor != null ? Number(s.honor) : stt.approved.reduce(function (sum, it) { return sum + itemAmount(it); }, 0);
          var rincianHtml = (stt.approved.length || stt.pending.length)
            ? '<div class="slip-subhead">Rincian paket belajar yang disetujui</div>' +
              '<table class="slip-table"><thead><tr><th>Anak</th><th>Paket</th><th style="width:70px;text-align:center">Sesi</th><th style="width:110px;text-align:right">Harga paket</th></tr></thead><tbody>' +
                stt.approved.map(function (it) {
                  return '<tr><td>' + ui.esc(it.anakNama || 'Anak') + '</td><td>' + ui.esc(it.paketNama || 'Paket belajar') + '</td>' +
                    '<td class="num" style="text-align:center">' + Number(it.sesiHadir || 0) + (it.sesiPaket ? '/' + Number(it.sesiPaket) : '') + '</td><td class="num">' + ui.rupiah(itemAmount(it)) + '</td></tr>';
                }).join('') +
              '</tbody></table>' +
              (stt.pending.length ? '<div class="slip-note">Belum dihitung (LPMB belum di-ACC): ' + ui.esc(stt.pending.map(function (it) { return it.anakNama || 'Anak'; }).join(', ')) + '.</div>' : '')
            : '';
          var html = '<div class="slip-doc">' +
            '<div class="slip-head"><div class="slip-brand">' +
              '<div class="rapor-logo">' + (b.logoUrl ? '<img src="' + ui.attr(b.logoUrl) + '" alt="Logo" />' : '<img src="' + CONFIG.LOGO_URL + '" alt="Logo Bimba" />') + '</div>' +
              '<div><h1>' + ui.esc(b.nama || 'Bimba Matahari Kecil') + '</h1><p>' + ui.esc(b.alamat || '') + '</p><p>' + ui.esc(b.phone || '') + '</p></div>' +
            '</div><div class="slip-title"><h2>Slip Gaji</h2><p>No. ' + ui.esc(s.slipNo || '—') + '</p><p>Periode ' + ui.esc(ui.periodeLabel(s.periode)) + '</p></div></div>' +
            '<div class="slip-meta">' +
              '<div><span>Nama pengajar</span><b>' + ui.esc(s.pengajarNama) + '</b></div>' +
              '<div><span>Spesialisasi</span><b>' + ui.esc(s.spesialisasi || '—') + '</b></div>' +
              (s.paketNama
                ? '<div><span>Anak</span><b>' + ui.esc(s.anakNama || '—') + '</b></div><div><span>Paket</span><b>' + ui.esc(s.paketNama) + '</b></div>'
                : '<div><span>Paket belajar (ACC)</span><b>' + stt.approved.length + ' paket</b></div>') +
              '<div><span>Total harga paket</span><b>' + ui.rupiah(honor) + '</b></div>' +
            '</div>' +
            '<table class="slip-table"><thead><tr><th>Komponen</th><th>Keterangan</th><th style="text-align:right">Jumlah</th></tr></thead><tbody>' +
              '<tr><td>Honor paket belajar</td><td>' + ui.esc(s.paketNama || (stt.approved.length + ' paket disetujui')) + '</td><td class="num">' + ui.rupiah(honor) + '</td></tr>' +
              '<tr><td>Bonus</td><td>' + ui.esc(s.catatan || '—') + '</td><td class="num">' + ui.rupiah(s.bonus) + '</td></tr>' +
              '<tr><td>Potongan</td><td>—</td><td class="num">-' + ui.rupiah(s.potongan) + '</td></tr>' +
            '</tbody></table>' +
            rincianHtml +
            '<div class="slip-total"><div class="slip-total-inner"><span>Total diterima</span><b>' + ui.rupiah(s.total) + '</b></div></div>' +
            '<div class="slip-sign">' +
              '<div><div class="sign-space">' + (adminTtd ? '<img src="' + ui.attr(adminTtd) + '" alt="Admin" />' : '') + '</div><div class="sign-name">Admin Bimba</div></div>' +
              '<div><div class="sign-space">' + (s.status === 'dibayar' ? '<span style="font-size:8pt">Dibayar ' + ui.esc(ui.tanggal(s.tanggalBayar)) + '</span>' : '') + '</div><div class="sign-name">' + ui.esc(s.pengajarNama) + '</div></div>' +
            '</div>' +
            '<div class="slip-note">Slip ini dibuat otomatis oleh sistem Bimba Matahari Kecil. Status: ' + (s.status === 'dibayar' ? 'Sudah dibayar' : 'Belum dibayar') + '.</div>' +
          '</div>';
          ui.printHTML(html);
        }
      }
    };
  };

  /* =====================================================
     PENGATURAN
     ===================================================== */
  V.pengaturan = async function (ctx) {
    var res = await Promise.all([call('settings.get'), call('users.list')]);
    var data = res[0];
    var usersData = res[1];
    var st = data.settings;
    var wa = data.wa;

    var html = ui.pageHead({
      eyebrow: 'Sistem',
      title: 'Pengaturan',
      subtitle: 'Profil Bimba, WhatsApp Fonnte, tagihan, dan seluruh akun pengguna.'
    });
    if (data.defaultPasswordWarning) {
      html += '<div class="alert alert-warning mb-16">' + ui.icon('shield', 16) + '<span>Kata sandi admin masih <b>admin123</b>. Ganti melalui tombol edit pada akun admin di tabel bawah.</span></div>';
    }

    html += '<div class="grid grid-main-aside"><div class="stack">' +
      '<section class="card"><div class="card-head"><div><h2>Profil Bimba</h2><p>Informasi ini tampil di halaman publik, rapor, dan slip gaji.</p></div></div><div class="card-body">' +
        '<form id="bimbelForm"><div class="form-grid">' +
          '<div class="form-grid two">' +
            '<div class="field"><label>Nama Bimba <span class="req">*</span></label><input class="input" name="bimbelNama" value="' + ui.attr(st.bimbelNama) + '" /></div>' +
            '<div class="field"><label>Tagline</label><input class="input" name="bimbelTagline" value="' + ui.attr(st.bimbelTagline) + '" /></div>' +
          '</div>' +
          '<div class="field"><label>Alamat</label><input class="input" name="bimbelAlamat" value="' + ui.attr(st.bimbelAlamat) + '" placeholder="Alamat lengkap Bimba" /></div>' +
          '<div class="form-grid two">' +
            '<div class="field"><label>Telepon / WhatsApp Bimba</label><input class="input" name="bimbelPhone" value="' + ui.attr(st.bimbelPhone) + '" /></div>' +
            '<div class="field"><label>Email</label><input class="input" type="email" name="bimbelEmail" value="' + ui.attr(st.bimbelEmail) + '" /></div>' +
          '</div>' +
          '<div class="form-grid two">' +
            '<div class="field"><label>Jam operasional</label><input class="input" name="jamOperasional" value="' + ui.attr(st.jamOperasional) + '" /></div>' +
            '<div class="field"><label>Tahun ajaran</label><input class="input" name="tahunAjaran" value="' + ui.attr(st.tahunAjaran) + '" placeholder="2026/2027" /></div>' +
          '</div>' +
          '<div class="form-grid two">' +
            '<div class="field"><label>Rekening pembayaran</label><textarea class="textarea" name="rekening" placeholder="BCA 1234567890 a.n. ...">' + ui.esc(st.rekening) + '</textarea></div>' +
            '<div class="field"><label>WhatsApp admin (publik)</label><input class="input" name="waAdmin" value="' + ui.attr(st.waAdmin) + '" placeholder="08xxxxxxxxxx" /></div>' +
          '</div>' +
          '<div class="form-grid two">' +
            '<div class="field"><label>Jatuh tempo tagihan</label><div class="note-box">Otomatis 3 hari sebelum akhir sesi paket belajar: dihitung dari perkiraan pertemuan terakhir sesuai jadwal mingguan dan sisa sesi anak.</div></div>' +
            '<div class="field"><label>Maks. sesi per pendaftaran</label><input class="input" type="number" min="1" max="7" step="1" name="maxSesiPendaftaran" value="' + ui.attr(st.maxSesiPendaftaran || '3') + '" /><div class="hint">Jumlah sesi belajar terbanyak yang bisa dipilih orang tua dalam satu pendaftaran (1–7).</div></div>' +
          '</div>' +
          '<div class="field"><label>URL aplikasi (untuk pesan WhatsApp)</label><input class="input" name="appUrl" value="' + ui.attr(st.appUrl) + '" placeholder="https://username.github.io/bimbel-matahari/" /></div>' +
          '<div class="form-grid two">' +
            '<div class="field"><label>Logo Bimba</label>' + S.uploadTile('bimbelLogo', { existing: st.logoUrl, icon: 'image', title: 'Unggah logo', hint: 'PNG/JPG, disarankan persegi' }) + '</div>' +
            '<div class="field"><label>Tanda tangan admin</label>' + S.uploadTile('bimbelTtd', { existing: st.ttdAdminUrl, icon: 'pencil', title: 'Unggah tanda tangan', hint: 'Latar putih, JPG/PNG' }) + '</div>' +
          '</div>' +
          '<div class="form-actions"><button type="submit" class="btn btn-primary" id="bimbelSave">' + ui.icon('check', 15) + ' Simpan pengaturan</button></div>' +
        '</div></form>' +
      '</div></section>' +

      '<section class="card"><div class="card-head"><div><h2>Akun pengguna</h2><p>Admin, pengajar, dan orang tua terhubung ke Google Sheets.</p></div><button type="button" class="btn btn-outline btn-sm" id="addUser">' + ui.icon('userPlus', 14) + ' Tambah akun</button></div><div class="card-body">' +
        '<div class="table-wrap"><table class="data-table users-table"><thead><tr><th>Akun</th><th>Peran</th><th>Kontak</th><th>Status</th><th>Terakhir masuk</th><th></th></tr></thead><tbody id="userRows"></tbody></table></div>' +
      '</div></section>' +
    '</div><div class="stack">' +
      '<section class="card"><div class="card-head"><div><h2>WhatsApp Fonnte</h2><p>Pengiriman laporan biaya dan notifikasi.</p></div>' + (wa.configured ? '<span class="badge badge-green">Terhubung</span>' : '<span class="badge badge-gray">Belum</span>') + '</div><div class="card-body">' +
        '<form id="waForm"><div class="form-grid">' +
          '<div class="field"><label>Token Fonnte</label><input class="input" type="password" name="token" placeholder="' + (wa.configured ? 'Token tersimpan: ' + ui.attr(wa.masked) : 'Masukkan token perangkat Fonnte') + '" autocomplete="off" /><div class="hint">Token disimpan di Script Properties, bukan di spreadsheet.</div></div>' +
          '<label class="switch"><input type="checkbox" name="enabled" ' + (wa.enabled ? 'checked' : '') + '><span class="track"></span> Aktifkan pengiriman WhatsApp</label>' +
          '<div class="field"><label>Nomor uji</label><input class="input" name="testPhone" value="' + ui.attr(ctx.user.phone) + '" placeholder="08xxxxxxxxxx" /></div>' +
          '<div class="row" style="flex-wrap:wrap"><button type="submit" class="btn btn-primary" id="waSave">Simpan</button><button type="button" class="btn btn-outline" id="waTest">' + ui.icon('send', 14) + ' Kirim uji</button></div>' +
          '<div class="note-box">Belum punya token? Daftar di <a href="https://fonnte.com" target="_blank" rel="noopener" class="bold">fonnte.com</a>, hubungkan perangkat WhatsApp, lalu salin token ke kolom di atas.</div>' +
        '</div></form>' +
      '</div></section>' +
      '<section class="card"><div class="card-head"><div><h2>Penyimpanan Drive</h2><p>Pantau kuota Google Drive dan bersihkan berkas yatim.</p></div><span class="badge badge-gray" id="storageBadge">Memuat…</span></div><div class="card-body" id="storageBody">' +
        '<div class="small text-muted">Memeriksa Google Drive…</div>' +
      '</div></section>' +
      '<section class="card"><div class="card-head"><div><h2>Informasi sistem</h2></div></div><div class="card-body">' +
        '<div class="info-list"><div class="info-item"><div class="ii-label">Database</div><div class="ii-value">Google Sheets</div></div>' +
        '<div class="info-item"><div class="ii-label">Frontend</div><div class="ii-value">GitHub Pages</div></div>' +
        '<div class="info-item"><div class="ii-label">Total akun</div><div class="ii-value">' + usersData.users.length + ' akun</div></div></div>' +
        '<div class="alert alert-info mt-16">' + ui.icon('shield', 16) + '<span>Gunakan kata sandi kuat dan unik. Sesi aktif berlaku 7 hari. Menonaktifkan akun langsung mengakhiri sesinya.</span></div>' +
      '</div></section>' +
    '</div></div>';

    return {
      html: html,
      mount: async function (root) {
        /* ---- profil bimba ---- */
        var bimbelForm = root.querySelector('#bimbelForm');
        bimbelForm.addEventListener('submit', async function (e) {
          e.preventDefault();
          var d = ui.serialize(bimbelForm);
          if (!d.bimbelNama) { ui.fieldError(bimbelForm, 'bimbelNama', 'Nama Bimba wajib diisi.'); return; }
          var btn = root.querySelector('#bimbelSave');
          ui.busy(btn, true, 'Menyimpan…');
          try {
            await call('settings.saveBimbel', {
              bimbelNama: d.bimbelNama, bimbelTagline: d.bimbelTagline, bimbelAlamat: d.bimbelAlamat,
              bimbelPhone: d.bimbelPhone, bimbelEmail: d.bimbelEmail, jamOperasional: d.jamOperasional,
              rekening: d.rekening, waAdmin: d.waAdmin, tahunAjaran: d.tahunAjaran, appUrl: d.appUrl,
              maxSesiPendaftaran: d.maxSesiPendaftaran,
              logo: await S.uploadValue('bimbelLogo', st.logoUrl),
              ttdAdmin: await S.uploadValue('bimbelTtd', st.ttdAdminUrl)
            });
            ui.toast('Pengaturan Bimba disimpan.', 'success');
            ctx.refresh();
          } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 5500); }
        });

        /* ---- WhatsApp ---- */
        var waForm = root.querySelector('#waForm');
        waForm.addEventListener('submit', async function (e) {
          e.preventDefault();
          var d = ui.serialize(waForm);
          var btn = root.querySelector('#waSave');
          ui.busy(btn, true, 'Menyimpan…');
          try {
            await call('settings.saveWa', { token: d.token, enabled: d.enabled });
            ui.toast('Pengaturan WhatsApp disimpan.', 'success');
            ctx.refresh();
          } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 5000); }
        });
        root.querySelector('#waTest').onclick = async function () {
          var phone = waForm.querySelector('[name="testPhone"]').value;
          if (!phone) { ui.toast('Isi nomor WhatsApp tujuan uji.', 'error'); return; }
          var btn = this;
          ui.busy(btn, true, 'Mengirim…');
          try {
            await call('settings.testWa', { phone: phone });
            ui.toast('Pesan uji berhasil dikirim.', 'success', 5000);
          } catch (err) { ui.toast(err.message, 'error', 6000); }
          ui.busy(btn, false);
        };

        /* ---- penyimpanan drive ---- */
        var storageBody = root.querySelector('#storageBody');
        var storageBadge = root.querySelector('#storageBadge');
        function sizeText(bytes) {
          var b = Number(bytes) || 0;
          if (b >= 1073741824) return (b / 1073741824).toFixed(2).replace('.', ',') + ' GB';
          if (b >= 1048576) return (b / 1048576).toFixed(1).replace('.', ',') + ' MB';
          if (b >= 1024) return Math.round(b / 1024) + ' KB';
          return b + ' B';
        }
        function storageMetric(label, value, icon, tone) {
          return '<div class="storage-metric"><span class="storage-metric-ic' + (tone ? ' ' + tone : '') + '">' + ui.icon(icon, 14) + '</span>' +
            '<div class="storage-metric-info"><span class="storage-metric-label">' + ui.esc(label) + '</span><b class="storage-metric-value">' + value + '</b></div></div>';
        }
        function renderStorage(d) {
          var drive = d.drive || {};
          var uploads = d.uploads || { files: 0, bytes: 0 };
          var media = d.media || {};
          var orphans = d.orphans || { files: 0, bytes: 0, sample: [] };
          var rootName = d.rootName || 'Bimba Matahari Kecil - Uploads';
          var pct = drive.maxBytes ? Math.min(100, Math.round(drive.usedBytes / drive.maxBytes * 100)) : 0;
          var tone = pct >= 85 ? 'red' : (pct >= 60 ? 'amber' : '');
          if (storageBadge) {
            storageBadge.className = 'badge badge-' + (pct >= 85 ? 'red' : (pct >= 60 ? 'amber' : 'green'));
            storageBadge.textContent = drive.maxBytes ? pct + '% kuota' : 'Kuota tak terbaca';
          }
          var html = '';
          if (drive.maxBytes) {
            var sisa = Math.max(0, Number(drive.maxBytes) - Number(drive.usedBytes));
            html += '<div class="storage-quota">' +
              '<div class="storage-quota-top"><div><div class="storage-quota-label">Terpakai</div><div class="storage-quota-used">' + sizeText(drive.usedBytes) + '</div></div>' +
              '<div class="storage-quota-total">dari total<b>' + sizeText(drive.maxBytes) + '</b></div></div>' +
              ui.progress(pct, tone) +
              '<div class="storage-quota-note"><span>Sisa kuota</span><span><b>' + sizeText(sisa) + '</b></span></div></div>';
          } else {
            html += '<div class="note-box">Kuota Drive tidak dapat dibaca otomatis. Ukuran folder unggahan: <b>' + sizeText(uploads.bytes) + '</b>.</div>';
          }
          html += '<div class="storage-folder-main' + (d.rootMissing ? ' missing' : '') + '">' +
            '<span class="storage-folder-ic">' + ui.icon(d.rootMissing ? 'alert' : 'folder', 16) + '</span>' +
            '<div class="storage-folder-info"><span>Folder unggahan</span><b title="' + ui.attr(rootName) + '">' + ui.esc(rootName) + '</b></div>' +
            '<div class="storage-folder-stat">' + (d.rootMissing ? '<b>Tidak ditemukan</b>'
              : '<b>' + sizeText(uploads.bytes) + '</b><span>' + (uploads.files || 0) + ' berkas' + (uploads.truncated ? ' (dibatasi)' : '') + '</span>') + '</div>' +
            '</div>';
          html += '<div class="storage-metrics">' +
            storageMetric('Foto laporan', (media.fotoLaporan || 0) + ' foto', 'image', '') +
            storageMetric('Foto absensi', (media.absensi || 0) + ' foto', 'camera', 'sun') +
            storageMetric('Video laporan', (media.videoLaporan || 0) + ' video', 'video', 'blue') +
            storageMetric('Bukti pembayaran', (media.bukti || 0) + ' berkas', 'wallet', 'green') +
            '</div>';
          html += '<div class="storage-orphan' + (d.rootMissing ? ' missing' : (orphans.files ? ' has-orphan' : '')) + '">' +
            '<span class="storage-orphan-ic">' + ui.icon(d.rootMissing || orphans.files ? 'alert' : 'checkCircle', 15) + '</span>' +
            '<div class="storage-orphan-info"><span>Berkas yatim</span><b>' + (d.rootMissing ? '—' : (orphans.files || 0) + ' berkas · ' + sizeText(orphans.bytes)) + '</b></div>' +
            (d.rootMissing ? '<span class="storage-orphan-tag">Belum dipindai</span>'
              : (orphans.files ? '<span class="storage-orphan-tag">Perlu dibersihkan</span>' : '<span class="storage-orphan-tag">Aman</span>')) +
            '</div>';
          if (d.rootMissing) {
            html += '<div class="alert alert-warning mt-16">' + ui.icon('alert', 16) + '<span>Folder unggahan <b>' + ui.esc(rootName) + '</b> tidak ditemukan di Google Drive. Rincian folder dan berkas yatim belum dapat dipindai.</span></div>';
          }
          if (d.folders && d.folders.length) {
            html += '<div class="storage-section-title"><b>Rincian folder</b><span>' + d.folders.length + ' folder</span></div>' +
              '<div class="storage-folder-grid">' + d.folders.map(function (f) {
                return '<div class="storage-folder-item"><span class="storage-folder-dot">' + ui.icon('folder', 12) + '</span>' +
                  '<div><b>' + ui.esc(f.name) + '</b><em>' + sizeText(f.bytes) + ' · ' + f.files + ' berkas</em></div></div>';
              }).join('') + '</div>';
          }
          if (d.cleaned) {
            html += '<div class="alert alert-success mt-16">' + ui.icon('checkCircle', 16) + '<span>Berkas yatim dihapus: <b>' + d.cleaned.files + '</b> (' + sizeText(d.cleaned.bytes) + ').' +
              (d.cleaned.failed ? ' Gagal: ' + d.cleaned.failed + '.' : '') + (d.cleaned.remaining ? ' Tersisa ' + d.cleaned.remaining + ' berkas, jalankan lagi.' : '') + '</span></div>';
          } else if (orphans.files) {
            html += '<div class="alert alert-warning mt-16">' + ui.icon('alert', 16) + '<span>Ada <b>' + orphans.files + '</b> berkas yatim (' + sizeText(orphans.bytes) + '). Berkas dianggap yatim bila tidak dipakai data mana pun dan lebih tua dari ' + (d.retentionDays || 300) + ' hari.</span></div>';
          }
          if (orphans.sample && orphans.sample.length) {
            html += '<div class="hint mt-8">Contoh: ' + ui.esc(orphans.sample.slice(0, 4).join(', ')) + '</div>';
          }
          html += '<div class="storage-foot"><div class="storage-foot-actions">' +
            '<button type="button" class="btn btn-outline btn-sm" id="storageScan">' + ui.icon('refresh', 14) + ' Cek ulang</button>' +
            (orphans.files ? '<button type="button" class="btn btn-danger btn-sm" id="storageClean">' + ui.icon('trash', 14) + ' Hapus berkas yatim</button>' : '') +
            '</div>' +
            '<div class="storage-scan-time">' + ui.icon('clock', 12) + '<span>Pemeriksaan terakhir: ' + ui.esc(d.scanAt ? ui.tanggalWaktu(d.scanAt) : '—') +
              (d.lastScan && d.lastScan.clean && d.lastScan.at ? ' · pembersihan: ' + ui.esc(ui.tanggalWaktu(d.lastScan.at)) : '') + '</span></div></div>';
          bodySet(html);
        }
        function bodySet(html) {
          if (!storageBody) return;
          storageBody.innerHTML = html;
          var scanBtn = storageBody.querySelector('#storageScan');
          if (scanBtn) scanBtn.onclick = function () { loadStorage(false); };
          var cleanBtn = storageBody.querySelector('#storageClean');
          if (cleanBtn) cleanBtn.onclick = function () {
            ui.confirm({
              title: 'Hapus berkas yatim?',
              message: 'Berkas di folder unggahan yang tidak dipakai data mana pun dan lebih tua dari 300 hari akan dipindahkan ke Trash Drive. Tidak ada data laporan yang terdampak.',
              confirmText: 'Hapus',
              tone: 'danger'
            }).then(function (yes) { if (yes) loadStorage(true); });
          };
        }
        async function loadStorage(clean) {
          if (storageBody) storageBody.innerHTML = '<div class="small text-muted">Memeriksa Google Drive… proses ini bisa memakan waktu.</div>';
          if (clean) ui.toast('Membersihkan berkas yatim…', 'info');
          try {
            var payload = clean ? await call('settings.storageCleanup', { retentionDays: 300, clean: true }) : await call('settings.storage');
            renderStorage(payload);
            if (clean) {
              if (payload.cleaned && payload.cleaned.files) ui.toast('Terhapus ' + payload.cleaned.files + ' berkas (' + sizeText(payload.cleaned.bytes) + ').', 'success', 6000);
              else ui.toast('Tidak ada berkas yatim yang dihapus.', 'info', 5000);
            }
          } catch (err) {
            if (storageBadge) { storageBadge.className = 'badge badge-gray'; storageBadge.textContent = 'Gagal'; }
            if (storageBody) storageBody.innerHTML = '<div class="alert alert-danger">' + ui.icon('alert', 16) + '<span>' + ui.esc(err.message) + '</span></div>';
          }
        }
        loadStorage(false);

        /* ---- akun ---- */
        var users = (usersData.users || []).slice().sort(function (a, b) {
          return (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1);
        });
        var userRows = root.querySelector('#userRows');
        function drawUsers() {
          userRows.innerHTML = users.map(function (u) {
            var self = u.id === ctx.user.id;
            return '<tr><td><div class="person-cell">' + ui.avatar(u.nama, u.fotoUrl, 'sm', 'sun') +
              '<div class="pc-info"><b>' + ui.esc(u.nama) + (self ? ' <span class="badge badge-teal">Anda</span>' : '') + '</b><span>@' + ui.esc(u.username) + (u.childNames ? ' · ' + ui.esc(u.childNames) : '') + '</span>' +
              '<span class="user-mobile-meta">' + ui.roleLabel(u.role) + ' · ' + ui.statusBadge(u.status) + '</span></div></div></td>' +
              '<td>' + ui.roleLabel(u.role) + '</td>' +
              '<td>' + ui.esc(u.phone || '—') + '<span class="cell-sub">' + ui.esc(u.email || '') + '</span></td>' +
              '<td>' + ui.statusBadge(u.status) + '</td>' +
              '<td>' + ui.esc(u.lastLogin ? ui.tanggalWaktu(u.lastLogin) : 'Belum pernah') + '</td>' +
              '<td><div class="cell-actions">' +
                '<button type="button" class="icon-btn" data-user-edit="' + ui.attr(u.id) + '" title="Edit">' + ui.icon('pencil', 15) + '</button>' +
                '<button type="button" class="icon-btn" data-user-reset="' + ui.attr(u.id) + '" title="Reset kata sandi">' + ui.icon('key', 15) + '</button>' +
                (u.status === 'pending'
                  ? '<button type="button" class="btn btn-primary btn-sm" data-user-approve="' + ui.attr(u.id) + '">' + ui.icon('check', 14) + ' Setujui</button>' +
                    '<button type="button" class="btn btn-outline btn-sm" data-user-reject="' + ui.attr(u.id) + '">Tolak</button>'
                  : (!self ? '<button type="button" class="icon-btn" data-user-toggle="' + ui.attr(u.id) + '" data-status="' + ui.attr(u.status) + '" title="' + (u.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan') + '">' + ui.icon('shield', 15) + '</button>' : '')) +
              '</div></td></tr>';
          }).join('');
        }
        drawUsers();
        root.querySelector('#addUser').onclick = function () { openUser(null); };
        root.addEventListener('click', function (e) {
          var edit = e.target.closest('[data-user-edit]');
          if (edit) { openUser(users.filter(function (x) { return x.id === edit.getAttribute('data-user-edit'); })[0]); return; }
          var reset = e.target.closest('[data-user-reset]');
          if (reset) { resetPassword(reset.getAttribute('data-user-reset')); return; }
          var approve = e.target.closest('[data-user-approve]');
          if (approve) {
            var approveId = approve.getAttribute('data-user-approve');
            var approveUser = users.filter(function (x) { return x.id === approveId; })[0];
            ui.confirm({
              title: 'Setujui pendaftaran?',
              message: 'Akun ' + (approveUser ? approveUser.nama : 'orang tua') + ' akan diaktifkan, jadwal anak dikunci, dan tagihan pendaftaran dibuat. Data anak dan jadwal baru muncul di akun pengajar setelah disetujui.',
              confirmText: 'Setujui'
            }).then(async function (yes) {
              if (!yes) return;
              try {
                await call('users.approve', { id: approveId });
                ui.toast('Pendaftaran disetujui. Akun orang tua dan jadwal pengajar sudah aktif.', 'success', 6000);
                ctx.refresh();
              } catch (err) { ui.toast(err.message, 'error', 5500); }
            });
            return;
          }
          var reject = e.target.closest('[data-user-reject]');
          if (reject) {
            var rejectId = reject.getAttribute('data-user-reject');
            var rejectUser = users.filter(function (x) { return x.id === rejectId; })[0];
            ui.confirm({
              title: 'Tolak pendaftaran?',
              message: 'Data pendaftaran ' + (rejectUser ? rejectUser.nama : 'orang tua') + ' akan dihapus dan jadwal yang dipesan dibebaskan. Tindakan ini tidak dapat dibatalkan.',
              confirmText: 'Tolak',
              tone: 'danger'
            }).then(async function (yes) {
              if (!yes) return;
              try {
                await call('users.reject', { id: rejectId });
                ui.toast('Pendaftaran ditolak dan jadwal dibebaskan.', 'success');
                ctx.refresh();
              } catch (err) { ui.toast(err.message, 'error', 5500); }
            });
            return;
          }
          var toggle = e.target.closest('[data-user-toggle]');
          if (toggle) {
            var next = toggle.getAttribute('data-status') === 'aktif' ? 'nonaktif' : 'aktif';
            ui.confirm({
              title: (next === 'nonaktif' ? 'Nonaktifkan' : 'Aktifkan') + ' akun?',
              message: next === 'nonaktif' ? 'Pengguna tidak bisa masuk sampai diaktifkan kembali.' : 'Pengguna dapat kembali masuk ke aplikasi.',
              confirmText: next === 'nonaktif' ? 'Nonaktifkan' : 'Aktifkan',
              tone: next === 'nonaktif' ? 'danger' : ''
            }).then(async function (yes) {
              if (!yes) return;
              try {
                await call('users.setActive', { id: toggle.getAttribute('data-user-toggle'), status: next });
                ui.toast('Status akun diperbarui.', 'success');
                ctx.refresh();
              } catch (err) { ui.toast(err.message, 'error'); }
            });
          }
        });

        function openUser(u) {
          var isEdit = !!u;
          ui.modal({
            title: isEdit ? 'Edit akun' : 'Tambah akun',
            subtitle: isEdit ? '@' + u.username : 'Akun baru untuk admin, pengajar, atau orang tua',
            size: 'lg',
            body: '<form id="userForm"><div class="form-grid">' +
              '<div class="form-grid two">' +
                '<div class="field"><label>Peran <span class="req">*</span></label>' + (isEdit
                  ? '<input class="input" value="' + ui.attr(ui.roleLabel(u.role)) + '" disabled />'
                  : '<select class="select" name="role"><option value="ortu">Orang Tua</option><option value="guru">Pengajar</option><option value="admin">Admin</option></select>') + '</div>' +
                '<div class="field"><label>Status</label><select class="select" name="status">' +
                  (u && u.status === 'pending' ? '<option value="pending" selected>Menunggu ACC</option>' : '') +
                  '<option value="aktif"' + (!u || u.status === 'aktif' ? ' selected' : '') + '>Aktif</option>' +
                  '<option value="nonaktif"' + (u && u.status === 'nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div>' +
              '</div>' +
              '<div class="form-grid two">' +
                '<div class="field"><label>Nama lengkap <span class="req">*</span></label><input class="input" name="nama" value="' + ui.attr(u ? u.nama : '') + '" /></div>' +
                '<div class="field"><label>Username <span class="req">*</span></label><input class="input" name="username" value="' + ui.attr(u ? u.username : '') + '" placeholder="4–20 karakter" autocomplete="off" /></div>' +
              '</div>' +
              '<div class="form-grid two">' +
                '<div class="field"><label>WhatsApp</label><input class="input" name="phone" value="' + ui.attr(u ? u.phone : '') + '" placeholder="08xxxxxxxxxx" /></div>' +
                '<div class="field"><label>Email</label><input class="input" type="email" name="email" value="' + ui.attr(u ? u.email : '') + '" /></div>' +
              '</div>' +
              '<div class="field"><label>Kata sandi ' + (isEdit ? '<span class="text-soft">(kosongkan bila tidak diubah)</span>' : '<span class="req">*</span>') + '</label><input class="input" type="text" name="password" placeholder="minimal 6 karakter" autocomplete="new-password" /></div>' +
              '<div class="form-grid two">' +
                '<div class="field"><label>Alamat</label><textarea class="textarea" name="alamat">' + ui.esc(u ? u.alamat : '') + '</textarea></div>' +
                '<div class="field"><label>Pekerjaan <span class="text-soft">(orang tua)</span></label><input class="input" name="pekerjaan" value="' + ui.attr(u ? (u.pekerjaan || '') : '') + '" placeholder="Contoh: karyawan, wiraswasta" /></div>' +
              '</div>' +
              '<div class="field"><label>Foto profil</label>' + S.uploadTile('userPhoto', { existing: u ? u.fotoUrl : '', title: 'Unggah foto', hint: 'JPG/PNG' }) + '</div>' +
              (!isEdit && true ? '<div class="note-box">Akun pengajar otomatis mendapat data pengajar. Honor dihitung per paket belajar setelah LPMB siswa di-ACC.</div>' : '') +
            '</div></form>',
            footer: '<button type="button" class="btn btn-ghost" data-close>Batal</button><button type="button" class="btn btn-primary" id="userSave">Simpan akun</button>',
            onMount: function (el, close) {
              el.querySelector('[data-close]').onclick = close;
              var form = el.querySelector('#userForm');
              el.querySelector('#userSave').onclick = async function () {
                ui.clearErrors(form);
                var d = ui.serialize(form);
                if (!d.nama) { ui.fieldError(form, 'nama', 'Nama wajib diisi.'); return; }
                if (!d.username) { ui.fieldError(form, 'username', 'Username wajib diisi.'); return; }
                if (!isEdit && (!d.password || d.password.length < 6)) { ui.fieldError(form, 'password', 'Kata sandi minimal 6 karakter.'); return; }
                var btn = this;
                ui.busy(btn, true, 'Menyimpan…');
                try {
                  await call('users.save', {
                    id: isEdit ? u.id : '',
                    role: isEdit ? u.role : d.role,
                    nama: d.nama, username: d.username, phone: d.phone, email: d.email,
                    password: d.password, status: d.status, alamat: d.alamat, pekerjaan: d.pekerjaan,
                    foto: await S.uploadValue('userPhoto', u ? u.fotoUrl : '')
                  });
                  close();
                  ui.toast(isEdit ? 'Akun diperbarui.' : 'Akun baru dibuat.', 'success');
                  ctx.refresh();
                } catch (err) { ui.busy(btn, false); ui.toast(err.message, 'error', 5500); }
              };
            }
          });
        }

        function resetPassword(userId) {
          var u = users.filter(function (x) { return x.id === userId; })[0];
          ui.confirm({
            title: 'Reset kata sandi',
            message: 'Buat kata sandi baru untuk ' + (u ? u.nama : 'akun ini') + '?',
            confirmText: 'Buat kata sandi'
          }).then(async function (yes) {
            if (!yes) return;
            try {
              var r = await call('users.resetPassword', { id: userId });
              ui.modal({
                title: 'Kata sandi baru',
                size: 'sm',
                body: '<p class="confirm-text">Kata sandi untuk <b>' + ui.esc(r.nama) + '</b> (@' + ui.esc(r.username) + '):</p>' +
                  '<div class="note-box mt-12" style="font-size:18px;font-weight:800;letter-spacing:.08em;text-align:center">' + ui.esc(r.password) + '</div>' +
                  '<p class="small text-muted mt-12">Salin dan kirimkan sekarang. Kata sandi tidak dapat dilihat lagi.</p>',
                footer: '<button type="button" class="btn btn-outline" id="copyPwd">' + ui.icon('file', 14) + ' Salin</button><button type="button" class="btn btn-primary" data-close>Tutup</button>',
                onMount: function (el, close) {
                  el.querySelector('[data-close]').onclick = close;
                  el.querySelector('#copyPwd').onclick = function () { ui.copy(r.password); };
                }
              });
            } catch (err) { ui.toast(err.message, 'error'); }
          });
        }
      }
    };
  };

  BMK.adminExtras = {
    avgScore: avgScore,
    firstName: firstName
  };
})();
