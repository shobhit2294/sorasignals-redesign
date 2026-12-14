import { FEE_MODEL, SAMPLE_OPPORTUNITIES } from "../../shared/opportunities.js";

const demoAlerts = new Map();
let alertSequence = 0;

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(JSON.stringify(body));
}

function filterOpportunities(url) {
  const search = (url.searchParams.get("search") || "").trim().toLowerCase();
  const route = url.searchParams.get("route") || "all";
  const sort = url.searchParams.get("sort") || "spread";
  const limitParam = Number(url.searchParams.get("limit") || 50);
  const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(50, limitParam)) : 50;

  const results = SAMPLE_OPPORTUNITIES.filter(item => {
    const searchable = `${item.coin} ${item.name} ${item.buyVenue} ${item.sellVenue} ${item.network}`.toLowerCase();
    const matchesSearch = !search || searchable.includes(search);
    const matchesRoute = route === "all" || item.route === route;
    return matchesSearch && matchesRoute;
  });

  results.sort((a, b) => {
    if (sort === "depth") return b.depth - a.depth;
    if (sort === "coin") return a.coin.localeCompare(b.coin);
    return b.spread - a.spread;
  });
  return results.slice(0, limit);
}

async function readJsonBody(request, limit = 8_192) {
  // Vercel exposes JSON bodies as request.body; the local Node server streams them.
  if (request.body !== undefined && request.body !== null) {
    const body = request.body;
    if (Buffer.isBuffer(body)) {
      if (body.length > limit) {
        throw Object.assign(new Error("Request body is too large"), { statusCode: 413 });
      }
      try {
        return JSON.parse(body.toString("utf8"));
      } catch {
        throw Object.assign(new Error("Request body must be valid JSON"), { statusCode: 400 });
      }
    }
    if (typeof body === "string") {
      if (Buffer.byteLength(body, "utf8") > limit) {
        throw Object.assign(new Error("Request body is too large"), { statusCode: 413 });
      }
      try {
        return JSON.parse(body);
      } catch {
        throw Object.assign(new Error("Request body must be valid JSON"), { statusCode: 400 });
      }
    }
    if (Buffer.byteLength(JSON.stringify(body), "utf8") > limit) {
      throw Object.assign(new Error("Request body is too large"), { statusCode: 413 });
    }
    return body;
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error("Request body is too large"), { statusCode: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("Request body must be valid JSON"), { statusCode: 400 });
  }
}

export async function handleApi(request, response, url) {
  if (url.pathname === "/api/health" && request.method === "GET") {
    sendJson(response, 200, { ok: true, mode: "sample", message: "Demo API is ready." });
    return;
  }

  if (url.pathname === "/api/summary" && request.method === "GET") {
    const venues = new Set(SAMPLE_OPPORTUNITIES.flatMap(item => [item.buyVenue, item.sellVenue]));
    const networks = new Set(SAMPLE_OPPORTUNITIES.map(item => item.network));
    sendJson(response, 200, {
      source: "illustrative sample data",
      opportunityCount: SAMPLE_OPPORTUNITIES.length,
      venueCount: venues.size,
      networkCount: networks.size
    });
    return;
  }

  if (url.pathname === "/api/opportunities" && request.method === "GET") {
    sendJson(response, 200, {
      source: "illustrative sample data",
      opportunities: filterOpportunities(url)
    });
    return;
  }

  const detailMatch = url.pathname.match(/^\/api\/opportunities\/([a-z0-9-]+)$/i);
  if (detailMatch && request.method === "GET") {
    const id = detailMatch[1].toLowerCase();
    const opportunity = SAMPLE_OPPORTUNITIES.find(item => item.id === id);
    if (!opportunity) {
      sendJson(response, 404, { error: "Sample opportunity not found." });
      return;
    }
    sendJson(response, 200, {
      source: "illustrative sample data",
      opportunity,
      feeModel: FEE_MODEL
    });
    return;
  }

  if (url.pathname === "/api/alerts" && request.method === "POST") {
    try {
      const body = await readJsonBody(request);
      const threshold = Number(body.threshold);
      const supportedChannels = new Set(["telegram", "email", "webhook"]);
      const channels = Array.isArray(body.channels)
        ? [...new Set(body.channels)]
        : typeof body.telegram === "boolean" ? (body.telegram ? ["telegram"] : []) : null;
      if (![0.25, 0.5, 1].includes(threshold)
        || !Array.isArray(channels)
        || channels.length === 0
        || channels.length > supportedChannels.size
        || channels.some(channel => !supportedChannels.has(channel))) {
        sendJson(response, 400, { error: "Choose a supported threshold and at least one sample alert channel." });
        return;
      }
      alertSequence += 1;
      const alert = {
        id: `sample-${alertSequence}`,
        threshold,
        channels,
        telegram: channels.includes("telegram"),
        createdAt: new Date().toISOString(),
        delivery: "disabled in demo"
      };
      demoAlerts.set(alert.id, alert);
      sendJson(response, 201, { saved: true, alert, notice: "No notification was sent; preferences are held in memory for this demo." });
    } catch (error) {
      sendJson(response, error.statusCode || 400, { error: error.message || "Could not save demo alert." });
    }
    return;
  }

  sendJson(response, 404, { error: "API route not found." });
}

export function methodNotAllowed(response) {
  sendJson(response, 405, { error: "Method not allowed." });
}

