// --- ЛОГИКА СМЕНЫ ТЕМЫ ---
const themeToggle = document.getElementById('themeToggle');
const THEME_KEY = 'currencyHubTheme';
let currentTheme = parseInt(localStorage.getItem(THEME_KEY)) || 0;

function applyTheme(index) {
  document.body.setAttribute('data-theme', index);
  localStorage.setItem(THEME_KEY, index);
}

themeToggle.addEventListener('click', () => {
  currentTheme = (currentTheme + 1) % 3; // Переключение 0 -> 1 -> 2 -> 0
  applyTheme(currentTheme);
});

// Применяем тему при загрузке страницы
applyTheme(currentTheme);


// --- ОСТАЛЬНАЯ ЛОГИКА ---
const ratesGrid = document.getElementById('ratesGrid');
const countryInput = document.getElementById('countryInput');
const searchBtn = document.getElementById('searchBtn');
const searchResult = document.getElementById('searchResult');
const favoritesList = document.getElementById('favoritesList');

const POPULAR = {
  'сша': { code: 'USD', flag: '🇺🇸', name: 'Доллар США' },
  'евро': { code: 'EUR', flag: '🇪🇺', name: 'Евро' },
  'казахстан': { code: 'KZT', flag: '🇰🇿', name: 'Тенге' },
  'китай': { code: 'CNY', flag: '🇨🇳', name: 'Юань' },
  'россия': { code: 'RUB', flag: '🇷🇺', name: 'Рубль' },
  'япония': { code: 'JPY', flag: '🇯🇵', name: 'Иена' },
  'турция': { code: 'TRY', flag: '🇹🇷', name: 'Лира' },
};

let rates = {}; 
let allCountries = []; 
let currentSearchCurrency = null; 
const FAV_KEY = 'currencyHubFavs_v2'; 

// Загрузка базы стран
async function loadCountriesData() {
  try {
    const res = await fetch("https://cdn.jsdelivr.net/gh/mledoze/countries@master/countries.json");
    if (res.ok) allCountries = await res.json();
  } catch (err) {
    console.warn("Не удалось загрузить справочник стран", err);
  }
}

// Загрузка курсов
async function loadRates() {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/KGS');
    if (!res.ok) throw new Error();
    const data = await res.json();
    rates = data.rates; 
    renderRates();
  } catch (e) {
    ratesGrid.innerHTML = '<p>Ошибка загрузки курсов</p>';
  }
}

// Отрисовка главных карточек
function renderRates() {
  const targets = ['USD', 'EUR', 'KZT', 'CNY', 'RUB', 'JPY', 'TRY'];
  ratesGrid.innerHTML = '';
  targets.forEach(code => {
    const rate = rates[code];
    if (!rate) return;
    const price = (1 / rate).toFixed(2);
    
    const popKey = Object.keys(POPULAR).find(k => POPULAR[k].code === code);
    const name = popKey ? POPULAR[popKey].name : code;
    const flag = getFlag(code);

    const card = document.createElement('div');
    card.className = 'rate-card';
    card.innerHTML = `
      <button class="fav-btn" data-code="${code}" data-flag="${flag}" data-name="${name}">
        ${isFav(code) ? '★' : '☆'}
      </button>
      <span class="flag">${flag}</span>
      <h3>${code}</h3>
      <p class="price">${price} KGS</p>
    `;
    ratesGrid.appendChild(card);
  });
  
  document.querySelectorAll('.rate-card .fav-btn').forEach(btn => {
    btn.addEventListener('click', toggleFavMain);
  });
}

function getFlag(code) {
  const map = { USD: '🇺🇸', EUR: '🇪🇺', KZT: '🇰🇿', CNY: '🇨🇳', RUB: '🇷🇺', JPY: '🇯🇵', TRY: '🇹🇷' };
  return map[code] || '🏳️';
}

/* ---------------- ИЗБРАННОЕ ---------------- */
function getFavs() {
  try {
    const raw = JSON.parse(localStorage.getItem(FAV_KEY));
    return typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? raw : {};
  } catch { return {}; }
}

function isFav(code) { return !!getFavs()[code]; }
function saveFavs(favs) { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); }

function toggleFavMain(e) {
  const btn = e.currentTarget;
  const code = btn.dataset.code;
  const flag = btn.dataset.flag;
  const name = btn.dataset.name;
  
  let favs = getFavs();
  if (favs[code]) {
    delete favs[code];
  } else {
    favs[code] = { flag, name };
  }
  
  saveFavs(favs);
  renderRates();
  renderFavs();
  
  if (currentSearchCurrency && currentSearchCurrency.code === code) {
    updateSearchFavBtn();
  }
}

function renderFavs() {
  const favs = getFavs();
  const keys = Object.keys(favs);
  
  favoritesList.innerHTML = keys.length ? '' : '<p>Пока нет избранных валют</p>';
  
  keys.forEach(code => {
    const rate = rates[code];
    if (!rate) return; 
    
    const info = favs[code];
    const div = document.createElement('div');
    div.className = 'fav-item';
    div.innerHTML = `
      <span>${info.flag || '🏳️'} ${info.name || code}</span>
      <strong style="color: var(--accent);">${(1/rate).toFixed(2)} KGS</strong>
    `;
    favoritesList.appendChild(div);
  });
}

/* ---------------- ПОИСК ---------------- */
searchBtn.addEventListener('click', () => {
  const query = countryInput.value.trim().toLowerCase();
  if (!query) return;
  
  searchResult.classList.add('hidden');
  currentSearchCurrency = null;

  let countryName = '', flag = '', currencyCode = '';

  if (POPULAR[query]) {
    const item = POPULAR[query];
    countryName = item.name;
    flag = item.flag;
    currencyCode = item.code;
  } 
  else if (allCountries.length > 0) {
    const found = allCountries.find(c => 
      (c.translations?.rus?.common && c.translations.rus.common.toLowerCase().includes(query)) ||
      (c.name.common && c.name.common.toLowerCase().includes(query))
    );

    if (found) {
      countryName = found.translations?.rus?.common || found.name.common;
      currencyCode = Object.keys(found.currencies || {})[0];
      flag = found.cca2 ? found.cca2.toUpperCase().replace(/./g, char => String.fromCodePoint(127397 + char.charCodeAt())) : '🏳️';
    }
  }

  if (currencyCode) {
    const rate = rates[currencyCode];
    if (rate) {
      currentSearchCurrency = { code: currencyCode, flag, name: `${countryName} (${currencyCode})` };
      
      searchResult.innerHTML = `
        <div style="display: flex; justify-content: center; align-items: center; gap: 10px; margin-bottom: 10px;">
          <h3 style="margin: 0;">${flag} ${countryName}</h3>
          <button id="searchFavBtn" class="fav-btn search-fav-btn" style="font-size:1.5rem; background:none; border:none; cursor:pointer;">☆</button>
        </div>
        <p style="text-align: center;">Валюта: <strong>${currencyCode}</strong></p>
        <p style="text-align: center; font-size: 1.2rem; font-weight: bold; color: var(--accent);">1 ${currencyCode} = ${(1 / rate).toFixed(2)} KGS</p>
      `;
      searchResult.classList.remove('hidden');
      
      updateSearchFavBtn();
      document.getElementById('searchFavBtn').addEventListener('click', toggleFavSearch);
      return;
    }
  }

  searchResult.innerHTML = '<p>Страна не найдена или курс недоступен</p>';
  searchResult.classList.remove('hidden');
});

function updateSearchFavBtn() {
  const btn = document.getElementById('searchFavBtn');
  if (!btn || !currentSearchCurrency) return;
  const isSaved = isFav(currentSearchCurrency.code);
  btn.textContent = isSaved ? '★' : '☆';
  btn.style.color = isSaved ? 'var(--star)' : 'var(--star-inactive)';
}

function toggleFavSearch() {
  if (!currentSearchCurrency) return;
  const code = currentSearchCurrency.code;
  
  let favs = getFavs();
  if (favs[code]) {
    delete favs[code];
  } else {
    favs[code] = { flag: currentSearchCurrency.flag, name: currentSearchCurrency.name };
  }
  
  saveFavs(favs);
  updateSearchFavBtn();
  renderRates();        
  renderFavs();         
}

// Инициализация
loadCountriesData();
loadRates().then(renderFavs);