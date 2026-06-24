(function () {
  'use strict';

  const API_BASE = window.location.hostname === 'localhost' ? 'http://localhost:4000/api' : '/api';
  const todayIso = new Date().toISOString().slice(0, 10);

  const state = {
    currentUserId: localStorage.getItem('pokemonProfitApp.currentUserId') || null,
    currentUsername: localStorage.getItem('pokemonProfitApp.currentUsername') || null,
    currentView: 'dashboard',
    editingImage: '',
    search: '',
    status: 'all',
    inflationRate: 10,
    cards: [],
    publicUsers: [],
    authMessage: '',
    authLink: null,
    authPreviewUrl: null
  };

  const els = {
    authView: document.getElementById('authView'),
    appView: document.getElementById('appView'),
    loginTab: document.getElementById('loginTab'),
    registerTab: document.getElementById('registerTab'),
    viewPublicBtn: document.getElementById('viewPublicBtn'),
    loginForm: document.getElementById('loginForm'),
    registerForm: document.getElementById('registerForm'),
    forgotForm: document.getElementById('forgotForm'),
    resetForm: document.getElementById('resetForm'),
    confirmForm: document.getElementById('confirmForm'),
    authMessage: document.getElementById('authMessage'),
    loginEmail: document.getElementById('loginEmail'),
    loginPassword: document.getElementById('loginPassword'),
    forgotEmail: document.getElementById('forgotEmail'),
    resetEmail: document.getElementById('resetEmail'),
    resetToken: document.getElementById('resetToken'),
    resetPassword: document.getElementById('resetPassword'),
    confirmEmail: document.getElementById('confirmEmail'),
    confirmToken: document.getElementById('confirmToken'),
    registerName: document.getElementById('registerName'),
    registerEmail: document.getElementById('registerEmail'),
    registerPassword: document.getElementById('registerPassword'),
    sessionName: document.getElementById('sessionName'),
    logoutBtn: document.getElementById('logoutBtn'),
    navItems: Array.from(document.querySelectorAll('.nav-item')),
    viewEyebrow: document.getElementById('viewEyebrow'),
    viewTitle: document.getElementById('viewTitle'),
    newCardBtn: document.getElementById('newCardBtn'),
    dashboardView: document.getElementById('dashboardView'),
    cardsView: document.getElementById('cardsView'),
    publicView: document.getElementById('publicView'),
    accountView: document.getElementById('accountView'),
    metricInvested: document.getElementById('metricInvested'),
    metricCurrent: document.getElementById('metricCurrent'),
    metricRealized: document.getElementById('metricRealized'),
    metricPublic: document.getElementById('metricPublic'),
    recentCards: document.getElementById('recentCards'),
    inflationForm: document.getElementById('inflationForm'),
    inflationInput: document.getElementById('inflationInput'),
    searchInput: document.getElementById('searchInput'),
    statusFilter: document.getElementById('statusFilter'),
    cardsTable: document.getElementById('cardsTable'),
    publicDirectory: document.getElementById('publicDirectory'),
    accountUser: document.getElementById('accountUser'),
    accountCards: document.getElementById('accountCards'),
    accountPublicCards: document.getElementById('accountPublicCards'),
    cardDialog: document.getElementById('cardDialog'),
    cardForm: document.getElementById('cardForm'),
    dialogTitle: document.getElementById('dialogTitle'),
    closeDialogBtn: document.getElementById('closeDialogBtn'),
    cancelCardBtn: document.getElementById('cancelCardBtn'),
    deleteCardBtn: document.getElementById('deleteCardBtn'),
    cardId: document.getElementById('cardId'),
    cardName: document.getElementById('cardName'),
    cardCollection: document.getElementById('cardCollection'),
    purchaseDate: document.getElementById('purchaseDate'),
    purchasePrice: document.getElementById('purchasePrice'),
    currentPrice: document.getElementById('currentPrice'),
    cardImage: document.getElementById('cardImage'),
    isPublic: document.getElementById('isPublic'),
    isSold: document.getElementById('isSold'),
    saleFields: document.getElementById('saleFields'),
    saleDate: document.getElementById('saleDate'),
    salePrice: document.getElementById('salePrice'),
    imagePreview: document.getElementById('imagePreview'),
    calcPreview: document.getElementById('calcPreview')
  };

  function authHeaders() {
    return state.currentUserId ? { 'x-user-id': state.currentUserId } : {};
  }

  async function apiRequest(path, options = {}) {
    const response = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(),
        ...(options.headers || {})
      },
      ...options
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.message || response.statusText || 'Erro na requisicao');
    }

    if (response.status === 204) {
      return null;
    }

    return response.json();
  }

  function normalizeUser(value) {
    return value.trim().toLowerCase().replace(/\s+/g, '-');
  }

  function formatMoney(value) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(Number(value) || 0);
  }

  function formatPercent(value) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'percent',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(Number.isFinite(value) ? value : 0);
  }

  function parseMoney(value) {
    return Number(String(value).replace(',', '.')) || 0;
  }

  function daysBetween(startIso, endIso) {
    if (!startIso || !endIso) {
      return 0;
    }

    const start = new Date(startIso + 'T00:00:00');
    const end = new Date(endIso + 'T00:00:00');
    const diff = Math.round((end - start) / 86400000);
    return Math.max(0, diff);
  }

  function inflationFactor(days, annualRatePercent) {
    const rate = (Number(annualRatePercent) || 0) / 100;
    return Math.pow(1 + rate, days / 365);
  }

  function calculateCard(card, inflationRate) {
    const purchase = Number(card.purchasePrice) || 0;
    const current = Number(card.currentPrice) || 0;
    const endDate = card.sold ? card.saleDate : todayIso;
    const days = daysBetween(card.purchaseDate, endDate);
    const factor = inflationFactor(days, inflationRate);
    const inflationAdjustedPurchase = purchase * factor;
    const nominalAppreciation = purchase > 0 ? (current - purchase) / purchase : 0;
    const realAppreciation = inflationAdjustedPurchase > 0 ? (current - inflationAdjustedPurchase) / inflationAdjustedPurchase : 0;
    const nominalProfit = card.sold ? (Number(card.salePrice) || 0) - purchase : null;
    const realProfit = card.sold ? (Number(card.salePrice) || 0) - inflationAdjustedPurchase : null;

    return {
      days,
      factor,
      nominalAppreciation,
      realAppreciation,
      nominalProfit,
      realProfit
    };
  }

  function signedClass(value) {
    return value >= 0 ? 'gain' : 'loss';
  }

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, function (char) {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
      }[char];
    });
  }

  function showAuthMode(mode, options = {}) {
    const isLogin = mode === 'login';
    const isRegister = mode === 'register';
    els.loginTab.classList.toggle('active', isLogin);
    els.registerTab.classList.toggle('active', isRegister);
    els.loginForm.classList.toggle('hidden', !isLogin);
    els.registerForm.classList.toggle('hidden', !isRegister);
    els.forgotForm.classList.add('hidden');
    els.resetForm.classList.add('hidden');
    els.confirmForm.classList.add('hidden');
    if (!options.preserveMessage) {
      state.authMessage = '';
    }
    if (!options.preserveLink) {
      state.authLink = null;
    }
    if (!options.preservePreview) {
      state.authPreviewUrl = null;
    }
    renderAuthState();
  }

  function showResetForm() {
    els.loginTab.classList.remove('active');
    els.registerTab.classList.remove('active');
    els.loginForm.classList.add('hidden');
    els.registerForm.classList.add('hidden');
    els.forgotForm.classList.add('hidden');
    els.resetForm.classList.remove('hidden');
    els.confirmForm.classList.add('hidden');
    renderAuthState();
  }

  async function processAuthQueryParams() {
    const params = new URLSearchParams(window.location.search);
    const confirmEmail = params.get('confirmEmail');
    const confirmToken = params.get('confirmToken');
    const resetEmail = params.get('resetEmail');
    const resetToken = params.get('resetToken');

    if (confirmEmail && confirmToken) {
      try {
        const result = await apiRequest('/auth/confirm', {
          method: 'POST',
          body: JSON.stringify({ email: confirmEmail, token: confirmToken })
        });
        state.authMessage = result.message;
      } catch (error) {
        state.authMessage = error.message || 'Erro ao confirmar e-mail.';
      } finally {
        window.history.replaceState({}, '', window.location.pathname);
        showAuthMode('login');
      }
      return;
    }

    if (resetEmail && resetToken) {
      els.resetEmail.value = resetEmail.toLowerCase();
      els.resetToken.value = resetToken;
      state.authMessage = 'Preencha a nova senha para concluir a recuperacao.';
      window.history.replaceState({}, '', window.location.pathname);
      showResetForm();
    }
  }

  function setView(view) {
    state.currentView = view;

    const titles = {
      dashboard: ['Dashboard', 'Resumo da carteira'],
      cards: ['Cartas', 'Minhas cartas'],
      public: ['Publico', 'Usuarios e cartas publicas'],
      account: ['Conta', 'Preferencias e privacidade']
    };

    els.navItems.forEach(function (item) {
      item.classList.toggle('active', item.dataset.view === view);
    });

    els.dashboardView.classList.toggle('hidden', view !== 'dashboard');
    els.cardsView.classList.toggle('hidden', view !== 'cards');
    els.publicView.classList.toggle('hidden', view !== 'public');
    els.accountView.classList.toggle('hidden', view !== 'account');
    els.newCardBtn.classList.toggle('hidden', view === 'public' || view === 'account');
    els.viewEyebrow.textContent = titles[view][0];
    els.viewTitle.textContent = titles[view][1];

    render();
  }

  function renderAuthState() {
    const signedIn = Boolean(state.currentUserId);
    const showGuestPublic = !signedIn && state.currentView === 'public';
    els.authView.classList.toggle('hidden', signedIn || showGuestPublic);
    els.appView.classList.toggle('hidden', !signedIn && !showGuestPublic);
    els.sessionName.textContent = signedIn ? state.currentUsername : 'Visitante';
    els.logoutBtn.classList.toggle('hidden', !signedIn);
    els.inflationInput.value = state.inflationRate;

    if (state.authLink || state.authPreviewUrl) {
      let html = escapeHtml(state.authMessage);
      if (state.authLink) {
        html += `<br><a href="${state.authLink}" class="link-button">Abrir link de e-mail</a>`;
      }
      if (state.authPreviewUrl) {
        html += `<br><a href="${state.authPreviewUrl}" class="link-button" target="_blank" rel="noopener noreferrer">Ver e-mail de desenvolvimento</a>`;
      }
      els.authMessage.innerHTML = html;
    } else {
      els.authMessage.textContent = state.authMessage;
    }
  }

  function renderDashboard() {
    const totals = state.cards.reduce(function (acc, card) {
      const calc = calculateCard(card, state.inflationRate);
      acc.invested += Number(card.purchasePrice) || 0;
      acc.current += Number(card.currentPrice) || 0;
      acc.realized += card.sold ? calc.realProfit || 0 : 0;
      acc.public += card.public ? 1 : 0;
      return acc;
    }, { invested: 0, current: 0, realized: 0, public: 0 });

    els.metricInvested.textContent = formatMoney(totals.invested);
    els.metricCurrent.textContent = formatMoney(totals.current);
    els.metricRealized.textContent = formatMoney(totals.realized);
    els.metricPublic.textContent = totals.public;

    const recent = state.cards.slice().sort(function (a, b) {
      return b.updatedAt.localeCompare(a.updatedAt);
    }).slice(0, 5);

    els.recentCards.innerHTML = recent.length ? recent.map(function (card) {
      const calc = calculateCard(card, state.inflationRate);
      return `
        <article class="compact-item">
          <div>
            <strong>${escapeHtml(card.name)}</strong>
            <p class="muted">${escapeHtml(card.collection || 'Sem colecao')} · ${card.sold ? 'Vendida' : 'Em carteira'}</p>
          </div>
          <strong class="${signedClass(calc.realAppreciation)}">${formatPercent(calc.realAppreciation)}</strong>
        </article>
      `;
    }).join('') : '<p class="muted">Nenhuma carta cadastrada ainda.</p>';
  }

  function filteredCards() {
    return state.cards.filter(function (card) {
      const searchText = (card.name + ' ' + card.collection).toLowerCase();
      const matchesSearch = !state.search || searchText.includes(state.search.toLowerCase());
      const matchesStatus =
        state.status === 'all' ||
        (state.status === 'open' && !card.sold) ||
        (state.status === 'sold' && card.sold) ||
        (state.status === 'public' && card.public) ||
        (state.status === 'private' && !card.public);
      return matchesSearch && matchesStatus;
    });
  }

  function renderCards() {
    const rows = filteredCards();

    els.cardsTable.innerHTML = rows.length ? rows.map(function (card) {
      const calc = calculateCard(card, state.inflationRate);
      const image = card.image
        ? `<img class="thumb" src="${card.image}" alt="">`
        : '<span class="thumb thumb-fallback">P</span>';
      return `
        <tr>
          <td>
            <div class="card-name-cell">
              ${image}
              <div>
                <strong>${escapeHtml(card.name)}</strong>
                <p class="muted">${card.public ? 'Publica' : 'Privada'}</p>
              </div>
            </div>
          </td>
          <td>${escapeHtml(card.collection || '-')}</td>
          <td>${escapeHtml(card.purchaseDate)}<br><span class="muted">${formatMoney(card.purchasePrice)}</span></td>
          <td>${formatMoney(card.currentPrice)}</td>
          <td class="${signedClass(calc.nominalAppreciation)}">${formatPercent(calc.nominalAppreciation)}</td>
          <td class="${signedClass(calc.realAppreciation)}">${formatPercent(calc.realAppreciation)}</td>
          <td>${card.sold ? `${escapeHtml(card.saleDate)}<br><span class="muted">${formatMoney(card.salePrice)}</span>` : '-'}</td>
          <td>${card.sold ? `<span class="${signedClass(calc.realProfit)}">${formatMoney(calc.realProfit)}</span><br><span class="muted">${calc.days} dias</span>` : '-'}</td>
          <td>
            <div class="row-actions">
              <button class="small-button" data-edit="${card.id}" type="button">Editar</button>
            </div>
          </td>
        </tr>
      `;
    }).join('') : '<tr><td colspan="9" class="muted">Nenhuma carta encontrada.</td></tr>';
  }

  function renderPublic() {
    els.publicDirectory.innerHTML = state.publicUsers.length ? state.publicUsers.map(function (user) {
      const cards = user.cards.length ? user.cards.map(function (card) {
        const calc = calculateCard(card, user.inflationRate);
        const image = card.image
          ? `<img class="thumb" src="${card.image}" alt="">`
          : '<span class="thumb thumb-fallback">P</span>';
        return `
          <article class="public-card">
            ${image}
            <div>
              <strong>${escapeHtml(card.name)}</strong>
              <p class="muted">${escapeHtml(card.collection || 'Sem colecao')}</p>
              <p class="${signedClass(calc.realAppreciation)}">${formatPercent(calc.realAppreciation)} real</p>
            </div>
          </article>
        `;
      }).join('') : '<p class="muted">Sem cartas publicas.</p>';

      return `
        <section class="public-user">
          <h4>${escapeHtml(user.username)}</h4>
          ${cards}
        </section>
      `;
    }).join('') : '<p class="muted">Nenhum usuario cadastrado.</p>';
  }

  function renderAccount() {
    els.accountUser.textContent = state.currentUsername || '-';
    els.accountCards.textContent = state.cards.length;
    els.accountPublicCards.textContent = state.cards.filter(function (card) { return card.public; }).length;
  }

  function render() {
    renderAuthState();
    if (!state.currentUserId) {
      if (state.currentView === 'public') {
        renderPublic();
      }
      return;
    }

    renderDashboard();
    renderCards();
    renderPublic();
    renderAccount();
  }

  function openCardDialog(card) {
    const editing = Boolean(card);
    state.editingImage = editing ? card.image || '' : '';
    els.dialogTitle.textContent = editing ? 'Editar carta' : 'Nova carta';
    els.deleteCardBtn.classList.toggle('hidden', !editing);
    els.cardId.value = editing ? card.id : '';
    els.cardName.value = editing ? card.name : '';
    els.cardCollection.value = editing ? card.collection || '' : '';
    els.purchaseDate.value = editing ? card.purchaseDate : todayIso;
    els.purchasePrice.value = editing ? card.purchasePrice : '';
    els.currentPrice.value = editing ? card.currentPrice : '';
    els.isPublic.checked = editing ? Boolean(card.public) : false;
    els.isSold.checked = editing ? Boolean(card.sold) : false;
    els.saleDate.value = editing && card.saleDate ? card.saleDate : todayIso;
    els.salePrice.value = editing && card.salePrice ? card.salePrice : '';
    els.cardImage.value = '';
    els.saleFields.classList.toggle('hidden', !els.isSold.checked);
    updateImagePreview();
    updateCalcPreview();
    els.cardDialog.showModal();
  }

  function closeCardDialog() {
    els.cardDialog.close();
  }

  function formCardDraft() {
    return {
      purchaseDate: els.purchaseDate.value,
      purchasePrice: parseMoney(els.purchasePrice.value),
      currentPrice: parseMoney(els.currentPrice.value),
      sold: els.isSold.checked,
      saleDate: els.saleDate.value,
      salePrice: parseMoney(els.salePrice.value)
    };
  }

  function updateImagePreview() {
    els.imagePreview.innerHTML = state.editingImage
      ? `<img src="${state.editingImage}" alt="">`
      : 'Sem imagem';
  }

  function updateCalcPreview() {
    const draft = formCardDraft();
    const calc = calculateCard(draft, state.inflationRate);
    els.calcPreview.innerHTML = `
      <div class="preview-metric">
        <span>Valorizacao nominal</span>
        <strong class="${signedClass(calc.nominalAppreciation)}">${formatPercent(calc.nominalAppreciation)}</strong>
      </div>
      <div class="preview-metric">
        <span>Valorizacao real</span>
        <strong class="${signedClass(calc.realAppreciation)}">${formatPercent(calc.realAppreciation)}</strong>
      </div>
      <div class="preview-metric">
        <span>Lucro nominal</span>
        <strong>${draft.sold ? formatMoney(calc.nominalProfit) : '-'}</strong>
      </div>
      <div class="preview-metric">
        <span>Lucro real</span>
        <strong class="${draft.sold ? signedClass(calc.realProfit) : ''}">${draft.sold ? formatMoney(calc.realProfit) : '-'}</strong>
      </div>
      <div class="preview-metric">
        <span>Dias corridos</span>
        <strong>${calc.days}</strong>
      </div>
      <div class="preview-metric">
        <span>Fator inflacao</span>
        <strong>${calc.factor.toFixed(4)}</strong>
      </div>
    `;
  }

  async function readImage(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function saveSession(userId, username) {
    state.currentUserId = userId;
    state.currentUsername = username;
    localStorage.setItem('pokemonProfitApp.currentUserId', userId);
    localStorage.setItem('pokemonProfitApp.currentUsername', username);
  }

  function clearSession() {
    state.currentUserId = null;
    state.currentUsername = null;
    localStorage.removeItem('pokemonProfitApp.currentUserId');
    localStorage.removeItem('pokemonProfitApp.currentUsername');
  }

  async function loadProfile() {
    const profile = await apiRequest('/user/me');
    state.currentUsername = profile.username;
    state.inflationRate = profile.inflationRate || 10;
  }

  async function loadCards() {
    state.cards = await apiRequest('/cards');
  }

  async function loadPublicUsers() {
    state.publicUsers = await apiRequest('/public');
  }

  async function refreshData() {
    if (state.currentUserId) {
      await Promise.all([loadCards(), loadPublicUsers()]);
    } else {
      await loadPublicUsers();
    }
    render();
  }

  function handleError(error) {
    state.authMessage = error.message || 'Erro inesperado';
    state.authLink = null;
    renderAuthState();
  }

  async function logout() {
    clearSession();
    state.cards = [];
    state.publicUsers = [];
    setView('dashboard');
    render();
  }

  async function bindEvents() {
    els.loginTab.addEventListener('click', function () { showAuthMode('login'); });
    els.registerTab.addEventListener('click', function () { showAuthMode('register'); });
    if (els.viewPublicBtn) {
      els.viewPublicBtn.addEventListener('click', async function () {
        setView('public');
        await loadPublicUsers();
      });
    }

    els.registerForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      const username = normalizeUser(els.registerName.value);
      const email = els.registerEmail.value.trim().toLowerCase();
      const password = els.registerPassword.value;

      try {
        const result = await apiRequest('/auth/register', {
          method: 'POST',
          body: JSON.stringify({ username, email, password })
        });

        state.authMessage = result.message;
        state.authLink = null;
        state.authPreviewUrl = null;
        showAuthMode('login', { preserveMessage: true });
      } catch (error) {
        handleError(error);
      }
    });

    els.loginForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      const email = els.loginEmail.value.trim().toLowerCase();
      const password = els.loginPassword.value;

      try {
        const result = await apiRequest('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password })
        });

        saveSession(result.id, result.username);
        state.inflationRate = result.inflationRate || 10;
        await refreshData();
        setView('dashboard');
      } catch (error) {
        handleError(error);
      }
    });

    els.logoutBtn.addEventListener('click', logout);

    els.forgotPasswordBtn.addEventListener('click', function () {
      els.loginForm.classList.add('hidden');
      els.forgotForm.classList.remove('hidden');
      state.authMessage = '';
      renderAuthState();
    });

    els.cancelForgotBtn.addEventListener('click', function () {
      showAuthMode('login');
    });

    els.cancelResetBtn.addEventListener('click', function () {
      showAuthMode('login');
    });

    els.forgotForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      const email = els.forgotEmail.value.trim().toLowerCase();

      try {
        const result = await apiRequest('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email })
        });
        state.authMessage = result.message;
        state.authLink = result.debugLink || null;
        state.authPreviewUrl = result.debugEmailPreview || null;
        els.forgotForm.classList.add('hidden');
        els.resetForm.classList.remove('hidden');
      } catch (error) {
        handleError(error);
      }
    });

    els.resetForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      const email = els.resetEmail.value.trim().toLowerCase();
      const token = els.resetToken.value.trim();
      const password = els.resetPassword.value;

      try {
        const result = await apiRequest('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email, token, password })
        });
        state.authMessage = result.message;
        showAuthMode('login');
      } catch (error) {
        handleError(error);
      }
    });

    els.confirmForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      const email = els.confirmEmail.value.trim().toLowerCase();
      const token = els.confirmToken.value.trim();

      try {
        const result = await apiRequest('/auth/confirm', {
          method: 'POST',
          body: JSON.stringify({ email, token })
        });
        state.authMessage = result.message;
        showAuthMode('login');
      } catch (error) {
        handleError(error);
      }
    });

    els.navItems.forEach(function (item) {
      item.addEventListener('click', function () {
        setView(item.dataset.view);
      });
    });

    els.newCardBtn.addEventListener('click', function () {
      openCardDialog(null);
    });

    els.inflationForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      try {
        const profile = await apiRequest('/user/me', {
          method: 'PUT',
          body: JSON.stringify({ inflationRate: parseMoney(els.inflationInput.value) })
        });
        state.inflationRate = profile.inflationRate;
        await refreshData();
      } catch (error) {
        alert(error.message || 'Nao foi possivel salvar a taxa de inflacao.');
      }
    });

    els.searchInput.addEventListener('input', function () {
      state.search = els.searchInput.value;
      renderCards();
    });

    els.statusFilter.addEventListener('change', function () {
      state.status = els.statusFilter.value;
      renderCards();
    });

    els.cardsTable.addEventListener('click', async function (event) {
      const button = event.target.closest('[data-edit]');
      if (!button) {
        return;
      }

      const card = state.cards.find(function (item) {
        return item.id === button.dataset.edit;
      });

      if (card) {
        openCardDialog(card);
      }
    });

    els.closeDialogBtn.addEventListener('click', closeCardDialog);
    els.cancelCardBtn.addEventListener('click', closeCardDialog);

    els.isSold.addEventListener('change', function () {
      els.saleFields.classList.toggle('hidden', !els.isSold.checked);
      updateCalcPreview();
    });

    [els.purchaseDate, els.purchasePrice, els.currentPrice, els.saleDate, els.salePrice].forEach(function (input) {
      input.addEventListener('input', updateCalcPreview);
    });

    els.cardImage.addEventListener('change', async function () {
      const file = els.cardImage.files[0];
      if (file) {
        state.editingImage = await readImage(file);
      }
      updateImagePreview();
    });

    els.deleteCardBtn.addEventListener('click', async function () {
      const cardId = els.cardId.value;
      if (!cardId) {
        return;
      }

      try {
        await apiRequest(`/cards/${cardId}`, { method: 'DELETE' });
        await refreshData();
        closeCardDialog();
      } catch (error) {
        alert(error.message || 'Nao foi possivel excluir a carta.');
      }
    });

    els.cardForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      const existingId = els.cardId.value;
      const cardPayload = {
        name: els.cardName.value.trim(),
        collection: els.cardCollection.value.trim(),
        purchaseDate: els.purchaseDate.value,
        purchasePrice: parseMoney(els.purchasePrice.value),
        currentPrice: parseMoney(els.currentPrice.value),
        public: els.isPublic.checked,
        sold: els.isSold.checked,
        saleDate: els.isSold.checked ? els.saleDate.value : '',
        salePrice: els.isSold.checked ? parseMoney(els.salePrice.value) : 0,
        image: state.editingImage
      };

      if (!cardPayload.name || !cardPayload.purchaseDate || cardPayload.purchasePrice == null || cardPayload.currentPrice == null) {
        alert('Preencha nome, data de compra, preco de compra e preco atual.');
        return;
      }

      if (cardPayload.sold && (!cardPayload.saleDate || !cardPayload.salePrice)) {
        alert('Informe data e preco de venda.');
        return;
      }

      try {
        if (existingId) {
          await apiRequest(`/cards/${existingId}`, {
            method: 'PUT',
            body: JSON.stringify(cardPayload)
          });
        } else {
          await apiRequest('/cards', {
            method: 'POST',
            body: JSON.stringify(cardPayload)
          });
        }

        await refreshData();
        closeCardDialog();
        setView('cards');
      } catch (error) {
        alert(error.message || 'Nao foi possivel salvar a carta.');
      }
    });
  }

  async function initialize() {
    await processAuthQueryParams();

    if (state.currentUserId) {
      try {
        await loadProfile();
        await refreshData();
      } catch (error) {
        clearSession();
      }
    } else {
      await loadPublicUsers();
    }
    render();
  }

  bindEvents();
  initialize();
})();
