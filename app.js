(() => {
  'use strict';

  const STORAGE_KEY = 'jawabat_pdf_maker_v1';

  const SAMPLE_ENTRIES = [
    {
      id: 's1',
      name: 'غالية مصطفى',
      date: '',
      notes: [{ text: 'تسليم جواب', color: 'green' }],
      done: false,
    },
    {
      id: 's2',
      name: 'روفيده عمر خالد',
      date: '',
      notes: [
        { text: 'تسليم جواب', color: 'green' },
        { text: 'تأمين 2000', color: 'amber' },
      ],
      done: false,
    },
    {
      id: 's3',
      name: 'كندا كريم ابراهيم',
      date: '2026-12-17',
      notes: [{ text: 'ميعاد جواب', color: 'blue' }],
      done: false,
    },
    {
      id: 's4',
      name: 'روح محمد محمود',
      date: '2026-12-18',
      notes: [{ text: 'ميعاد جواب', color: 'blue' }],
      done: false,
    },
    {
      id: 's5',
      name: 'نوح محمد اشرف',
      date: '2026-12-26',
      notes: [{ text: 'ناقص صورة كراسة', color: 'red' }],
      done: false,
    },
  ];

  // State
  let state = {
    title: 'جوابات ديسمبر',
    subtitle: 'كشف متابعة وتسليم الجوابات • مرتب (بدون تاريخ أولاً ثم تصاعدياً بالتاريخ)',
    entries: [],
  };

  let currentFormNotes = [];

  // DOM Elements
  const el = {
    reportTitle: document.getElementById('report-title'),
    reportSubtitle: document.getElementById('report-subtitle'),
    sheetTitle: document.getElementById('sheet-title'),
    sheetSubtitle: document.getElementById('sheet-subtitle'),
    footerTitle: document.getElementById('footer-title'),

    entryForm: document.getElementById('entry-form'),
    formHeading: document.getElementById('form-heading'),
    editingId: document.getElementById('editing-id'),
    btnCancelEdit: document.getElementById('btn-cancel-edit'),
    btnSubmitEntry: document.getElementById('btn-submit-entry'),

    entryName: document.getElementById('entry-name'),
    entryDate: document.getElementById('entry-date'),
    entryNoDate: document.getElementById('entry-no-date'),
    dateInputWrap: document.getElementById('date-input-wrap'),
    datePreviewLabel: document.getElementById('date-preview-label'),

    presetTags: document.getElementById('preset-tags'),
    customNoteText: document.getElementById('custom-note-text'),
    customNoteColor: document.getElementById('custom-note-color'),
    btnAddCustomNote: document.getElementById('btn-add-custom-note'),
    selectedNotesPreview: document.getElementById('selected-notes-preview'),

    entriesList: document.getElementById('entries-list'),
    entriesCountBadge: document.getElementById('entries-count-badge'),
    btnLoadSample: document.getElementById('btn-load-sample'),
    btnClearAll: document.getElementById('btn-clear-all'),

    kpiTotal: document.getElementById('kpi-total'),
    kpiDelivery: document.getElementById('kpi-delivery'),
    kpiAppointment: document.getElementById('kpi-appointment'),
    kpiInsurance: document.getElementById('kpi-insurance'),
    kpiMissing: document.getElementById('kpi-missing'),
    sheetTbody: document.getElementById('sheet-tbody'),

    btnDownloadPdf: document.getElementById('btn-download-pdf'),
    btnPrintPdf: document.getElementById('btn-print-pdf'),

    btnBulkModal: document.getElementById('btn-bulk-modal'),
    bulkModal: document.getElementById('bulk-modal'),
    btnCloseBulk: document.getElementById('btn-close-bulk'),
    btnCancelBulk: document.getElementById('btn-cancel-bulk'),
    btnConfirmBulk: document.getElementById('btn-confirm-bulk'),
    bulkTextarea: document.getElementById('bulk-textarea'),
  };

  // Helpers
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatShortDate(isoDate) {
    if (!isoDate) return '';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    const day = parseInt(parts[2], 10);
    const month = parseInt(parts[1], 10);
    return `${day}/${month}`;
  }

  function formatArabicCount(n) {
    if (n === 1) return 'حالة واحدة';
    if (n === 2) return 'حالتان';
    if (n >= 3 && n <= 10) return `${n} حالات`;
    return `${n} حالة`;
  }

  function detectNoteColor(text) {
    const t = text.trim();
    if (t.includes('تسليم')) return 'green';
    if (t.includes('ميعاد')) return 'blue';
    if (t.includes('تأمين')) return 'amber';
    if (t.includes('ناقص') || t.includes('استكمال') || t.includes('مطلوب')) return 'red';
    return 'gray';
  }

  function parseFlexibleDate(raw) {
    const str = (raw || '').trim();
    if (!str || str === 'بدون تاريخ' || str === '-') return '';
    // YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    // DD/MM or D/M
    const dm = str.match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?$/);
    if (dm) {
      const d = dm[1].padStart(2, '0');
      const m = dm[2].padStart(2, '0');
      const y = dm[3] ? (dm[3].length === 2 ? `20${dm[3]}` : dm[3]) : String(new Date().getFullYear());
      return `${y}-${m}-${d}`;
    }
    return '';
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.entries)) {
          state = {
            title: parsed.title || 'جوابات ديسمبر',
            subtitle: parsed.subtitle || 'كشف متابعة وتسليم الجوابات • مرتب (بدون تاريخ أولاً ثم تصاعدياً بالتاريخ)',
            entries: parsed.entries,
          };
          return;
        }
      }
    } catch (_) {
      // Fallback to sample
    }
    state.entries = SAMPLE_ENTRIES.map((item) => ({ ...item, notes: [...item.notes] }));
  }

  function getSortedGroups() {
    const undated = state.entries.filter((e) => !e.date);
    const dated = state.entries
      .filter((e) => Boolean(e.date))
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date));
    return { undated, dated };
  }

  // Render Form Notes
  function renderFormNotes() {
    // Sync preset chips active state
    const chips = el.presetTags.querySelectorAll('.tag-chip');
    chips.forEach((chip) => {
      const tag = chip.dataset.tag;
      const isSelected = currentFormNotes.some((n) => n.text === tag);
      chip.classList.toggle('active', isSelected);
    });

    if (currentFormNotes.length === 0) {
      el.selectedNotesPreview.innerHTML = '';
      return;
    }

    el.selectedNotesPreview.innerHTML = currentFormNotes
      .map(
        (n, idx) => `
        <span class="selected-note-pill">
          <span class="dot dot-${escapeHtml(n.color)}" style="width:7px;height:7px;border-radius:50%;display:inline-block;"></span>
          ${escapeHtml(n.text)}
          <button type="button" data-remove-note="${idx}" title="إزالة">✕</button>
        </span>
      `
      )
      .join('');
  }

  // Render Sidebar Entries List
  function renderEntriesList() {
    const { undated, dated } = getSortedGroups();
    const all = [...undated, ...dated];
    el.entriesCountBadge.textContent = all.length;

    if (all.length === 0) {
      el.entriesList.innerHTML = '<div class="empty-state">لا توجد حالات مضافة بعد. ابدأ بإضافة أول حالة من النموذج أعلاه.</div>';
      return;
    }

    el.entriesList.innerHTML = all
      .map((item, idx) => {
        const dateLabel = item.date ? formatShortDate(item.date) : 'بدون تاريخ';
        const notesLabel = item.notes && item.notes.length > 0
          ? item.notes.map((n) => n.text).join(' • ')
          : 'بدون ملاحظات';

        return `
          <div class="entry-item">
            <div class="entry-item-info">
              <span class="entry-item-name">${idx + 1}. ${escapeHtml(item.name)}</span>
              <span class="entry-item-meta">${escapeHtml(dateLabel)} — ${escapeHtml(notesLabel)}</span>
            </div>
            <div class="entry-item-actions">
              <button type="button" class="icon-btn" data-edit-id="${escapeHtml(item.id)}" title="تعديل">✏️</button>
              <button type="button" class="icon-btn delete" data-delete-id="${escapeHtml(item.id)}" title="حذف">🗑️</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  // Render A4 PDF Sheet
  function renderSheet() {
    const title = state.title.trim() || 'كشف الجوابات';
    const subtitle = state.subtitle.trim();

    el.sheetTitle.textContent = title;
    el.sheetSubtitle.textContent = subtitle;
    el.footerTitle.textContent = title;

    const { undated, dated } = getSortedGroups();
    const all = [...undated, ...dated];

    const sheetEl = document.getElementById('pdf-sheet');
    if (sheetEl) {
      sheetEl.classList.toggle('density-spacious', all.length > 0 && all.length <= 6);
      sheetEl.classList.toggle('density-medium', all.length >= 7 && all.length <= 11);
      sheetEl.classList.toggle('compact-mode', all.length >= 16);
    }

    // KPIs
    el.kpiTotal.textContent = all.length;
    let deliveryCount = 0;
    let appointmentCount = 0;
    let insuranceCount = 0;
    let missingCount = 0;

    all.forEach((item) => {
      const notes = item.notes || [];
      if (notes.some((n) => n.text.includes('تسليم'))) deliveryCount++;
      if (notes.some((n) => n.text.includes('ميعاد'))) appointmentCount++;
      if (notes.some((n) => n.text.includes('تأمين'))) insuranceCount++;
      if (notes.some((n) => n.color === 'red' || n.text.includes('ناقص') || n.text.includes('استكمال'))) {
        missingCount++;
      }
    });

    el.kpiDelivery.textContent = deliveryCount;
    el.kpiAppointment.textContent = appointmentCount;
    el.kpiInsurance.textContent = insuranceCount;
    el.kpiMissing.textContent = missingCount;

    if (all.length === 0) {
      el.sheetTbody.innerHTML = `
        <tr>
          <td colspan="5" style="padding: 36px; color: #94a3b8; font-weight: 600;">
            الجدول فارغ حالياً — أضف الأسماء من القائمة الجانبية لعرضها هنا
          </td>
        </tr>
      `;
      return;
    }

    let html = '';
    let rowCounter = 1;

    // Section 1: Undated
    if (undated.length > 0) {
      html += `
        <tr class="section-row undated">
          <td colspan="5">
            <div class="section-flex">
              <span>أولاً: حالات بدون تاريخ محدد</span>
              <span class="section-count-pill">${formatArabicCount(undated.length)}</span>
            </div>
          </td>
        </tr>
      `;
      undated.forEach((item) => {
        html += renderTableRow(item, rowCounter++, true);
      });
    }

    // Section 2: Dated
    if (dated.length > 0) {
      const minDate = formatShortDate(dated[0].date);
      const maxDate = formatShortDate(dated[dated.length - 1].date);
      const rangeText = minDate === maxDate ? `بتاريخ ${minDate}` : `مرتبة تصاعدياً من ${minDate} إلى ${maxDate}`;

      html += `
        <tr class="section-row dated">
          <td colspan="5">
            <div class="section-flex">
              <span>ثانياً: حالات محددة بالتاريخ (${rangeText})</span>
              <span class="section-count-pill">${formatArabicCount(dated.length)}</span>
            </div>
          </td>
        </tr>
      `;
      dated.forEach((item) => {
        html += renderTableRow(item, rowCounter++, false);
      });
    }

    el.sheetTbody.innerHTML = html;
    adjustLayoutToFillPage(all.length);
  }

  function adjustLayoutToFillPage(rowCount) {
    const sheet = document.getElementById('pdf-sheet');
    if (!sheet || rowCount <= 0) return;

    const dataCells = sheet.querySelectorAll('#sheet-tbody tr.data-row td');
    dataCells.forEach((td) => {
      td.style.paddingTop = '';
      td.style.paddingBottom = '';
    });

    // Temporarily measure natural height without min-height constraint
    const prevMinHeight = sheet.style.minHeight;
    sheet.style.minHeight = '0px';
    const naturalHeight = sheet.scrollHeight;
    sheet.style.minHeight = prevMinHeight;

    // 285mm at 96dpi is ~1077px; target ~1065px so footer sits cleanly at bottom of A4 page
    const targetHeight = 1065;
    if (naturalHeight < targetHeight) {
      const extraTotal = targetHeight - naturalHeight;
      const addPerSide = Math.floor(extraTotal / (rowCount * 2));
      if (addPerSide > 0) {
        dataCells.forEach((td) => {
          const baseTop = parseFloat(getComputedStyle(td).paddingTop) || 6.5;
          const baseBottom = parseFloat(getComputedStyle(td).paddingBottom) || 6.5;
          td.style.paddingTop = `${baseTop + addPerSide}px`;
          td.style.paddingBottom = `${baseBottom + addPerSide}px`;
        });
      }
    }
  }

  function renderTableRow(item, num, isUndated) {
    const notes = item.notes || [];
    const hasWarning = notes.some((n) => n.color === 'red' || n.text.includes('ناقص') || n.text.includes('استكمال'));

    const badgeClass = hasWarning ? 'red' : isUndated ? 'mint' : 'slate';
    const rowClass = hasWarning ? 'data-row row-warning' : 'data-row';

    const dateHtml = isUndated
      ? '<span class="date-pill undated">بدون تاريخ</span>'
      : `<span class="date-pill dated">${escapeHtml(formatShortDate(item.date))}</span>`;

    const notesHtml =
      notes.length > 0
        ? `<div class="notes-cell-wrap">${notes
            .map(
              (n) => `
              <span class="note-pill ${escapeHtml(n.color || 'gray')}">
                <span class="dot"></span>
                ${escapeHtml(n.text)}
              </span>
            `
            )
            .join('')}</div>`
        : '<span class="note-empty">—</span>';

    const doneHtml = `
      <span class="done-box ${item.done ? 'checked' : ''}" data-toggle-done="${escapeHtml(item.id)}" title="تحديد كـ تم">
        ${item.done ? '✓' : ''}
      </span>
    `;

    return `
      <tr class="${rowClass}">
        <td><span class="num-badge ${badgeClass}">${num}</span></td>
        <td class="cell-name">${escapeHtml(item.name)}</td>
        <td>${dateHtml}</td>
        <td>${notesHtml}</td>
        <td>${doneHtml}</td>
      </tr>
    `;
  }

  function renderAll() {
    saveState();
    renderEntriesList();
    renderSheet();
  }

  function resetForm() {
    el.editingId.value = '';
    el.entryName.value = '';
    el.entryNoDate.checked = false;
    el.dateInputWrap.classList.remove('disabled');
    el.entryDate.disabled = false;
    // Keep today's date or clear? Clearing is cleaner or keep last used
    updateDatePreview();
    currentFormNotes = [];
    el.customNoteText.value = '';
    renderFormNotes();

    el.formHeading.textContent = 'إضافة حالة جديدة';
    el.btnSubmitEntry.textContent = '➕ إضافة إلى الجدول';
    el.btnCancelEdit.classList.add('hidden');
  }

  function updateDatePreview() {
    if (el.entryNoDate.checked || !el.entryDate.value) {
      el.datePreviewLabel.textContent = el.entryNoDate.checked ? 'بدون تاريخ' : '';
      el.datePreviewLabel.classList.toggle('hidden', !el.entryNoDate.checked);
    } else {
      el.datePreviewLabel.textContent = formatShortDate(el.entryDate.value);
      el.datePreviewLabel.classList.remove('hidden');
    }
  }

  // Event Listeners
  el.reportTitle.addEventListener('input', () => {
    state.title = el.reportTitle.value;
    renderAll();
  });

  el.reportSubtitle.addEventListener('input', () => {
    state.subtitle = el.reportSubtitle.value;
    renderAll();
  });

  el.entryNoDate.addEventListener('change', () => {
    const noDate = el.entryNoDate.checked;
    el.entryDate.disabled = noDate;
    el.dateInputWrap.classList.toggle('disabled', noDate);
    updateDatePreview();
  });

  el.entryDate.addEventListener('change', updateDatePreview);

  el.presetTags.addEventListener('click', (e) => {
    const btn = e.target.closest('.tag-chip');
    if (!btn) return;
    const text = btn.dataset.tag;
    const color = btn.dataset.color;
    const existingIdx = currentFormNotes.findIndex((n) => n.text === text);
    if (existingIdx >= 0) {
      currentFormNotes.splice(existingIdx, 1);
    } else {
      currentFormNotes.push({ text, color });
    }
    renderFormNotes();
  });

  el.btnAddCustomNote.addEventListener('click', () => {
    const text = el.customNoteText.value.trim();
    if (!text) return;
    const color = el.customNoteColor.value;
    if (!currentFormNotes.some((n) => n.text === text)) {
      currentFormNotes.push({ text, color });
    }
    el.customNoteText.value = '';
    renderFormNotes();
  });

  el.customNoteText.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      el.btnAddCustomNote.click();
    }
  });

  el.selectedNotesPreview.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-note]');
    if (!btn) return;
    const idx = parseInt(btn.dataset.removeNote, 10);
    currentFormNotes.splice(idx, 1);
    renderFormNotes();
  });

  el.entryForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = el.entryName.value.trim();
    if (!name) return;

    const date = el.entryNoDate.checked ? '' : el.entryDate.value;
    const notes = currentFormNotes.map((n) => ({ ...n }));
    const editId = el.editingId.value;

    if (editId) {
      const idx = state.entries.findIndex((item) => item.id === editId);
      if (idx >= 0) {
        state.entries[idx] = {
          ...state.entries[idx],
          name,
          date,
          notes,
        };
      }
    } else {
      state.entries.push({
        id: uid(),
        name,
        date,
        notes,
        done: false,
      });
    }

    resetForm();
    renderAll();
    el.entryName.focus();
  });

  el.btnCancelEdit.addEventListener('click', resetForm);

  el.entriesList.addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit-id]');
    if (editBtn) {
      const id = editBtn.dataset.editId;
      const item = state.entries.find((x) => x.id === id);
      if (!item) return;

      el.editingId.value = item.id;
      el.entryName.value = item.name;
      if (item.date) {
        el.entryNoDate.checked = false;
        el.entryDate.disabled = false;
        el.dateInputWrap.classList.remove('disabled');
        el.entryDate.value = item.date;
      } else {
        el.entryNoDate.checked = true;
        el.entryDate.disabled = true;
        el.dateInputWrap.classList.add('disabled');
        el.entryDate.value = '';
      }
      updateDatePreview();
      currentFormNotes = (item.notes || []).map((n) => ({ ...n }));
      renderFormNotes();

      el.formHeading.textContent = 'تعديل حالة';
      el.btnSubmitEntry.textContent = '💾 حفظ التعديل';
      el.btnCancelEdit.classList.remove('hidden');
      el.entryName.focus();
      return;
    }

    const delBtn = e.target.closest('[data-delete-id]');
    if (delBtn) {
      const id = delBtn.dataset.deleteId;
      state.entries = state.entries.filter((x) => x.id !== id);
      if (el.editingId.value === id) resetForm();
      renderAll();
    }
  });

  // Toggle "تم" directly on the preview sheet
  el.sheetTbody.addEventListener('click', (e) => {
    const box = e.target.closest('[data-toggle-done]');
    if (!box) return;
    const id = box.dataset.toggleDone;
    const item = state.entries.find((x) => x.id === id);
    if (item) {
      item.done = !item.done;
      renderAll();
    }
  });

  el.btnLoadSample.addEventListener('click', () => {
    state.entries = SAMPLE_ENTRIES.map((item) => ({ ...item, notes: item.notes.map((n) => ({ ...n })) }));
    resetForm();
    renderAll();
  });

  el.btnClearAll.addEventListener('click', () => {
    if (state.entries.length === 0) return;
    if (confirm('هل أنت متأكد من مسح جميع الحالات من الجدول؟')) {
      state.entries = [];
      resetForm();
      renderAll();
    }
  });

  // Bulk Modal
  function openBulkModal() {
    el.bulkModal.classList.remove('hidden');
    el.bulkTextarea.focus();
  }
  function closeBulkModal() {
    el.bulkModal.classList.add('hidden');
  }

  el.btnBulkModal.addEventListener('click', openBulkModal);
  el.btnCloseBulk.addEventListener('click', closeBulkModal);
  el.btnCancelBulk.addEventListener('click', closeBulkModal);
  el.bulkModal.addEventListener('click', (e) => {
    if (e.target === el.bulkModal) closeBulkModal();
  });

  el.btnConfirmBulk.addEventListener('click', () => {
    const raw = el.bulkTextarea.value.trim();
    if (!raw) {
      closeBulkModal();
      return;
    }

    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    lines.forEach((line) => {
      const parts = line.split('|').map((p) => p.trim());
      const name = parts[0];
      if (!name) return;

      const date = parts[1] ? parseFlexibleDate(parts[1]) : '';
      const notesRaw = parts[2] || '';
      const notes = notesRaw
        ? notesRaw
            .split(/[،,]/)
            .map((n) => n.trim())
            .filter(Boolean)
            .map((text) => ({ text, color: detectNoteColor(text) }))
        : [];

      state.entries.push({
        id: uid(),
        name,
        date,
        notes,
        done: false,
      });
    });

    el.bulkTextarea.value = '';
    closeBulkModal();
    renderAll();
  });

  // Print PDF (Strict Single-Page Native Vector)
  function fitSheetToSinglePrintPage() {
    const sheet = document.getElementById('pdf-sheet');
    if (!sheet) return;
    // Printable A4 height at 96dpi with 6mm top/bottom margins (~285mm -> ~1077px, use 1030px safe threshold)
    const maxPrintHeightPx = 1030;
    const currentHeight = sheet.scrollHeight;
    if (currentHeight > maxPrintHeightPx) {
      const scale = Math.max(0.55, maxPrintHeightPx / currentHeight);
      sheet.style.zoom = String(scale);
    } else {
      sheet.style.zoom = '';
    }
  }

  function resetSheetPrintScale() {
    const sheet = document.getElementById('pdf-sheet');
    if (sheet) sheet.style.zoom = '';
  }

  window.addEventListener('beforeprint', fitSheetToSinglePrintPage);
  window.addEventListener('afterprint', resetSheetPrintScale);

  el.btnPrintPdf.addEventListener('click', () => {
    fitSheetToSinglePrintPage();
    window.print();
  });

  // Direct Download PDF (html2canvas + jsPDF, Strict Single A4 Page)
  el.btnDownloadPdf.addEventListener('click', async () => {
    if (!window.html2canvas || !window.jspdf) {
      fitSheetToSinglePrintPage();
      window.print();
      return;
    }

    const btn = el.btnDownloadPdf;
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span>⏳</span> جاري تجهيز الـ PDF...';

    const sheet = document.getElementById('pdf-sheet');
    const rowCount = state.entries.length;

    // Create offscreen exact-A4 wrapper (794px = 210mm at 96dpi, 1123px = 297mm)
    const offscreenHost = document.createElement('div');
    offscreenHost.style.position = 'fixed';
    offscreenHost.style.left = '-99999px';
    offscreenHost.style.top = '0';
    offscreenHost.style.width = '794px';
    offscreenHost.style.background = '#ffffff';
    offscreenHost.style.zIndex = '-1';

    const clone = sheet.cloneNode(true);
    clone.removeAttribute('id');
    clone.style.width = '794px';
    clone.style.maxWidth = '794px';
    clone.style.minHeight = '1123px';
    clone.style.height = rowCount > 0 && rowCount <= 16 ? '1123px' : 'auto';
    clone.style.boxShadow = 'none';
    clone.style.borderRadius = '0';
    clone.style.padding = '34px 36px 28px';

    offscreenHost.appendChild(clone);
    document.body.appendChild(offscreenHost);

    try {
      const canvas = await window.html2canvas(clone, {
        scale: 2.5,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        windowWidth: 794,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.96);
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 2; // 2mm minimal clean edge
      const availW = pageW - margin * 2;
      const availH = pageH - margin * 2;

      const ratio = Math.min(availW / canvas.width, availH / canvas.height);
      const drawW = canvas.width * ratio;
      const drawH = canvas.height * ratio;
      const offsetX = (pageW - drawW) / 2;
      const offsetY = margin;

      pdf.addImage(imgData, 'JPEG', offsetX, offsetY, drawW, drawH);

      const safeFilename = (state.title.trim() || 'كشف_الجوابات').replace(/[\\/:*?"<>|]/g, '_');
      pdf.save(`${safeFilename}.pdf`);
    } catch (err) {
      console.error('PDF generation failed, falling back to print:', err);
      fitSheetToSinglePrintPage();
      window.print();
    } finally {
      if (offscreenHost.parentNode) {
        offscreenHost.parentNode.removeChild(offscreenHost);
      }
      btn.disabled = false;
      btn.innerHTML = originalText;
    }
  });

  // Init
  loadState();
  el.reportTitle.value = state.title;
  el.reportSubtitle.value = state.subtitle;
  el.entryDate.value = new Date().toISOString().split('T')[0];
  updateDatePreview();
  renderFormNotes();
  renderAll();
})();
