import { SAMPLE_OPPORTUNITIES } from "./shared/opportunities.js";

function localFilter({ search = "", route = "all", sort = "spread" } = {}) {
  const query = search.trim().toLowerCase();
  const filtered = SAMPLE_OPPORTUNITIES.filter(item => {
    const matchesSearch = `${item.coin} ${item.name} ${item.buyVenue} ${item.sellVenue} ${item.network}`.toLowerCase().includes(query);
    const matchesRoute = !route || route === "all" || item.route === route;
    return matchesSearch && matchesRoute;
  });
  filtered.sort((a, b) => {
    if (sort === "depth") return b.depth - a.depth;
    if (sort === "coin") return a.coin.localeCompare(b.coin);
    return b.spread - a.spread;
  });
  return filtered;
}

export async function getOpportunities(filters = {}) {
  const query = new URLSearchParams();
  if (filters.search) query.set("search", filters.search);
  if (filters.route && filters.route !== "all") query.set("route", filters.route);
  if (filters.sort) query.set("sort", filters.sort);
  const queryString = query.toString();
  const path = `./api/opportunities${queryString ? `?${queryString}` : ""}`;

  try {
    const response = await fetch(path, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("Sample API is unavailable");
    const payload = await response.json();
    if (!Array.isArray(payload.opportunities)) throw new Error("Sample API returned an unexpected response");
    return payload.opportunities;
  } catch {
    return localFilter(filters);
  }
}

export async function getOpportunity(id) {
  try {
    const response = await fetch(`./api/opportunities/${encodeURIComponent(id)}`, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("Sample API is unavailable");
    const payload = await response.json();
    return payload.opportunity;
  } catch {
    return SAMPLE_OPPORTUNITIES.find(item => item.id === id) || null;
  }
}

export async function saveDemoAlert(settings) {
  try {
    const response = await fetch("./api/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(settings)
    });
    if (!response.ok) throw new Error("Sample API is unavailable");
    return { mode: "temporary-memory", ...(await response.json()) };
  } catch {
    try {
      localStorage.setItem("sora-sample-alert", JSON.stringify(settings));
    } catch {
      // The preview still works in browsers that block local storage.
    }
    return { mode: "browser-only", saved: true };
  }
}
