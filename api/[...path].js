import { handleApi, methodNotAllowed } from "../backend/src/routes.js";

export default async function handler(request, response) {
  let url;
  try {
    url = new URL(request.url || "/", `https://${request.headers.host || "localhost"}`);
  } catch {
    response.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify({ error: "Invalid request URL." }));
    return;
  }

  if (request.method !== "GET" && request.method !== "POST") {
    methodNotAllowed(response);
    return;
  }

  await handleApi(request, response, url);
}
