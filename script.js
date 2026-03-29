// =============================================
//  SkyCast v2 — script.js
//  NOVIDADES:
//  1. Modo claro / escuro
//  2. Geolocalização automática
//  3. Previsão dos próximos 5 dias
// =============================================

const API_KEY  = "0fccf81467957ab3b71fdf0b5cbf78a1";
const BASE_URL = "https://api.openweathermap.org/data/2.5";

// ── Elementos DOM ────────────────────────────
const cityInput    = document.getElementById("cityInput");
const searchBtn    = document.getElementById("searchBtn");
const geoBtn       = document.getElementById("geoBtn");
const themeBtn     = document.getElementById("themeBtn");
const themeIcon    = document.getElementById("themeIcon");
const weatherCard  = document.getElementById("weatherCard");
const forecastCard = document.getElementById("forecastCard");
const forecastGrid = document.getElementById("forecastGrid");
const errorMsg     = document.getElementById("errorMsg");
const geoError     = document.getElementById("geoError");
const loadingState = document.getElementById("loadingState");

// Campos do card principal
const cityName    = document.getElementById("cityName");
const countryName = document.getElementById("countryName");
const weatherIcon = document.getElementById("weatherIcon");
const tempValue   = document.getElementById("tempValue");
const weatherDesc = document.getElementById("weatherDesc");
const feelsLike   = document.getElementById("feelsLike");
const humidity    = document.getElementById("humidity");
const wind        = document.getElementById("wind");
const visibility  = document.getElementById("visibility");

// =============================================
//  1. MODO CLARO / ESCURO
//  Como funciona:
//  - O <html> tem o atributo data-theme="dark" ou "light"
//  - O CSS lê esse atributo e troca as variáveis de cor
//  - Salvamos a preferência no localStorage para lembrar
// =============================================

// Recupera o tema salvo (se o usuário já tiver visitado antes)
const temaSalvo = localStorage.getItem("skycast-theme") || "dark";
document.documentElement.setAttribute("data-theme", temaSalvo);
atualizarIconeTema(temaSalvo);

function atualizarIconeTema(tema) {
  // Se o tema é escuro, mostra sol (para virar claro)
  // Se o tema é claro, mostra lua (para virar escuro)
  themeIcon.textContent = tema === "dark" ? "☀️" : "🌙";
}

themeBtn.addEventListener("click", () => {
  const temaAtual = document.documentElement.getAttribute("data-theme");
  const novoTema  = temaAtual === "dark" ? "light" : "dark";

  // Troca o atributo no <html> — o CSS faz o resto!
  document.documentElement.setAttribute("data-theme", novoTema);

  // Salva no localStorage para lembrar na próxima visita
  localStorage.setItem("skycast-theme", novoTema);

  // Atualiza o ícone do botão
  atualizarIconeTema(novoTema);
});

// =============================================
//  2. GEOLOCALIZAÇÃO
//  Como funciona:
//  - O navegador tem uma API nativa chamada
//    navigator.geolocation
//  - Pedimos permissão ao usuário
//  - Se aceitar, recebemos latitude e longitude
//  - Passamos as coordenadas direto para a API
//    do OpenWeather (sem precisar do nome da cidade)
// =============================================

geoBtn.addEventListener("click", () => {
  // Verifica se o navegador suporta geolocalização
  if (!navigator.geolocation) {
    geoError.classList.remove("hidden");
    return;
  }

  showLoading();
  geoError.classList.add("hidden");

  // Pede a localização do usuário
  navigator.geolocation.getCurrentPosition(
    // Callback de SUCESSO — recebe a posição
    (posicao) => {
      const lat = posicao.coords.latitude;
      const lon = posicao.coords.longitude;
      // Busca o clima pelas coordenadas (sem nome de cidade!)
      fetchWeatherByCoords(lat, lon);
    },
    // Callback de ERRO — usuário negou ou falhou
    () => {
      hideLoading();
      geoError.classList.remove("hidden");
    }
  );
});

// ── Funções de controle de UI ────────────────
function showLoading() {
  weatherCard.classList.add("hidden");
  forecastCard.classList.add("hidden");
  errorMsg.classList.add("hidden");
  loadingState.classList.remove("hidden");
}

function hideLoading() {
  loadingState.classList.add("hidden");
}

function showError() {
  hideLoading();
  weatherCard.classList.add("hidden");
  forecastCard.classList.add("hidden");
  errorMsg.classList.remove("hidden");
}

function showCards() {
  hideLoading();
  errorMsg.classList.add("hidden");
  weatherCard.classList.remove("hidden");
  forecastCard.classList.remove("hidden");
}

// =============================================
//  BUSCA POR NOME DE CIDADE
// =============================================
async function fetchWeather(city) {
  if (!city.trim()) return;
  showLoading();

  try {
    // Busca clima atual
    const urlAtual = `${BASE_URL}/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric&lang=pt_br`;
    const resAtual = await fetch(urlAtual);
    if (!resAtual.ok) { showError(); return; }
    const dataAtual = await resAtual.json();

    // Busca previsão 5 dias usando as coordenadas da cidade encontrada
    const { lat, lon } = dataAtual.coord;
    await fetchForecast(lat, lon);

    renderWeather(dataAtual);
    showCards();
  } catch (err) {
    showError();
  }
}

// =============================================
//  BUSCA POR COORDENADAS (geolocalização)
// =============================================
async function fetchWeatherByCoords(lat, lon) {
  try {
    const urlAtual = `${BASE_URL}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric&lang=pt_br`;
    const resAtual = await fetch(urlAtual);
    if (!resAtual.ok) { showError(); return; }
    const dataAtual = await resAtual.json();

    await fetchForecast(lat, lon);

    renderWeather(dataAtual);
    showCards();
  } catch (err) {
    showError();
  }
}

// =============================================
//  3. PREVISÃO DOS PRÓXIMOS 5 DIAS
//  Como funciona:
//  - A OpenWeather tem um endpoint "/forecast"
//  - Ele retorna previsões de 3 em 3 horas
//    por 5 dias (= 40 registros no total)
//  - A gente filtra apenas 1 por dia (meio-dia)
//    para mostrar a previsão diária
// =============================================
async function fetchForecast(lat, lon) {
  const urlForecast = `${BASE_URL}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric&lang=pt_br`;
  const resForecast = await fetch(urlForecast);
  if (!resForecast.ok) return;
  const dataForecast = await resForecast.json();

  // Filtra: pega apenas 1 registro por dia (o do horário "12:00:00")
  const diasFiltrados = {};
  dataForecast.list.forEach(item => {
    const data = item.dt_txt.split(" ")[0]; // ex: "2024-03-15"
    const hora = item.dt_txt.split(" ")[1]; // ex: "12:00:00"
    if (hora === "12:00:00" && !diasFiltrados[data]) {
      diasFiltrados[data] = item;
    }
  });

  // Converte objeto em array e pega os primeiros 5 dias
  const diasArray = Object.values(diasFiltrados).slice(0, 5);

  renderForecast(diasArray);
}

// ── Renderiza o clima atual ──────────────────
function renderWeather(data) {
  cityName.textContent    = data.name;
  countryName.textContent = `${data.sys.country} · ${new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}`;
  tempValue.textContent   = Math.round(data.main.temp);
  weatherDesc.textContent = data.weather[0].description;
  feelsLike.textContent   = `${Math.round(data.main.feels_like)}°C`;
  humidity.textContent    = `${data.main.humidity}%`;
  wind.textContent        = `${(data.wind.speed * 3.6).toFixed(1)} km/h`;
  visibility.textContent  = `${(data.visibility / 1000).toFixed(1)} km`;
  weatherIcon.src         = `https://openweathermap.org/img/wn/${data.weather[0].icon}@2x.png`;
}

// ── Renderiza a previsão dos 5 dias ─────────
function renderForecast(dias) {
  forecastGrid.innerHTML = "";

  const nomeDias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  dias.forEach(dia => {
    const data      = new Date(dia.dt * 1000); // converte timestamp Unix para Date
    const nomeDia   = nomeDias[data.getDay()];
    const tempMax   = Math.round(dia.main.temp_max);
    const tempMin   = Math.round(dia.main.temp_min);
    const iconCode  = dia.weather[0].icon;

    // Cria o elemento HTML para cada dia
    const el = document.createElement("div");
    el.className = "forecast-day";
    el.innerHTML = `
      <span class="forecast-day-name">${nomeDia}</span>
      <img src="https://openweathermap.org/img/wn/${iconCode}.png" alt="${dia.weather[0].description}" />
      <span class="forecast-temp-max">${tempMax}°</span>
      <span class="forecast-temp-min">${tempMin}°</span>
    `;

    forecastGrid.appendChild(el);
  });
}

// ── Event Listeners ──────────────────────────
searchBtn.addEventListener("click", () => fetchWeather(cityInput.value));
cityInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") fetchWeather(cityInput.value);
});

// Carrega São Paulo ao abrir o site
fetchWeather("São Paulo");
