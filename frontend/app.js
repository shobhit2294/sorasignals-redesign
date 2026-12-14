import { FEE_MODEL, SAMPLE_OPPORTUNITIES, SAMPLE_ROUTE_SIZE } from "./shared/opportunities.js";
import { getOpportunities, getOpportunity, saveDemoAlert } from "./api.js";

let signals = [...SAMPLE_OPPORTUNITIES];

const formatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rows = document.querySelector("#opportunity-rows");
const searchInput = document.querySelector("#signal-search");
const sortOrder = document.querySelector("#sort-order");
const regionFilter = document.querySelector("#region-filter");
const emptyState = document.querySelector("#empty-state");
const watchCount = document.querySelector("#watch-count");
const watchlistButton = document.querySelector("#show-watchlist");
const alertDialog = document.querySelector("#alert-dialog");
const toast = document.querySelector("#toast");
let activeRoute = "all";
let onlyWatchlist = false;
let currentDetailId = "sol";
let toastTimer;
let apiRequestNumber = 0;
let searchTimer;

function loadSavedArray(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

let watched = new Set(loadSavedArray("sora-sample-watchlist"));

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2500);
}

function toggleWatch(id) {
  if (watched.has(id)) {
    watched.delete(id);
    showToast(`${signals.find(signal => signal.id === id)?.coin || "Route"} removed from your local sample watchlist.`);
  } else {
    watched.add(id);
    showToast(`${signals.find(signal => signal.id === id)?.coin || "Route"} saved to your local sample watchlist.`);
  }
  try {
    localStorage.setItem("sora-sample-watchlist", JSON.stringify([...watched]));
  } catch {
    // Watchlist controls remain available for this page view if storage is blocked.
  }
  updateWatchButtons();
  renderSignals();
}

function updateWatchButtons() {
  document.querySelectorAll("[data-watch]").forEach(button => {
    const selected = watched.has(button.dataset.watch);
    button.setAttribute("aria-pressed", String(selected));
    const coin = signals.find(signal => signal.id === button.dataset.watch)?.coin || "route";
    button.setAttribute("aria-label", `${selected ? "Remove" : "Add"} ${coin} ${selected ? "from" : "to"} your watchlist`);
  });
  watchCount.textContent = String(watched.size);
  watchlistButton.setAttribute("aria-pressed", String(onlyWatchlist));
  watchlistButton.innerHTML = onlyWatchlist
    ? `Show all routes <span>${watched.size}</span>`
    : `Watchlist <span>${watched.size}</span>`;
}

function visibleSignals() {
  const query = searchInput.value.trim().toLowerCase();
  let filtered = signals.filter(signal => {
    const matchesQuery = `${signal.coin} ${signal.name} ${signal.buyVenue} ${signal.sellVenue} ${signal.network}`.toLowerCase().includes(query);
    const matchesRoute = activeRoute === "all" || signal.route === activeRoute;
    const matchesWatchlist = !onlyWatchlist || watched.has(signal.id);
    const matchesRegionPreview = regionFilter.value !== "available" || !signal.regionLimitedSample;
    return matchesQuery && matchesRoute && matchesWatchlist && matchesRegionPreview;
  });
  const sort = sortOrder.value;
  filtered.sort((a, b) => {
    if (sort === "depth") return b.depth - a.depth;
    if (sort === "coin") return a.coin.localeCompare(b.coin);
    return b.spread - a.spread;
  });
  return filtered;
}

function formatPrice(price) {
  return price < 1 ? `$${price.toFixed(4)}` : `$${price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function renderSignals() {
  const filtered = visibleSignals();
  rows.innerHTML = filtered.map(signal => {
    const saved = watched.has(signal.id);
    const selected = currentDetailId === signal.id;
    return `<tr class="${selected ? "selected-row" : ""}">
      <td><div class="asset-cell"><span class="coin-mark" style="--coin-color:${signal.color};--coin-bg:${signal.bg}">${signal.coin.slice(0, 1)}</span><span class="coin-name">${signal.coin}<small>${signal.name}</small></span></div></td>
      <td><div class="route-cell"><span class="route-pill">${signal.buyVenue}</span><span class="route-divider" aria-hidden="true">/</span><span class="route-pill">${signal.sellVenue}</span></div></td>
      <td>${formatPrice(signal.buy)}</td><td>${formatPrice(signal.sell)}</td>
      <td class="spread-cell">+${signal.spread.toFixed(2)}%<small>sample net</small></td>
      <td class="depth-cell">$${formatter.format(signal.depth)}</td>
      <td><div class="row-actions"><button class="row-view" type="button" data-open="${signal.id}" aria-label="Inspect sample ${signal.coin} route">Inspect</button><button class="row-watch" type="button" data-watch="${signal.id}" aria-label="${saved ? "Remove" : "Add"} ${signal.coin} ${saved ? "from" : "to"} your watchlist" aria-pressed="${saved}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"></path></svg></button></div></td>
    </tr>`;
  }).join("");
  emptyState.hidden = filtered.length > 0;
}

async function updateDetail(id) {
  const signal = await getOpportunity(id);
  if (!signal) return;
  currentDetailId = id;
  document.querySelector("#detail-coin").textContent = `${signal.coin} / USDT`;
  document.querySelector("#detail-buy-venue").textContent = signal.buyVenue;
  document.querySelector("#detail-sell-venue").textContent = signal.sellVenue;
  document.querySelector("#detail-network").textContent = signal.network;
  document.querySelector("#detail-depth").textContent = `$${formatter.format(signal.depth)} available`;
  document.querySelector("#calculator-route").textContent = `${signal.coin} · ${signal.buyVenue} to ${signal.sellVenue}`;
  calculatorBuy = signal.buy;
  calculatorSell = signal.sell;
  const levelOffsets = [-0.0004, -0.0002, 0, 0.0002];
  const depthShares = [0.175, 0.263, 0.378, 0.184];
  levelOffsets.forEach((offset, index) => {
    document.querySelector(`#detail-price-${index + 1}`).textContent = formatPrice(signal.sell * (1 + offset));
    document.querySelector(`#detail-size-${index + 1}`).textContent = `$${formatter.format(signal.depth * depthShares[index])}`;
  });
  updateCalculator();
  renderSignals();
}

async function refreshSignals() {
  const requestNumber = ++apiRequestNumber;
  const filters = {
    search: searchInput.value.trim(),
    route: activeRoute,
    sort: sortOrder.value
  };
  const nextSignals = await getOpportunities(filters);
  if (requestNumber !== apiRequestNumber) return;
  signals = nextSignals;
  renderSignals();
}

function queueSignalRefresh(delay = 120) {
  renderSignals();
  clearTimeout(searchTimer);
  searchTimer = setTimeout(refreshSignals, delay);
}

document.querySelectorAll("[data-filter]").forEach(button => {
  button.addEventListener("click", () => {
    activeRoute = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(tab => {
      const selected = tab === button;
      tab.classList.toggle("active", selected);
      tab.setAttribute("aria-pressed", String(selected));
    });
    queueSignalRefresh(0);
  });
});

searchInput.addEventListener("input", () => queueSignalRefresh());
sortOrder.addEventListener("change", () => queueSignalRefresh(0));
regionFilter.addEventListener("change", renderSignals);
rows.addEventListener("click", event => {
  const watchButton = event.target.closest("[data-watch]");
  if (watchButton) {
    toggleWatch(watchButton.dataset.watch);
    return;
  }
  const inspectButton = event.target.closest("[data-open]");
  if (inspectButton) {
    updateDetail(inspectButton.dataset.open);
    document.querySelector("#detail").scrollIntoView({ behavior: "smooth", block: "center" });
  }
});

document.querySelectorAll("[data-watch]").forEach(button => {
  button.addEventListener("click", event => {
    event.stopPropagation();
    toggleWatch(button.dataset.watch);
  });
});

watchlistButton.addEventListener("click", () => {
  if (watched.size === 0) {
    showToast("Save a sample route first to build your local watchlist.");
    return;
  }
  onlyWatchlist = !onlyWatchlist;
  searchInput.value = "";
  activeRoute = "all";
  document.querySelectorAll("[data-filter]").forEach(tab => {
    const selected = tab.dataset.filter === "all";
    tab.classList.toggle("active", selected);
    tab.setAttribute("aria-pressed", String(selected));
  });
  queueSignalRefresh(0);
});

const slider = document.querySelector("#trade-size");
const sliderOutput = document.querySelector("#trade-size-output");
slider.value = String(SAMPLE_ROUTE_SIZE);
let calculatorBuy = SAMPLE_OPPORTUNITIES[0].buy;
let calculatorSell = SAMPLE_OPPORTUNITIES[0].sell;

function updateCalculator() {
  const size = Number(slider.value);
  const quantity = size / calculatorBuy;
  const sellValue = quantity * calculatorSell;
  const gross = sellValue - size;
  const trading = size * FEE_MODEL.buyTakerRate + sellValue * FEE_MODEL.sellTakerRate;
  const transfer = FEE_MODEL.withdrawalUsd + FEE_MODEL.networkUsd;
  const slippage = size * FEE_MODEL.slippageRate;
  const net = gross - trading - transfer - slippage;
  const percent = net / size * 100;
  const fill = ((size - Number(slider.min)) / (Number(slider.max) - Number(slider.min))) * 100;
  slider.style.setProperty("--range-fill", `${fill}%`);
  sliderOutput.textContent = currency.format(size);
  document.querySelector("#gross-amount").textContent = `${gross >= 0 ? "+" : "−"}${currency.format(Math.abs(gross))}`;
  document.querySelector("#trading-fees").textContent = `−${currency.format(trading)}`;
  document.querySelector("#transfer-fees").textContent = `−${currency.format(transfer)}`;
  document.querySelector("#slippage-cost").textContent = `−${currency.format(slippage)}`;
  const netAmount = document.querySelector("#net-amount");
  const netPercent = document.querySelector("#net-percent");
  netAmount.textContent = `${net >= 0 ? "+" : "−"}${currency.format(Math.abs(net))}`;
  netPercent.textContent = `${percent >= 0 ? "+" : "−"}${Math.abs(percent).toFixed(2)}%`;
  netAmount.classList.toggle("negative", net < 0);
  netPercent.classList.toggle("negative", net < 0);
}

slider.addEventListener("input", updateCalculator);

const pilotForm = document.querySelector("#pilot-form");
const pilotInput = document.querySelector("#pilot-input");
const pilotTranscript = document.querySelector("#pilot-transcript");

function pilotAnswer(question) {
  const query = question.toLowerCase();
  if (query.includes("fee")) {
    return {
      summary: "Each sample estimate subtracts 0.20% buy and sell taker fees, a $1.55 withdrawal and network allowance, and 0.15% slippage. Real costs vary by venue, account, network, and market conditions.",
      routes: []
    };
  }

  let matches = [...SAMPLE_OPPORTUNITIES];
  if (/sol|same.asset|alternative route/.test(query)) matches = matches.filter(route => route.coin === "SOL");
  else if (/dex to cex/.test(query)) matches = matches.filter(route => route.route === "dex-cex");
  else if (/cex to dex|cex.*dex/.test(query)) matches = matches.filter(route => route.route === "cex-dex");
  else if (/cex to cex/.test(query)) matches = matches.filter(route => route.route === "cex-cex");
  else {
    const coin = matches.find(route => query.includes(route.coin.toLowerCase()));
    if (coin) matches = matches.filter(route => route.coin === coin.coin);
  }
  matches.sort((a, b) => b.spread - a.spread);
  return {
    summary: matches.length
      ? "Here are the best matching sample routes by estimated net spread. Compare the route and depth before relying on any estimate."
      : "There are no matching sample routes. Try SOL, CEX to DEX, or ask about the fee assumptions.",
    routes: matches.slice(0, 3)
  };
}

function appendPilotAnswer(question) {
  const userMessage = document.createElement("div");
  userMessage.className = "pilot-message pilot-user";
  userMessage.textContent = question;
  pilotTranscript.append(userMessage);

  const answer = pilotAnswer(question);
  const assistantMessage = document.createElement("div");
  assistantMessage.className = "pilot-message pilot-assistant";
  const summary = document.createElement("span");
  summary.textContent = answer.summary;
  assistantMessage.append(summary);

  if (answer.routes.length) {
    const routeList = document.createElement("div");
    routeList.className = "pilot-route-list";
    for (const route of answer.routes) {
      const row = document.createElement("div");
      row.className = "pilot-route-row";
      const title = document.createElement("strong");
      title.textContent = `${route.coin}/USDT · ${route.buyVenue} to ${route.sellVenue}`;
      const details = document.createElement("span");
      details.textContent = `+${route.spread.toFixed(2)}% sample net · ${formatter.format(route.depth)} sample depth · ${route.network}`;
      row.append(title, details);
      routeList.append(row);
    }
    assistantMessage.append(routeList);
  }
  pilotTranscript.append(assistantMessage);
  pilotTranscript.scrollTop = pilotTranscript.scrollHeight;
}

pilotForm.addEventListener("submit", event => {
  event.preventDefault();
  const question = pilotInput.value.trim();
  if (!question) return;
  appendPilotAnswer(question);
  pilotInput.value = "";
});

document.querySelectorAll("[data-pilot-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    pilotInput.value = button.dataset.pilotPrompt;
    pilotForm.requestSubmit();
  });
});

function openAlerts() {
  alertDialog.showModal();
}
document.querySelector("#open-alerts").addEventListener("click", openAlerts);
document.querySelector("#open-alerts-2").addEventListener("click", openAlerts);
document.querySelector("#save-alert").addEventListener("click", async () => {
  const channels = ["telegram", "email", "webhook"].filter(channel => document.querySelector(`#alert-${channel}`).checked);
  if (!channels.length) {
    document.querySelector("#alert-status").textContent = "Choose at least one sample channel.";
    return;
  }
  const settings = {
    threshold: document.querySelector("#alert-threshold").value,
    channels,
    telegram: channels.includes("telegram")
  };
  const result = await saveDemoAlert(settings);
  const channelText = channels.join(", ");
  const message = result.mode === "temporary-memory"
    ? `Sample API stored ${channelText} at ${settings.threshold}%. Nothing is delivered.`
    : `Saved ${channelText} locally at ${settings.threshold}% net spread. Nothing is delivered.`;
  document.querySelector("#alert-status").textContent = message;
  showToast(result.mode === "temporary-memory" ? "Sample preference accepted by the local API." : "Sample preference saved in this browser.");
});

const themeToggle = document.querySelector("#theme-toggle");
let savedTheme = null;
try { savedTheme = localStorage.getItem("sora-landing-theme"); } catch { /* Theme preference remains in memory. */ }
if (savedTheme === "dark" || savedTheme === "light") document.documentElement.dataset.theme = savedTheme;
themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("sora-landing-theme", next); } catch { /* Theme preference remains in memory. */ }
  themeToggle.setAttribute("aria-label", `Switch to ${next === "dark" ? "light" : "dark"} theme`);
});
themeToggle.setAttribute("aria-label", `Switch to ${document.documentElement.dataset.theme === "dark" ? "light" : "dark"} theme`);

const menuToggle = document.querySelector("#menu-toggle");
const navLinks = document.querySelector("#nav-links");
menuToggle.addEventListener("click", () => {
  const open = menuToggle.getAttribute("aria-expanded") !== "true";
  menuToggle.setAttribute("aria-expanded", String(open));
  navLinks.classList.toggle("open", open);
  menuToggle.querySelector(".sr-only").textContent = open ? "Close navigation menu" : "Open navigation menu";
});
navLinks.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  menuToggle.setAttribute("aria-expanded", "false");
  navLinks.classList.remove("open");
  menuToggle.querySelector(".sr-only").textContent = "Open navigation menu";
}));

document.querySelector("#current-year").textContent = String(new Date().getFullYear());
updateCalculator();
updateWatchButtons();
renderSignals();
refreshSignals();

