/* ==========================================================================
   OrçaFácil Elétrica — Lógica Principal
   100% offline-friendly, sem dependências externas, pronto para celular e PC
   ========================================================================== */
(() => {
  'use strict';

  const STORAGE_KEY = 'cd_eletrica_v1';
  const STATUS_LABELS = {
    rascunho: 'Rascunho',
    enviado: 'Enviado',
    aprovado: 'Aprovado',
    concluido: 'Concluído',
    recusado: 'Recusado'
  };

  // ---------- Utilitários ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const brl = (value) => {
    const num = Number(value) || 0;
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const escapeHtml = (str) => String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const todayISO = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const formatDateBR = (iso) => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  };

  const addDaysISO = (iso, days) => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + (Number(days) || 0));
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  };

  const cleanPhoneForWhatsApp = (phone) => {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.length === 10 || digits.length === 11) return '55' + digits;
    return digits;
  };

  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  const showToast = (msg) => {
    const container = $('#toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 2800);
  };

  // ---------- Estado Global ----------
  const defaultProfile = () => ({
    name: 'Cauan Damasceno — Eletricista',
    subtitle: 'Eletricista Residencial, Predial e Comercial',
    phone: '',
    doc: '',
    city: 'Petrópolis - RJ',
    instagram: '@cauandamascenoeletricista22',
    cert: 'Atendimento rápido, seguro e com qualidade',
    pixKey: '',
    pixHolder: 'Cauan Damasceno',
    logoDataUrl: '',
    defaultValidity: 15,
    defaultDeadline: 'A combinar após aprovação',
    defaultWarranty: '90 dias sobre a mão de obra executada',
    defaultNotes: 'Serviço executado seguindo boas práticas e orientações da norma ABNT NBR 5410.'
  });

  const loadState = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          profile: { ...defaultProfile(), ...(parsed.profile || {}) },
          catalog: {
            services: parsed.catalog?.services || clone(window.DEFAULT_CATALOG.services),
            materials: parsed.catalog?.materials || clone(window.DEFAULT_CATALOG.materials)
          },
          clients: Array.isArray(parsed.clients) ? parsed.clients : [],
          quotes: Array.isArray(parsed.quotes) ? parsed.quotes : [],
          seqCounter: Number(parsed.seqCounter) || 1,
          draft: parsed.draft || null
        };
      }
    } catch (e) {
      console.warn('Falha ao carregar dados locais:', e);
    }
    return {
      profile: defaultProfile(),
      catalog: clone({
        services: window.DEFAULT_CATALOG.services,
        materials: window.DEFAULT_CATALOG.materials
      }),
      clients: [],
      quotes: [],
      seqCounter: 1,
      draft: null
    };
  };

  let state = loadState();
  let currentQuote = null;
  let pickerContext = { type: 'services', category: 'Todas', addedCount: 0 };
  let catalogManageType = 'services';
  let waModalStyle = 'full';
  let waModalQuote = null;

  const saveState = () => {
    try {
      state.draft = currentQuote;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Erro ao salvar no localStorage:', e);
      showToast('Atenção: espaço de armazenamento cheio. Tente usar uma logo menor.');
    }
  };

  const generateNextNumber = () => {
    const year = new Date().getFullYear();
    let num = state.seqCounter || 1;
    const existing = new Set(state.quotes.map(q => q.number));
    let candidate = `ORC-${year}-${String(num).padStart(3, '0')}`;
    while (existing.has(candidate)) {
      num += 1;
      candidate = `ORC-${year}-${String(num).padStart(3, '0')}`;
    }
    return candidate;
  };

  const createBlankQuote = (presetClient = null) => {
    const p = state.profile;
    return {
      id: null, // null indica orçamento ainda não salvo no histórico
      number: generateNextNumber(),
      date: todayISO(),
      validityDays: Number(p.defaultValidity) || 15,
      status: 'rascunho',
      title: '',
      client: presetClient ? {
        id: presetClient.id || '',
        name: presetClient.name || '',
        phone: presetClient.phone || '',
        address: presetClient.address || '',
        notes: presetClient.notes || ''
      } : { id: '', name: '', phone: '', address: '', notes: '' },
      includeServices: true,
      services: [],
      materialsMode: 'priced', // 'priced' | 'list_only' | 'none'
      materials: [],
      discountType: 'value', // 'value' | 'percent'
      discountValue: 0,
      paymentMethods: ['Pix', 'Dinheiro', 'Cartão de Crédito'],
      paymentTerms: '50% de entrada na aprovação e 50% na conclusão',
      entryPercent: 0,
      showPix: true,
      deadline: p.defaultDeadline || 'A combinar após aprovação',
      warranty: p.defaultWarranty || '90 dias sobre a mão de obra executada',
      notes: p.defaultNotes || ''
    };
  };

  // ---------- Cálculos Financeiros ----------
  const computeTotals = (q) => {
    const servicesSubtotal = q.includeServices
      ? q.services.reduce((sum, it) => sum + ((Number(it.qty) || 0) * (Number(it.price) || 0)), 0)
      : 0;

    const materialsSubtotal = q.materialsMode === 'priced'
      ? q.materials.reduce((sum, it) => sum + ((Number(it.qty) || 0) * (Number(it.price) || 0)), 0)
      : 0;

    const gross = servicesSubtotal + materialsSubtotal;
    const rawDisc = Math.max(0, Number(q.discountValue) || 0);
    const discountAmount = q.discountType === 'percent'
      ? gross * (Math.min(100, rawDisc) / 100)
      : Math.min(gross, rawDisc);

    const total = Math.max(0, gross - discountAmount);
    const entryPct = Math.max(0, Math.min(100, Number(q.entryPercent) || 0));
    const entryValue = entryPct > 0 ? total * (entryPct / 100) : 0;
    const restValue = entryPct > 0 ? Math.max(0, total - entryValue) : total;

    return {
      servicesSubtotal,
      materialsSubtotal,
      gross,
      discountAmount,
      total,
      entryPct,
      entryValue,
      restValue
    };
  };

  // ---------- Navegação entre Abas ----------
  const switchTab = (tabName) => {
    $$('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tabName}`));
    $$('.nav-btn, .mob-nav-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tabName));
    if (tabName === 'history') renderHistory();
    if (tabName === 'clients') renderClients();
    if (tabName === 'catalog') renderCatalogManager();
    if (tabName === 'profile') populateProfileForm();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openModal = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    }
  };

  const closeModal = (id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
    if ($$('.modal:not(.hidden)').length === 0) {
      document.body.style.overflow = '';
    }
  };

  // ---------- Cabeçalho e Setup Banner ----------
  const updateChrome = () => {
    const name = state.profile.name.trim();
    $('#topbar-company-name').textContent = name || 'Cauan Damasceno';
    const subEl = $('#topbar-subtitle');
    if (subEl) subEl.textContent = state.profile.subtitle || 'Eletricista Residencial, Predial e Comercial';
    $('#nav-history-count').textContent = state.quotes.length;
    $('#setup-banner').classList.toggle('hidden', Boolean(state.profile.phone && state.profile.pixKey));
  };

  // ---------- Renderização do Construtor de Orçamento ----------
  const renderClientPickerOptions = () => {
    const select = $('#q-client-picker');
    const sorted = [...state.clients].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    select.innerHTML = `<option value="">Selecionar cliente salvo (${sorted.length})...</option>` +
      sorted.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}${c.phone ? ' • ' + escapeHtml(c.phone) : ''}</option>`).join('');
  };

  const renderQuickNotes = () => {
    const wrap = $('#quick-notes-chips');
    wrap.innerHTML = window.DEFAULT_CATALOG.quickNotes.map((note, idx) =>
      `<button type="button" class="quick-note-btn" data-note-idx="${idx}">+ ${escapeHtml(note.length > 52 ? note.slice(0, 52) + '…' : note)}</button>`
    ).join('');
  };

  const renderItemsList = (type) => {
    const isServices = type === 'services';
    const items = isServices ? currentQuote.services : currentQuote.materials;
    const container = isServices ? $('#services-list') : $('#materials-list');
    const listOnly = !isServices && currentQuote.materialsMode === 'list_only';

    if (items.length === 0) {
      container.innerHTML = `<div class="empty-items">
        Nenhum item adicionado ainda. Use <b>+ Catálogo Rápido</b> ou <b>+ Item Livre</b> acima.
      </div>`;
      return;
    }

    container.innerHTML = items.map((item, idx) => {
      const sub = (Number(item.qty) || 0) * (Number(item.price) || 0);
      return `
        <div class="item-row ${listOnly ? 'list-only' : ''}" data-type="${type}" data-idx="${idx}">
          <div class="mini-field">
            <label>Descrição</label>
            <input type="text" data-field="name" value="${escapeHtml(item.name)}" placeholder="Descreva o ${isServices ? 'serviço' : 'material'}..." />
          </div>
          <div class="mini-field">
            <label>Unid.</label>
            <input type="text" data-field="unit" value="${escapeHtml(item.unit || 'un')}" placeholder="un" />
          </div>
          <div class="mini-field">
            <label>Qtd.</label>
            <input type="number" data-field="qty" min="0" step="0.5" value="${item.qty}" />
          </div>
          ${listOnly ? '' : `
            <div class="mini-field">
              <label>Valor Unit. (R$)</label>
              <input type="number" data-field="price" min="0" step="0.01" value="${item.price}" />
            </div>
            <div class="item-row-subtotal" data-subtotal>${brl(sub)}</div>
          `}
          <button type="button" class="btn-remove-row" data-remove-row title="Remover item" aria-label="Remover item">&times;</button>
        </div>
      `;
    }).join('');
  };

  const updateSummaryUI = () => {
    const t = computeTotals(currentQuote);
    const validUntil = addDaysISO(currentQuote.date, currentQuote.validityDays);
    $('#q-valid-until').value = formatDateBR(validUntil);

    // Subtotais de seções
    $('#services-count-label').textContent = `${currentQuote.services.length} ${currentQuote.services.length === 1 ? 'serviço' : 'serviços'}`;
    $('#services-subtotal').textContent = brl(t.servicesSubtotal);

    $('#materials-count-label').textContent = `${currentQuote.materials.length} ${currentQuote.materials.length === 1 ? 'material' : 'materiais'}`;
    $('#materials-subtotal').textContent = brl(t.materialsSubtotal);
    $('#materials-subtotal-wrap').classList.toggle('hidden', currentQuote.materialsMode !== 'priced');

    // Sidebar e barra mobile
    $('#sum-row-services').classList.toggle('hidden', !currentQuote.includeServices);
    $('#sum-services').textContent = brl(t.servicesSubtotal);

    $('#sum-row-materials').classList.toggle('hidden', currentQuote.materialsMode !== 'priced');
    $('#sum-materials').textContent = brl(t.materialsSubtotal);

    $('#sum-row-discount').classList.toggle('hidden', t.discountAmount <= 0);
    $('#sum-discount').textContent = `- ${brl(t.discountAmount)}`;

    $('#sum-total').textContent = brl(t.total);
    $('#mobile-sum-total').textContent = brl(t.total);

    // Entrada / Sinal
    if (t.entryPct > 0 && t.total > 0) {
      $('#entry-preview-text').textContent = `Entrada ${brl(t.entryValue)}`;
      $('#sum-entry-box').classList.remove('hidden');
      $('#sum-entry-pct').textContent = t.entryPct;
      $('#sum-entry-val').textContent = brl(t.entryValue);
      $('#sum-rest-val').textContent = brl(t.restValue);
    } else {
      $('#entry-preview-text').textContent = 'Sem sinal';
      $('#sum-entry-box').classList.add('hidden');
    }

    // Status pill
    const pill = $('#summary-status-pill');
    pill.className = `pill pill-${currentQuote.status}`;
    pill.textContent = STATUS_LABELS[currentQuote.status] || 'Rascunho';

    // Indicador de edição
    const editLabel = $('#editing-mode-label');
    if (currentQuote.id) {
      editLabel.textContent = `Editando ${currentQuote.number}`;
      editLabel.className = 'pill pill-enviado';
      $('#autosave-hint').textContent = 'Clique em "Salvar no Histórico" para atualizar';
    } else {
      editLabel.textContent = 'Novo Orçamento';
      editLabel.className = 'pill pill-info';
      $('#autosave-hint').textContent = 'Rascunho salvo automaticamente no navegador';
    }

    saveState();
  };

  const renderMaterialsModeUI = () => {
    const mode = currentQuote.materialsMode;
    $$('[data-mat-mode]').forEach(btn => btn.classList.toggle('active', btn.dataset.matMode === mode));
    $('#materials-section-body').classList.toggle('hidden', mode === 'none');
    $('#materials-disabled-note').classList.toggle('hidden', mode !== 'none');

    if (mode === 'priced') {
      $('#materials-mode-desc').textContent = 'Os valores dos materiais serão mostrados separados e somados ao total.';
    } else if (mode === 'list_only') {
      $('#materials-mode-desc').textContent = 'Modo Lista de Compras: os itens saem organizados no orçamento sem preço (cliente compra na loja).';
    }
    renderItemsList('materials');
  };

  const renderServicesToggleUI = () => {
    const on = currentQuote.includeServices;
    $('#toggle-services').checked = on;
    $('#services-section-body').classList.toggle('hidden', !on);
    $('#services-actions-bar').classList.toggle('hidden', !on);
    $('#services-disabled-note').classList.toggle('hidden', on);
  };

  const populateBuilderForm = () => {
    const q = currentQuote;
    $('#q-number').value = q.number;
    $('#q-date').value = q.date;
    $('#q-validity-days').value = q.validityDays;
    $('#q-status').value = q.status;
    $('#q-title').value = q.title;

    $('#c-name').value = q.client.name;
    $('#c-phone').value = q.client.phone;
    $('#c-address').value = q.client.address;
    $('#c-notes').value = q.client.notes;
    renderClientPickerOptions();

    renderServicesToggleUI();
    renderItemsList('services');
    renderMaterialsModeUI();

    $('#q-discount-type').value = q.discountType;
    $('#q-discount-value').value = q.discountValue;
    $('#q-deadline').value = q.deadline;
    $('#q-warranty').value = q.warranty;
    $('#q-payment-terms').value = q.paymentTerms;
    $('#q-entry-percent').value = q.entryPercent;
    $('#q-show-pix').checked = Boolean(q.showPix);
    $('#q-notes').value = q.notes;

    $$('#payment-methods-group input[type="checkbox"]').forEach(cb => {
      cb.checked = q.paymentMethods.includes(cb.value);
    });

    updateSummaryUI();
  };

  // ---------- Salvar Orçamento & Cliente ----------
  const upsertClientFromQuote = (clientData) => {
    const name = (clientData.name || '').trim();
    if (!name) return null;

    let found = null;
    if (clientData.id) {
      found = state.clients.find(c => c.id === clientData.id);
    }
    if (!found) {
      found = state.clients.find(c => c.name.toLowerCase() === name.toLowerCase());
    }

    if (found) {
      found.name = name;
      if (clientData.phone) found.phone = clientData.phone.trim();
      if (clientData.address) found.address = clientData.address.trim();
      if (clientData.notes) found.notes = clientData.notes.trim();
      return found.id;
    } else {
      const newClient = {
        id: uid('cli'),
        name,
        phone: (clientData.phone || '').trim(),
        address: (clientData.address || '').trim(),
        notes: (clientData.notes || '').trim(),
        createdAt: new Date().toISOString()
      };
      state.clients.unshift(newClient);
      return newClient.id;
    }
  };

  const saveCurrentQuote = (silent = false) => {
    if (!currentQuote.client.name.trim()) {
      showToast('Informe pelo menos o nome do cliente antes de salvar.');
      $('#c-name').focus();
      return false;
    }

    if ($('#c-save-client').checked) {
      const cid = upsertClientFromQuote(currentQuote.client);
      if (cid) currentQuote.client.id = cid;
    }

    const now = new Date().toISOString();
    if (currentQuote.id) {
      const idx = state.quotes.findIndex(q => q.id === currentQuote.id);
      const snapshot = { ...clone(currentQuote), updatedAt: now };
      if (idx >= 0) {
        state.quotes[idx] = snapshot;
      } else {
        state.quotes.unshift(snapshot);
      }
    } else {
      currentQuote.id = uid('orc');
      const snapshot = { ...clone(currentQuote), createdAt: now, updatedAt: now };
      state.quotes.unshift(snapshot);
      state.seqCounter = (Number(state.seqCounter) || 1) + 1;
    }

    renderClientPickerOptions();
    updateChrome();
    updateSummaryUI();
    if (!silent) showToast(`Orçamento ${currentQuote.number} salvo no histórico!`);
    return true;
  };

  // ---------- Modal Catálogo Rápido ----------
  const openCatalogPicker = (type) => {
    pickerContext = { type, category: 'Todas', addedCount: 0 };
    $('#picker-modal-title').textContent = type === 'services'
      ? 'Catálogo Rápido — Mão de Obra / Serviços'
      : 'Catálogo Rápido — Materiais Elétricos';
    $('#picker-search').value = '';
    $('#picker-added-feedback').textContent = 'Toque nos itens para adicionar ao orçamento';
    renderCatalogPicker();
    openModal('modal-catalog-picker');
  };

  const renderCatalogPicker = () => {
    const items = state.catalog[pickerContext.type] || [];
    const cats = ['Todas', ...Array.from(new Set(items.map(i => i.category || 'Geral')))];
    const search = ($('#picker-search').value || '').trim().toLowerCase();

    $('#picker-categories').innerHTML = cats.map(cat =>
      `<button type="button" class="cat-chip ${cat === pickerContext.category ? 'active' : ''}" data-pick-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
    ).join('');

    const filtered = items.filter(it => {
      const matchCat = pickerContext.category === 'Todas' || (it.category || 'Geral') === pickerContext.category;
      const matchSearch = !search || it.name.toLowerCase().includes(search) || (it.category || '').toLowerCase().includes(search);
      return matchCat && matchSearch;
    });

    const listEl = $('#picker-items-list');
    if (filtered.length === 0) {
      listEl.innerHTML = '<div class="empty-items">Nenhum item encontrado com esse filtro.</div>';
      return;
    }

    const hidePrice = pickerContext.type === 'materials' && currentQuote.materialsMode === 'list_only';
    listEl.innerHTML = filtered.map(it => `
      <div class="picker-row" data-pick-id="${escapeHtml(it.id)}">
        <div class="picker-row-info">
          <strong>${escapeHtml(it.name)}</strong>
          <span>${escapeHtml(it.category || 'Geral')} • Unidade: ${escapeHtml(it.unit || 'un')}</span>
        </div>
        <div class="header-tools">
          ${hidePrice ? '' : `<span class="price-tag">${brl(it.price)}</span>`}
          <span class="btn btn-amber btn-sm">+ Adicionar</span>
        </div>
      </div>
    `).join('');
  };

  // ---------- Geração da Mensagem WhatsApp ----------
  const buildWhatsAppMessage = (q, style = 'full') => {
    const p = state.profile;
    const t = computeTotals(q);
    const validUntil = formatDateBR(addDaysISO(q.date, q.validityDays));
    const profName = p.name.trim() || 'Serviços Elétricos';
    const clientFirst = (q.client.name || '').trim().split(' ')[0] || 'Cliente';

    if (style === 'short') {
      const lines = [];
      lines.push(`Olá, *${clientFirst}*! Tudo bem?`);
      lines.push(`Segue o orçamento *${q.number}*${q.title ? ` referente a: _${q.title}_` : ''}.`);
      lines.push('');
      if (q.includeServices && q.services.length > 0) {
        lines.push(`• Mão de obra: *${brl(t.servicesSubtotal)}*`);
      }
      if (q.materialsMode === 'priced' && q.materials.length > 0) {
        lines.push(`• Materiais: *${brl(t.materialsSubtotal)}*`);
      } else if (q.materialsMode === 'list_only' && q.materials.length > 0) {
        lines.push(`• Materiais: *Lista inclusa no PDF (por conta do cliente)*`);
      } else if (q.materialsMode === 'none') {
        lines.push(`• Materiais: *Por conta do cliente*`);
      }
      if (t.discountAmount > 0) {
        lines.push(`• Desconto: -${brl(t.discountAmount)}`);
      }
      lines.push(`*TOTAL GERAL: ${brl(t.total)}*`);
      lines.push('');
      if (q.paymentTerms) lines.push(`💳 *Pagamento:* ${q.paymentTerms}`);
      if (q.deadline) lines.push(`⏱️ *Prazo:* ${q.deadline}`);
      lines.push(`📅 *Validade:* até ${validUntil}`);
      if (q.warranty) lines.push(`🛡️ *Garantia:* ${q.warranty}`);
      lines.push('');
      lines.push('Estou enviando o *PDF detalhado* logo abaixo. Qualquer dúvida ou ajuste, estou à disposição para agendarmos!');
      lines.push(`— *${profName}*${p.phone ? ` | ${p.phone}` : ''}`);
      return lines.join('\n');
    }

    // Modo completo
    const lines = [];
    lines.push(`⚡ *ORÇAMENTO ${q.number}*`);
    lines.push(`*${profName}*${p.subtitle ? `\n_${p.subtitle}_` : ''}`);
    lines.push('━━━━━━━━━━━━━━━━━━━━');
    lines.push(`👤 *Cliente:* ${q.client.name || 'A informar'}`);
    if (q.client.address) lines.push(`📍 *Local:* ${q.client.address}`);
    if (q.title) lines.push(`🔧 *Serviço:* ${q.title}`);
    lines.push(`📅 *Data:* ${formatDateBR(q.date)} | *Válido até:* ${validUntil}`);

    if (q.includeServices && q.services.length > 0) {
      lines.push('');
      lines.push('*🔧 MÃO DE OBRA / SERVIÇOS*');
      q.services.forEach((it, idx) => {
        const sub = (Number(it.qty) || 0) * (Number(it.price) || 0);
        lines.push(`${idx + 1}. ${it.name || 'Serviço'} (${it.qty} ${it.unit || 'un'}) — *${brl(sub)}*`);
      });
      lines.push(`_Subtotal Mão de Obra: ${brl(t.servicesSubtotal)}_`);
    }

    if (q.materialsMode === 'priced' && q.materials.length > 0) {
      lines.push('');
      lines.push('*📦 MATERIAIS ELÉTRICOS*');
      q.materials.forEach((it, idx) => {
        const sub = (Number(it.qty) || 0) * (Number(it.price) || 0);
        lines.push(`${idx + 1}. ${it.name || 'Material'} (${it.qty} ${it.unit || 'un'}) — *${brl(sub)}*`);
      });
      lines.push(`_Subtotal Materiais: ${brl(t.materialsSubtotal)}_`);
    } else if (q.materialsMode === 'list_only' && q.materials.length > 0) {
      lines.push('');
      lines.push('*📋 LISTA DE MATERIAIS (por conta do cliente)*');
      q.materials.forEach((it, idx) => {
        lines.push(`${idx + 1}. ${it.name || 'Material'} — ${it.qty} ${it.unit || 'un'}`);
      });
    } else if (q.materialsMode === 'none') {
      lines.push('');
      lines.push('*📦 Materiais:* Não inclusos (por conta do cliente).');
    }

    lines.push('');
    lines.push('━━━━━━━━━━━━━━━━━━━━');
    if (t.discountAmount > 0) {
      lines.push(`Subtotal: ${brl(t.gross)}`);
      lines.push(`Desconto: -${brl(t.discountAmount)}`);
    }
    lines.push(`💰 *TOTAL GERAL: ${brl(t.total)}*`);
    if (t.entryPct > 0 && t.total > 0) {
      lines.push(`   • Entrada (${t.entryPct}%): *${brl(t.entryValue)}*`);
      lines.push(`   • Restante na entrega: *${brl(t.restValue)}*`);
    }
    lines.push('━━━━━━━━━━━━━━━━━━━━');

    if (q.paymentMethods.length > 0) {
      lines.push(`💳 *Formas de pagamento:* ${q.paymentMethods.join(', ')}`);
    }
    if (q.paymentTerms) {
      lines.push(`📌 *Condição:* ${q.paymentTerms}`);
    }
    if (q.showPix && p.pixKey) {
      lines.push(`🔑 *Chave Pix:* ${p.pixKey}${p.pixHolder ? ` (${p.pixHolder})` : ''}`);
    }
    if (q.deadline) lines.push(`⏱️ *Prazo estimado:* ${q.deadline}`);
    if (q.warranty) lines.push(`🛡️ *Garantia:* ${q.warranty}`);

    if (q.notes && q.notes.trim()) {
      lines.push('');
      lines.push(`📝 *Observações:*\n${q.notes.trim()}`);
    }

    lines.push('');
    lines.push(`Qualquer dúvida estou à disposição!`);
    if (p.phone) lines.push(`📞 ${profName} — ${p.phone}`);
    if (p.instagram) lines.push(`📸 Instagram: ${p.instagram}`);

    return lines.join('\n');
  };

  const openWhatsAppModal = (quoteObj) => {
    waModalQuote = clone(quoteObj);
    waModalStyle = 'full';
    $$('#wa-format-tabs .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.waStyle === 'full'));
    $('#wa-phone-override').value = waModalQuote.client.phone || '';
    $('#wa-preview-text').value = buildWhatsAppMessage(waModalQuote, 'full');
    openModal('modal-whatsapp');
  };

  // ---------- Geração do Documento PDF / A4 ----------
  const buildPdfHtml = (q) => {
    const p = state.profile;
    const t = computeTotals(q);
    const validUntil = formatDateBR(addDaysISO(q.date, q.validityDays));
    const profName = p.name.trim() || 'Serviços Elétricos';

    const metaBits = [];
    if (p.phone) metaBits.push(`<span><b>WhatsApp:</b> ${escapeHtml(p.phone)}</span>`);
    if (p.instagram) metaBits.push(`<span><b>Instagram:</b> ${escapeHtml(p.instagram)}</span>`);
    if (p.city) metaBits.push(`<span><b>Região:</b> ${escapeHtml(p.city)}</span>`);
    if (p.doc) metaBits.push(`<span><b>CPF/CNPJ:</b> ${escapeHtml(p.doc)}</span>`);
    if (p.cert) metaBits.push(`<span>${escapeHtml(p.cert)}</span>`);

    const logoBlock = p.logoDataUrl
      ? `<img src="${p.logoDataUrl}" alt="Logo" class="pdf-logo" />`
      : `<img src="icon.svg" alt="Logo CD" class="pdf-logo" />`;

    const servicesHtml = (q.includeServices && q.services.length > 0) ? `
      <div class="pdf-section">
        <h3 class="pdf-section-title">Mão de Obra / Serviços</h3>
        <table class="pdf-table">
          <thead>
            <tr>
              <th style="width: 34px" class="center">#</th>
              <th>Descrição do Serviço</th>
              <th style="width: 68px" class="center">Unid.</th>
              <th style="width: 64px" class="center">Qtd.</th>
              <th style="width: 100px" class="num">Valor Unit.</th>
              <th style="width: 105px" class="num">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${q.services.map((it, i) => `
              <tr>
                <td class="center">${i + 1}</td>
                <td>${escapeHtml(it.name || 'Serviço elétrico')}</td>
                <td class="center">${escapeHtml(it.unit || 'un')}</td>
                <td class="center">${escapeHtml(it.qty)}</td>
                <td class="num">${brl(it.price)}</td>
                <td class="num"><b>${brl((Number(it.qty) || 0) * (Number(it.price) || 0))}</b></td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="5" class="num">Subtotal Mão de Obra</td>
              <td class="num">${brl(t.servicesSubtotal)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    ` : '';

    let materialsHtml = '';
    if (q.materialsMode === 'priced' && q.materials.length > 0) {
      materialsHtml = `
        <div class="pdf-section">
          <h3 class="pdf-section-title">Materiais Elétricos</h3>
          <table class="pdf-table">
            <thead>
              <tr>
                <th style="width: 34px" class="center">#</th>
                <th>Descrição do Material</th>
                <th style="width: 68px" class="center">Unid.</th>
                <th style="width: 64px" class="center">Qtd.</th>
                <th style="width: 100px" class="num">Valor Unit.</th>
                <th style="width: 105px" class="num">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              ${q.materials.map((it, i) => `
                <tr>
                  <td class="center">${i + 1}</td>
                  <td>${escapeHtml(it.name || 'Material elétrico')}</td>
                  <td class="center">${escapeHtml(it.unit || 'un')}</td>
                  <td class="center">${escapeHtml(it.qty)}</td>
                  <td class="num">${brl(it.price)}</td>
                  <td class="num"><b>${brl((Number(it.qty) || 0) * (Number(it.price) || 0))}</b></td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="5" class="num">Subtotal Materiais</td>
                <td class="num">${brl(t.materialsSubtotal)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    } else if (q.materialsMode === 'list_only' && q.materials.length > 0) {
      materialsHtml = `
        <div class="pdf-section">
          <h3 class="pdf-section-title">Lista de Materiais Sugerida (Por Conta do Cliente)</h3>
          <table class="pdf-table">
            <thead>
              <tr>
                <th style="width: 36px" class="center">#</th>
                <th>Material</th>
                <th style="width: 85px" class="center">Unidade</th>
                <th style="width: 85px" class="center">Quantidade</th>
              </tr>
            </thead>
            <tbody>
              ${q.materials.map((it, i) => `
                <tr>
                  <td class="center">${i + 1}</td>
                  <td>${escapeHtml(it.name || 'Material elétrico')}</td>
                  <td class="center">${escapeHtml(it.unit || 'un')}</td>
                  <td class="center"><b>${escapeHtml(it.qty)}</b></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (q.materialsMode === 'none') {
      materialsHtml = `
        <div class="pdf-note-banner">
          <b>Materiais:</b> Este orçamento refere-se exclusivamente à mão de obra. Os materiais elétricos ficam por conta do cliente.
        </div>
      `;
    }

    const pixBlock = (q.showPix && p.pixKey) ? `
      <div class="pdf-pix-box">
        <b>Dados para Pagamento via Pix:</b><br/>
        Chave: <b>${escapeHtml(p.pixKey)}</b>${p.pixHolder ? ` — ${escapeHtml(p.pixHolder)}` : ''}
      </div>
    ` : '';

    return `
      <div class="pdf-doc">
        <div class="pdf-header">
          <div class="pdf-brand">
            ${logoBlock}
            <div>
              <h1 class="pdf-company-name">${escapeHtml(profName)}</h1>
              ${p.subtitle ? `<p class="pdf-company-sub">${escapeHtml(p.subtitle)}</p>` : ''}
              <div class="pdf-company-meta">${metaBits.join('')}</div>
            </div>
          </div>
          <div class="pdf-quote-box">
            <div class="pdf-doc-title">Orçamento</div>
            <div class="pdf-doc-num">${escapeHtml(q.number)}</div>
            <div class="pdf-doc-dates">
              Emissão: <b>${formatDateBR(q.date)}</b><br/>
              Validade: <b>${validUntil}</b>
            </div>
          </div>
        </div>

        <div class="pdf-client-box">
          <div class="pdf-box-label">Dados do Cliente</div>
          <div class="pdf-client-grid">
            <div><b>Cliente:</b> ${escapeHtml(q.client.name || 'Não informado')}</div>
            <div><b>Telefone:</b> ${escapeHtml(q.client.phone || 'Não informado')}</div>
            ${q.client.address ? `<div style="grid-column: 1 / -1"><b>Local / Endereço:</b> ${escapeHtml(q.client.address)}</div>` : ''}
            ${q.client.notes ? `<div style="grid-column: 1 / -1"><b>Referência:</b> ${escapeHtml(q.client.notes)}</div>` : ''}
          </div>
          ${q.title ? `<div class="pdf-service-title"><b>Objeto do Orçamento:</b> ${escapeHtml(q.title)}</div>` : ''}
        </div>

        ${servicesHtml}
        ${materialsHtml}

        <div class="pdf-totals-grid">
          <div class="pdf-conditions-box">
            <div class="pdf-box-label">Condições, Prazo e Garantia</div>
            ${q.paymentMethods.length ? `<p><b>Formas de pagamento:</b> ${escapeHtml(q.paymentMethods.join(', '))}</p>` : ''}
            ${q.paymentTerms ? `<p><b>Condição:</b> ${escapeHtml(q.paymentTerms)}</p>` : ''}
            ${q.deadline ? `<p><b>Prazo de execução:</b> ${escapeHtml(q.deadline)}</p>` : ''}
            ${q.warranty ? `<p><b>Garantia:</b> ${escapeHtml(q.warranty)}</p>` : ''}
            ${pixBlock}
          </div>

          <div class="pdf-totals-box">
            ${q.includeServices ? `<div class="pdf-tot-row"><span>Mão de Obra</span><span>${brl(t.servicesSubtotal)}</span></div>` : ''}
            ${q.materialsMode === 'priced' ? `<div class="pdf-tot-row"><span>Materiais</span><span>${brl(t.materialsSubtotal)}</span></div>` : ''}
            ${t.discountAmount > 0 ? `<div class="pdf-tot-row" style="color:#15803D"><span>Desconto</span><span>- ${brl(t.discountAmount)}</span></div>` : ''}
            <div class="pdf-tot-row pdf-tot-grand">
              <span>TOTAL GERAL</span>
              <span>${brl(t.total)}</span>
            </div>
            ${(t.entryPct > 0 && t.total > 0) ? `
              <div class="pdf-tot-row pdf-tot-entry">
                <span>Sinal (${t.entryPct}%)</span>
                <span>${brl(t.entryValue)}</span>
              </div>
              <div class="pdf-tot-row">
                <span>Restante na entrega</span>
                <span><b>${brl(t.restValue)}</b></span>
              </div>
            ` : ''}
          </div>
        </div>

        ${(q.notes && q.notes.trim()) ? `
          <div class="pdf-notes-box">
            <div class="pdf-box-label">Observações Importantes</div>
            ${escapeHtml(q.notes.trim())}
          </div>
        ` : ''}

        <div class="pdf-signatures">
          <div class="pdf-sig-line">
            <b>${escapeHtml(profName)}</b><br/>
            Responsável pelo Orçamento
          </div>
          <div class="pdf-sig-line">
            <b>${escapeHtml(q.client.name || 'Cliente')}</b><br/>
            De acordo / Aprovação do Cliente — Data: ___/___/_____
          </div>
        </div>
      </div>
    `;
  };

  let activePdfQuote = null;
  const openPdfPreview = (quoteObj) => {
    activePdfQuote = clone(quoteObj);
    const html = buildPdfHtml(activePdfQuote);
    $('#pdf-preview-container').innerHTML = html;
    $('#print-area').innerHTML = html;
    openModal('modal-pdf-preview');
  };

  const triggerPdfPrint = () => {
    if (!activePdfQuote) return;
    const prevTitle = document.title;
    const safeClient = (activePdfQuote.client.name || 'Cliente').replace(/[^a-zA-Z0-9À-ÿ _-]/g, '').trim().replace(/\s+/g, '_');
    document.title = `${activePdfQuote.number}_${safeClient}`;
    window.print();
    setTimeout(() => { document.title = prevTitle; }, 800);
  };

  // ---------- Histórico ----------
  const renderHistory = () => {
    const search = ($('#history-search').value || '').trim().toLowerCase();
    const statusFilter = $('#history-status-filter').value;

    // Estatísticas
    let approvedVal = 0, approvedCount = 0, openVal = 0, openCount = 0;
    state.quotes.forEach(q => {
      const tot = computeTotals(q).total;
      if (q.status === 'aprovado' || q.status === 'concluido') {
        approvedVal += tot;
        approvedCount += 1;
      } else if (q.status === 'enviado' || q.status === 'rascunho') {
        openVal += tot;
        openCount += 1;
      }
    });

    $('#stat-total-count').textContent = state.quotes.length;
    $('#stat-approved-val').textContent = brl(approvedVal);
    $('#stat-approved-count').textContent = `${approvedCount} ${approvedCount === 1 ? 'orçamento' : 'orçamentos'}`;
    $('#stat-open-val').textContent = brl(openVal);
    $('#stat-open-count').textContent = `${openCount} ${openCount === 1 ? 'orçamento' : 'orçamentos'}`;

    const filtered = state.quotes.filter(q => {
      const matchStatus = statusFilter === 'all' || q.status === statusFilter;
      const hay = `${q.number} ${q.client?.name || ''} ${q.title || ''} ${q.client?.address || ''}`.toLowerCase();
      return matchStatus && (!search || hay.includes(search));
    });

    const listEl = $('#history-list');
    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="card empty-items">
        ${state.quotes.length === 0
          ? 'Você ainda não salvou nenhum orçamento no histórico. Monte o primeiro na aba <b>Orçamento</b> e clique em <b>Salvar no Histórico</b>!'
          : 'Nenhum orçamento encontrado com esse filtro.'}
      </div>`;
      return;
    }

    listEl.innerHTML = filtered.map(q => {
      const t = computeTotals(q);
      const validUntil = formatDateBR(addDaysISO(q.date, q.validityDays));
      return `
        <div class="quote-card" data-quote-id="${escapeHtml(q.id)}">
          <div class="quote-card-info">
            <div class="quote-card-top">
              <span class="quote-num">${escapeHtml(q.number)}</span>
              <span class="pill pill-${escapeHtml(q.status)}">${escapeHtml(STATUS_LABELS[q.status] || q.status)}</span>
              <span class="muted text-xs">Data: ${formatDateBR(q.date)} • Válido até ${validUntil}</span>
            </div>
            <div class="quote-client">${escapeHtml(q.client?.name || 'Cliente sem nome')}</div>
            <div class="quote-meta">
              ${q.title ? `${escapeHtml(q.title)} • ` : ''}
              ${q.includeServices ? `Mão de obra: ${brl(t.servicesSubtotal)}` : ''}
              ${q.materialsMode === 'priced' ? ` • Materiais: ${brl(t.materialsSubtotal)}` : q.materialsMode === 'list_only' ? ' • Lista de materiais inclusa' : ' • Sem materiais'}
            </div>
          </div>

          <div class="quote-card-right">
            <div class="quote-total-big">${brl(t.total)}</div>
            <div class="quote-actions">
              <select class="status-select" data-hist-status="${escapeHtml(q.id)}" aria-label="Mudar status">
                ${Object.entries(STATUS_LABELS).map(([k, v]) => `<option value="${k}" ${q.status === k ? 'selected' : ''}>${v}</option>`).join('')}
              </select>
              <button class="btn btn-outline btn-sm" data-hist-action="edit">Editar</button>
              <button class="btn btn-primary btn-sm" data-hist-action="pdf">PDF</button>
              <button class="btn btn-whatsapp btn-sm" data-hist-action="wa">WhatsApp</button>
              <button class="btn btn-ghost btn-sm" data-hist-action="dup" title="Criar cópia deste orçamento">Duplicar</button>
              <button class="btn btn-danger-ghost btn-sm" data-hist-action="del" title="Excluir orçamento">Excluir</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  };

  // ---------- Clientes ----------
  const renderClients = () => {
    const search = ($('#clients-search').value || '').trim().toLowerCase();
    const filtered = state.clients.filter(c => {
      const hay = `${c.name} ${c.phone || ''} ${c.address || ''} ${c.notes || ''}`.toLowerCase();
      return !search || hay.includes(search);
    });

    const listEl = $('#clients-list');
    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="card empty-items" style="grid-column: 1 / -1">
        ${state.clients.length === 0
          ? 'Nenhum cliente cadastrado ainda. Clientes preenchidos no orçamento são salvos aqui automaticamente!'
          : 'Nenhum cliente encontrado.'}
      </div>`;
      return;
    }

    listEl.innerHTML = filtered.map(c => {
      const count = state.quotes.filter(q => q.client?.id === c.id || (q.client?.name || '').toLowerCase() === c.name.toLowerCase()).length;
      const waPhone = cleanPhoneForWhatsApp(c.phone);
      return `
        <div class="client-card" data-client-id="${escapeHtml(c.id)}">
          <div>
            <h3>${escapeHtml(c.name)}</h3>
            ${c.phone ? `<p>📞 ${escapeHtml(c.phone)}</p>` : ''}
            ${c.address ? `<p>📍 ${escapeHtml(c.address)}</p>` : ''}
            ${c.notes ? `<p class="muted">📝 ${escapeHtml(c.notes)}</p>` : ''}
            <p class="muted text-xs mt-12">${count} ${count === 1 ? 'orçamento registrado' : 'orçamentos registrados'}</p>
          </div>
          <div class="client-card-actions">
            <button class="btn btn-amber btn-sm" data-cli-action="quote">+ Orçamento</button>
            ${waPhone ? `<a class="btn btn-whatsapp btn-sm" href="https://wa.me/${waPhone}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
            <button class="btn btn-outline btn-sm" data-cli-action="edit">Editar</button>
            <button class="btn btn-danger-ghost btn-sm" data-cli-action="del">Excluir</button>
          </div>
        </div>
      `;
    }).join('');
  };

  const openClientModal = (client = null) => {
    $('#client-modal-title').textContent = client ? 'Editar Cliente' : 'Novo Cliente';
    $('#cm-id').value = client ? client.id : '';
    $('#cm-name').value = client ? client.name : '';
    $('#cm-phone').value = client ? client.phone : '';
    $('#cm-address').value = client ? client.address : '';
    $('#cm-notes').value = client ? client.notes : '';
    openModal('modal-client-form');
  };

  // ---------- Gerenciador de Catálogo ----------
  const renderCatalogManager = () => {
    $$('#catalog-type-tabs .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.catType === catalogManageType));
    const search = ($('#catalog-manage-search').value || '').trim().toLowerCase();
    const items = state.catalog[catalogManageType] || [];
    const filtered = items.filter(i => !search || i.name.toLowerCase().includes(search) || (i.category || '').toLowerCase().includes(search));

    const container = $('#catalog-manage-list');
    if (filtered.length === 0) {
      container.innerHTML = '<div class="card empty-items">Nenhum item encontrado no catálogo.</div>';
      return;
    }

    const grouped = {};
    filtered.forEach(item => {
      const cat = item.category || 'Geral';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(item);
    });

    container.innerHTML = Object.entries(grouped).map(([cat, list]) => `
      <div>
        <div class="catalog-group-title">${escapeHtml(cat)} (${list.length})</div>
        <div class="cards-stack">
          ${list.map(it => `
            <div class="catalog-item-card" data-cat-id="${escapeHtml(it.id)}">
              <div class="catalog-item-main">
                <strong>${escapeHtml(it.name)}</strong>
                <span>Unidade padrão: ${escapeHtml(it.unit || 'un')}</span>
              </div>
              <div class="catalog-item-right">
                <span class="price-tag">${brl(it.price)}</span>
                <button class="btn btn-outline btn-sm" data-cat-action="edit">Editar</button>
                <button class="btn btn-danger-ghost btn-sm" data-cat-action="del">Excluir</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('');
  };

  const openCatalogItemModal = (type, item = null) => {
    $('#cat-modal-title').textContent = item ? 'Editar Item do Catálogo' : (type === 'services' ? 'Novo Serviço no Catálogo' : 'Novo Material no Catálogo');
    $('#catm-id').value = item ? item.id : '';
    $('#catm-type').value = type;
    $('#catm-category').value = item ? (item.category || '') : '';
    $('#catm-name').value = item ? item.name : '';
    $('#catm-unit').value = item ? (item.unit || 'un') : (type === 'services' ? 'serviço' : 'un');
    $('#catm-price').value = item ? item.price : 0;

    const cats = Array.from(new Set((state.catalog[type] || []).map(i => i.category).filter(Boolean)));
    $('#catm-category-list').innerHTML = cats.map(c => `<option value="${escapeHtml(c)}"></option>`).join('');
    openModal('modal-catalog-form');
  };

  // ---------- Perfil & Backup ----------
  const renderLogoPreview = () => {
    const box = $('#profile-logo-preview');
    if (state.profile.logoDataUrl) {
      box.innerHTML = `<img src="${state.profile.logoDataUrl}" alt="Logo" />`;
    } else {
      box.innerHTML = '<img src="icon.svg" alt="Logo padrão CD" />';
    }
  };

  const populateProfileForm = () => {
    const p = state.profile;
    $('#p-name').value = p.name || '';
    $('#p-subtitle').value = p.subtitle || '';
    $('#p-phone').value = p.phone || '';
    $('#p-doc').value = p.doc || '';
    $('#p-city').value = p.city || '';
    $('#p-instagram').value = p.instagram || '';
    $('#p-cert').value = p.cert || '';
    $('#p-pix-key').value = p.pixKey || '';
    $('#p-pix-holder').value = p.pixHolder || '';
    $('#p-default-validity').value = p.defaultValidity || 15;
    $('#p-default-deadline').value = p.defaultDeadline || '';
    $('#p-default-warranty').value = p.defaultWarranty || '';
    $('#p-default-notes').value = p.defaultNotes || '';
    renderLogoPreview();
  };

  const saveProfileForm = () => {
    state.profile.name = $('#p-name').value.trim();
    state.profile.subtitle = $('#p-subtitle').value.trim();
    state.profile.phone = $('#p-phone').value.trim();
    state.profile.doc = $('#p-doc').value.trim();
    state.profile.city = $('#p-city').value.trim();
    state.profile.instagram = $('#p-instagram').value.trim();
    state.profile.cert = $('#p-cert').value.trim();
    state.profile.pixKey = $('#p-pix-key').value.trim();
    state.profile.pixHolder = $('#p-pix-holder').value.trim();
    state.profile.defaultValidity = Number($('#p-default-validity').value) || 15;
    state.profile.defaultDeadline = $('#p-default-deadline').value.trim();
    state.profile.defaultWarranty = $('#p-default-warranty').value.trim();
    state.profile.defaultNotes = $('#p-default-notes').value.trim();
    saveState();
    updateChrome();
    showToast('Dados profissionais salvos com sucesso!');
  };

  const handleLogoFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 240;
        let w = img.width, h = img.height;
        if (w > maxSide || h > maxSide) {
          const ratio = Math.min(maxSide / w, maxSide / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        state.profile.logoDataUrl = canvas.toDataURL('image/png', 0.85);
        renderLogoPreview();
        saveState();
        showToast('Logo atualizada!');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const exportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'OrçaFácil Elétrica',
      version: 1,
      data: state
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_orcafacil_${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup baixado com sucesso!');
  };

  const importBackup = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        const imported = parsed.data || parsed;
        if (!imported.profile || !Array.isArray(imported.quotes)) {
          throw new Error('Formato inválido');
        }
        if (!confirm('Importar este backup vai substituir os dados atuais neste navegador. Deseja continuar?')) return;
        state = {
          profile: { ...defaultProfile(), ...imported.profile },
          catalog: imported.catalog || clone({ services: window.DEFAULT_CATALOG.services, materials: window.DEFAULT_CATALOG.materials }),
          clients: Array.isArray(imported.clients) ? imported.clients : [],
          quotes: Array.isArray(imported.quotes) ? imported.quotes : [],
          seqCounter: Number(imported.seqCounter) || 1,
          draft: null
        };
        currentQuote = createBlankQuote();
        saveState();
        updateChrome();
        populateBuilderForm();
        populateProfileForm();
        showToast('Backup importado com sucesso!');
      } catch (err) {
        showToast('Arquivo de backup inválido.');
      }
    };
    reader.readAsText(file);
  };

  // ---------- Exemplo Pronto para Demonstração ----------
  const fillDemoQuote = () => {
    currentQuote = createBlankQuote();
    currentQuote.title = 'Montagem de QDC com proteção DR/DPS e pontos dedicados';
    currentQuote.client = {
      id: '',
      name: 'Roberto Almeida',
      phone: '(24) 98845-1234',
      address: 'Rua Teresa, 412 - Alto da Serra, Petrópolis - RJ',
      notes: 'Imóvel comercial / acesso livre ao quadro geral'
    };
    currentQuote.includeServices = true;
    currentQuote.services = [
      { id: uid('row'), name: 'Montagem / reforma de QDC grande ou trifásico com barramento de cobre', unit: 'serviço', qty: 1, price: 1150 },
      { id: uid('row'), name: 'Instalação de IDR (DR) / DPS para proteção contra choques e surtos', unit: 'un', qty: 1, price: 160 },
      { id: uid('row'), name: 'Instalação de eletrocalha / perfilado metálico aparente', unit: 'm', qty: 6, price: 65 },
      { id: uid('row'), name: 'Instalação de painel de LED comercial (embutir / sobrepor)', unit: 'un', qty: 4, price: 85 }
    ];
    currentQuote.materialsMode = 'priced';
    currentQuote.materials = [
      { id: uid('row'), name: 'Quadro de distribuição embutir (12/16 disjuntores)', unit: 'un', qty: 1, price: 110 },
      { id: uid('row'), name: 'Interruptor Diferencial Residual (DR) 40A 30mA', unit: 'un', qty: 1, price: 135 },
      { id: uid('row'), name: 'Barramento de cobre / pente trifásico', unit: 'un', qty: 1, price: 85 },
      { id: uid('row'), name: 'Eletrocalha metálica perfurada 100x50mm (barra 3m)', unit: 'un', qty: 2, price: 95 },
      { id: uid('row'), name: 'Cabo flexível 2,5mm² (tomadas)', unit: 'm', qty: 40, price: 3.4 }
    ];
    currentQuote.discountType = 'value';
    currentQuote.discountValue = 60;
    currentQuote.paymentTerms = '50% de entrada na aprovação e 50% na conclusão';
    currentQuote.entryPercent = 50;
    currentQuote.deadline = '1 a 2 dias úteis';
    currentQuote.warranty = '90 dias sobre a mão de obra executada';
    currentQuote.notes = 'Serviço executado seguindo boas práticas e orientações da norma ABNT NBR 5410.\nAtendimento rápido, seguro e com qualidade.\nNão estão inclusos serviços de alvenaria ou pintura após a passagem de conduítes.';
    populateBuilderForm();
    showToast('Orçamento de exemplo preenchido! Clique em PDF ou WhatsApp para ver a prévia.');
  };

  // ---------- Event Listeners ----------
  const bindEvents = () => {
    // Navegação
    $$('.nav-btn, .mob-nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    $('#brand-home').addEventListener('click', () => switchTab('builder'));
    $('#btn-go-profile').addEventListener('click', () => switchTab('profile'));

    const startNewQuote = () => {
      currentQuote = createBlankQuote();
      populateBuilderForm();
      switchTab('builder');
      showToast('Novo orçamento iniciado.');
    };
    $('#btn-new-quote-top').addEventListener('click', startNewQuote);
    $('#btn-new-quote-hist').addEventListener('click', startNewQuote);

    $('#btn-load-demo').addEventListener('click', fillDemoQuote);
    $('#btn-clear-quote').addEventListener('click', () => {
      if (confirm('Deseja limpar todos os campos e começar um novo orçamento em branco?')) {
        startNewQuote();
      }
    });

    // Fechar modais
    $$('[data-close-modal]').forEach(el => {
      el.addEventListener('click', () => closeModal(el.dataset.closeModal));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        $$('.modal:not(.hidden)').forEach(m => closeModal(m.id));
      }
    });

    // Inputs do Construtor
    $('#q-number').addEventListener('input', (e) => { currentQuote.number = e.target.value; updateSummaryUI(); });
    $('#q-date').addEventListener('change', (e) => { currentQuote.date = e.target.value; updateSummaryUI(); });
    $('#q-validity-days').addEventListener('input', (e) => { currentQuote.validityDays = Number(e.target.value) || 1; updateSummaryUI(); });
    $('#q-status').addEventListener('change', (e) => { currentQuote.status = e.target.value; updateSummaryUI(); });
    $('#q-title').addEventListener('input', (e) => { currentQuote.title = e.target.value; saveState(); });

    $('#c-name').addEventListener('input', (e) => { currentQuote.client.name = e.target.value; saveState(); });
    $('#c-phone').addEventListener('input', (e) => { currentQuote.client.phone = e.target.value; saveState(); });
    $('#c-address').addEventListener('input', (e) => { currentQuote.client.address = e.target.value; saveState(); });
    $('#c-notes').addEventListener('input', (e) => { currentQuote.client.notes = e.target.value; saveState(); });

    $('#q-client-picker').addEventListener('change', (e) => {
      const cli = state.clients.find(c => c.id === e.target.value);
      if (!cli) return;
      currentQuote.client = { id: cli.id, name: cli.name, phone: cli.phone || '', address: cli.address || '', notes: cli.notes || '' };
      $('#c-name').value = cli.name;
      $('#c-phone').value = cli.phone || '';
      $('#c-address').value = cli.address || '';
      $('#c-notes').value = cli.notes || '';
      saveState();
      showToast(`Cliente ${cli.name} preenchido!`);
    });

    // Toggle serviços
    $('#toggle-services').addEventListener('change', (e) => {
      currentQuote.includeServices = e.target.checked;
      renderServicesToggleUI();
      updateSummaryUI();
    });

    // Modo materiais
    $$('[data-mat-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        currentQuote.materialsMode = btn.dataset.matMode;
        renderMaterialsModeUI();
        updateSummaryUI();
      });
    });

    // Adicionar linha livre
    $('#btn-add-service-row').addEventListener('click', () => {
      currentQuote.services.push({ id: uid('row'), name: '', unit: 'serviço', qty: 1, price: 0 });
      renderItemsList('services');
      updateSummaryUI();
      const inputs = $$('#services-list input[data-field="name"]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    });

    $('#btn-add-material-row').addEventListener('click', () => {
      currentQuote.materials.push({ id: uid('row'), name: '', unit: 'un', qty: 1, price: 0 });
      renderItemsList('materials');
      updateSummaryUI();
      const inputs = $$('#materials-list input[data-field="name"]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    });

    // Abrir Catálogo Rápido
    $('#btn-open-service-catalog').addEventListener('click', () => openCatalogPicker('services'));
    $('#btn-open-material-catalog').addEventListener('click', () => openCatalogPicker('materials'));

    // Delegação nos itens (serviços e materiais)
    const handleItemListInput = (e) => {
      const row = e.target.closest('.item-row');
      if (!row) return;
      const type = row.dataset.type;
      const idx = Number(row.dataset.idx);
      const field = e.target.dataset.field;
      const item = currentQuote[type][idx];
      if (!item || !field) return;

      item[field] = (field === 'qty' || field === 'price') ? (Number(e.target.value) || 0) : e.target.value;
      const subEl = $('[data-subtotal]', row);
      if (subEl) subEl.textContent = brl((Number(item.qty) || 0) * (Number(item.price) || 0));
      updateSummaryUI();
    };

    const handleItemListClick = (e) => {
      const btn = e.target.closest('[data-remove-row]');
      if (!btn) return;
      const row = btn.closest('.item-row');
      const type = row.dataset.type;
      const idx = Number(row.dataset.idx);
      currentQuote[type].splice(idx, 1);
      renderItemsList(type);
      updateSummaryUI();
    };

    $('#services-list').addEventListener('input', handleItemListInput);
    $('#services-list').addEventListener('click', handleItemListClick);
    $('#materials-list').addEventListener('input', handleItemListInput);
    $('#materials-list').addEventListener('click', handleItemListClick);

    // Desconto, Pagamento, Prazo, Garantia e Observações
    $('#q-discount-type').addEventListener('change', (e) => { currentQuote.discountType = e.target.value; updateSummaryUI(); });
    $('#q-discount-value').addEventListener('input', (e) => { currentQuote.discountValue = Number(e.target.value) || 0; updateSummaryUI(); });
    $('#q-deadline').addEventListener('input', (e) => { currentQuote.deadline = e.target.value; saveState(); });
    $('#q-warranty').addEventListener('input', (e) => { currentQuote.warranty = e.target.value; saveState(); });
    $('#q-payment-terms').addEventListener('input', (e) => { currentQuote.paymentTerms = e.target.value; saveState(); });
    $('#q-entry-percent').addEventListener('input', (e) => { currentQuote.entryPercent = Number(e.target.value) || 0; updateSummaryUI(); });
    $('#q-show-pix').addEventListener('change', (e) => { currentQuote.showPix = e.target.checked; saveState(); });
    $('#q-notes').addEventListener('input', (e) => { currentQuote.notes = e.target.value; saveState(); });

    $('#payment-methods-group').addEventListener('change', () => {
      currentQuote.paymentMethods = $$('#payment-methods-group input:checked').map(cb => cb.value);
      saveState();
    });

    $('#quick-notes-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-note-idx]');
      if (!btn) return;
      const note = window.DEFAULT_CATALOG.quickNotes[Number(btn.dataset.noteIdx)];
      if (!note) return;
      const cur = ($('#q-notes').value || '').trim();
      if (!cur.includes(note)) {
        const next = cur ? `${cur}\n${note}` : note;
        $('#q-notes').value = next;
        currentQuote.notes = next;
        saveState();
        showToast('Observação adicionada!');
      }
    });

    // Ações principais (Desktop e Mobile)
    $('#btn-save-quote').addEventListener('click', () => saveCurrentQuote(false));
    $('#btn-save-quote-mob').addEventListener('click', () => saveCurrentQuote(false));

    const handleOpenPdf = () => {
      if (currentQuote.client.name.trim()) saveCurrentQuote(true);
      openPdfPreview(currentQuote);
    };
    $('#btn-preview-pdf').addEventListener('click', handleOpenPdf);
    $('#btn-pdf-mob').addEventListener('click', handleOpenPdf);
    $('#btn-print-pdf').addEventListener('click', triggerPdfPrint);

    const handleOpenWa = () => {
      if (currentQuote.client.name.trim()) saveCurrentQuote(true);
      openWhatsAppModal(currentQuote);
    };
    $('#btn-whatsapp').addEventListener('click', handleOpenWa);
    $('#btn-wa-mob').addEventListener('click', handleOpenWa);

    // Modal Catálogo Rápido
    $('#picker-search').addEventListener('input', renderCatalogPicker);
    $('#picker-categories').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-cat]');
      if (!btn) return;
      pickerContext.category = btn.dataset.pickCat;
      renderCatalogPicker();
    });
    $('#picker-items-list').addEventListener('click', (e) => {
      const row = e.target.closest('[data-pick-id]');
      if (!row) return;
      const id = row.dataset.pickId;
      const item = (state.catalog[pickerContext.type] || []).find(i => i.id === id);
      if (!item) return;

      const list = currentQuote[pickerContext.type];
      const existing = list.find(r => r.name.toLowerCase() === item.name.toLowerCase());
      if (existing) {
        existing.qty = (Number(existing.qty) || 0) + 1;
      } else {
        list.push({
          id: uid('row'),
          name: item.name,
          unit: item.unit || 'un',
          qty: 1,
          price: Number(item.price) || 0
        });
      }

      pickerContext.addedCount += 1;
      $('#picker-added-feedback').textContent = `${pickerContext.addedCount} ${pickerContext.addedCount === 1 ? 'item adicionado' : 'itens adicionados'} nesta seleção`;
      renderItemsList(pickerContext.type);
      updateSummaryUI();
      showToast(`Adicionado: ${item.name}`);
    });

    // Modal WhatsApp
    $('#wa-format-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-wa-style]');
      if (!btn || !waModalQuote) return;
      waModalStyle = btn.dataset.waStyle;
      $$('#wa-format-tabs .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.waStyle === waModalStyle));
      $('#wa-preview-text').value = buildWhatsAppMessage(waModalQuote, waModalStyle);
    });

    $('#btn-copy-wa').addEventListener('click', async () => {
      const txt = $('#wa-preview-text').value;
      try {
        await navigator.clipboard.writeText(txt);
        showToast('Texto copiado! Agora é só colar no WhatsApp.');
      } catch {
        $('#wa-preview-text').select();
        document.execCommand('copy');
        showToast('Texto copiado!');
      }
    });

    $('#btn-open-wa').addEventListener('click', () => {
      const txt = $('#wa-preview-text').value;
      const phone = cleanPhoneForWhatsApp($('#wa-phone-override').value);
      const url = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(txt)}`
        : `https://wa.me/?text=${encodeURIComponent(txt)}`;
      window.open(url, '_blank', 'noopener');
    });

    // Histórico
    $('#history-search').addEventListener('input', renderHistory);
    $('#history-status-filter').addEventListener('change', renderHistory);

    $('#history-list').addEventListener('change', (e) => {
      const sel = e.target.closest('[data-hist-status]');
      if (!sel) return;
      const q = state.quotes.find(item => item.id === sel.dataset.histStatus);
      if (!q) return;
      q.status = sel.value;
      q.updatedAt = new Date().toISOString();
      if (currentQuote.id === q.id) currentQuote.status = q.status;
      saveState();
      renderHistory();
      showToast(`Status alterado para ${STATUS_LABELS[q.status]}.`);
    });

    $('#history-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hist-action]');
      if (!btn) return;
      const card = btn.closest('[data-quote-id]');
      const q = state.quotes.find(item => item.id === card.dataset.quoteId);
      if (!q) return;
      const action = btn.dataset.histAction;

      if (action === 'edit') {
        currentQuote = clone(q);
        populateBuilderForm();
        switchTab('builder');
        showToast(`Editando ${q.number}`);
      } else if (action === 'pdf') {
        openPdfPreview(q);
      } else if (action === 'wa') {
        openWhatsAppModal(q);
      } else if (action === 'dup') {
        const copy = clone(q);
        copy.id = null;
        copy.number = generateNextNumber();
        copy.date = todayISO();
        copy.status = 'rascunho';
        currentQuote = copy;
        populateBuilderForm();
        switchTab('builder');
        showToast(`Orçamento duplicado como ${copy.number}!`);
      } else if (action === 'del') {
        if (confirm(`Deseja excluir permanentemente o orçamento ${q.number}?`)) {
          state.quotes = state.quotes.filter(item => item.id !== q.id);
          if (currentQuote.id === q.id) currentQuote.id = null;
          saveState();
          updateChrome();
          renderHistory();
          showToast('Orçamento excluído.');
        }
      }
    });

    // Clientes
    $('#clients-search').addEventListener('input', renderClients);
    $('#btn-add-client').addEventListener('click', () => openClientModal(null));
    $('#btn-save-client-modal').addEventListener('click', () => {
      const id = $('#cm-id').value;
      const name = $('#cm-name').value.trim();
      if (!name) {
        showToast('Informe o nome do cliente.');
        $('#cm-name').focus();
        return;
      }
      const data = {
        name,
        phone: $('#cm-phone').value.trim(),
        address: $('#cm-address').value.trim(),
        notes: $('#cm-notes').value.trim()
      };
      if (id) {
        const idx = state.clients.findIndex(c => c.id === id);
        if (idx >= 0) state.clients[idx] = { ...state.clients[idx], ...data };
      } else {
        state.clients.unshift({ id: uid('cli'), ...data, createdAt: new Date().toISOString() });
      }
      saveState();
      renderClientPickerOptions();
      renderClients();
      closeModal('modal-client-form');
      showToast('Cliente salvo!');
    });

    $('#clients-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cli-action]');
      if (!btn) return;
      const card = btn.closest('[data-client-id]');
      const cli = state.clients.find(c => c.id === card.dataset.clientId);
      if (!cli) return;
      const action = btn.dataset.cliAction;

      if (action === 'quote') {
        currentQuote = createBlankQuote(cli);
        populateBuilderForm();
        switchTab('builder');
        showToast(`Novo orçamento iniciado para ${cli.name}!`);
      } else if (action === 'edit') {
        openClientModal(cli);
      } else if (action === 'del') {
        if (confirm(`Excluir o cliente "${cli.name}"? (Os orçamentos antigos serão mantidos.)`)) {
          state.clients = state.clients.filter(c => c.id !== cli.id);
          saveState();
          renderClientPickerOptions();
          renderClients();
          showToast('Cliente removido.');
        }
      }
    });

    // Catálogo Manager
    $('#catalog-type-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat-type]');
      if (!btn) return;
      catalogManageType = btn.dataset.catType;
      renderCatalogManager();
    });
    $('#catalog-manage-search').addEventListener('input', renderCatalogManager);
    $('#btn-add-catalog-item').addEventListener('click', () => openCatalogItemModal(catalogManageType, null));
    $('#btn-reset-catalog').addEventListener('click', () => {
      if (confirm('Restaurar todos os serviços e materiais para os valores padrão iniciais?')) {
        state.catalog = clone({
          services: window.DEFAULT_CATALOG.services,
          materials: window.DEFAULT_CATALOG.materials
        });
        saveState();
        renderCatalogManager();
        showToast('Catálogo restaurado para o padrão!');
      }
    });

    $('#btn-save-catalog-modal').addEventListener('click', () => {
      const id = $('#catm-id').value;
      const type = $('#catm-type').value || 'services';
      const name = $('#catm-name').value.trim();
      if (!name) {
        showToast('Informe a descrição do item.');
        $('#catm-name').focus();
        return;
      }
      const itemData = {
        category: $('#catm-category').value.trim() || 'Geral',
        name,
        unit: $('#catm-unit').value.trim() || 'un',
        price: Number($('#catm-price').value) || 0
      };
      if (id) {
        const idx = state.catalog[type].findIndex(i => i.id === id);
        if (idx >= 0) state.catalog[type][idx] = { ...state.catalog[type][idx], ...itemData };
      } else {
        state.catalog[type].unshift({ id: uid(type === 'services' ? 'srv' : 'mat'), ...itemData });
      }
      saveState();
      renderCatalogManager();
      closeModal('modal-catalog-form');
      showToast('Item salvo no catálogo!');
    });

    $('#catalog-manage-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat-action]');
      if (!btn) return;
      const card = btn.closest('[data-cat-id]');
      const item = (state.catalog[catalogManageType] || []).find(i => i.id === card.dataset.catId);
      if (!item) return;

      if (btn.dataset.catAction === 'edit') {
        openCatalogItemModal(catalogManageType, item);
      } else if (btn.dataset.catAction === 'del') {
        if (confirm(`Remover "${item.name}" do catálogo?`)) {
          state.catalog[catalogManageType] = state.catalog[catalogManageType].filter(i => i.id !== item.id);
          saveState();
          renderCatalogManager();
          showToast('Item removido do catálogo.');
        }
      }
    });

    // Perfil & Backup
    $('#btn-save-profile').addEventListener('click', saveProfileForm);
    $('#p-logo-input').addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) handleLogoFile(e.target.files[0]);
      e.target.value = '';
    });
    $('#btn-remove-logo').addEventListener('click', () => {
      state.profile.logoDataUrl = '';
      renderLogoPreview();
      saveState();
      showToast('Logo removida.');
    });
    $('#btn-export-backup').addEventListener('click', exportBackup);
    $('#input-import-backup').addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) importBackup(e.target.files[0]);
      e.target.value = '';
    });
  };

  // ---------- Inicialização ----------
  const init = () => {
    currentQuote = state.draft ? { ...createBlankQuote(), ...state.draft } : createBlankQuote();
    renderQuickNotes();
    updateChrome();
    populateBuilderForm();
    bindEvents();
  };

  document.addEventListener('DOMContentLoaded', init);
})();
