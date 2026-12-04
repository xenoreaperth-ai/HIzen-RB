const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS_HEADERS
    }
  });
}

async function getJson(url) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "HizenRobloxServerFinder/1.0"
    },
    signal: AbortSignal.timeout(12000)
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.errors?.[0]?.message || `Roblox API returned HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  if (!data) throw new Error("Invalid JSON response from Roblox");
  return data;
}

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== "GET") {
      return jsonResponse({ error: "Method not allowed" }, 405);
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api/, "");

    if (path === "/health") {
      return jsonResponse({ ok: true, service: "hizen-roblox-api", timestamp: new Date().toISOString() });
    }

    if (path !== "/servers" && path !== "/game-info") {
      return jsonResponse({ error: "Not found" }, 404);
    }

    const placeId = url.searchParams.get("placeId") || "";
    if (!/^\d{1,20}$/.test(placeId)) {
      return jsonResponse({ error: "Invalid placeId" }, 400);
    }

    try {
      if (path === "/servers") {
        const rawLimit = url.searchParams.get("limit") || "100";
        const limit = ["10", "25", "50", "100"].includes(rawLimit) ? rawLimit : "100";
        const cursor = url.searchParams.get("cursor") || "";
        if (cursor.length > 2048) {
          return jsonResponse({ error: "Invalid cursor" }, 400);
        }

        const upstream = new URL(`https://games.roblox.com/v1/games/${placeId}/servers/Public`);
        upstream.searchParams.set("sortOrder", "Asc");
        upstream.searchParams.set("limit", limit);
        upstream.searchParams.set("excludeFullGames", "true");
        if (cursor) upstream.searchParams.set("cursor", cursor);

        const data = await getJson(upstream);
        if (!Array.isArray(data.data)) {
          return jsonResponse({ error: "Invalid response from Roblox" }, 502);
        }
        return jsonResponse({
          data: data.data,
          nextPageCursor: data.nextPageCursor || null,
          previousPageCursor: data.previousPageCursor || null
        });
      }

      const universe = await getJson(
        `https://apis.roblox.com/universes/v1/places/${placeId}/universe`
      );
      const universeId = universe.universeId;
      if (!universeId) {
        return jsonResponse({ error: "Universe not found" }, 404);
      }

      const [gamesResult, iconResult] = await Promise.allSettled([
        getJson(`https://games.roblox.com/v1/games?universeIds=${universeId}`),
        getJson(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${universeId}&size=150x150&format=Png&isCircular=false`)
      ]);
      const game = gamesResult.status === "fulfilled" ? gamesResult.value.data?.[0] || null : null;
      const iconUrl = iconResult.status === "fulfilled" ? iconResult.value.data?.[0]?.imageUrl || null : null;

      return jsonResponse({
        placeId,
        universeId,
        name: game?.name || null,
        creator: game?.creator?.name || null,
        playing: game?.playing ?? null,
        maxPlayers: game?.maxPlayers ?? null,
        iconUrl
      });
    } catch (error) {
      const status = error?.status === 429 ? 429 : (error?.status && error.status < 500 ? error.status : 502);
      return jsonResponse({
        error: error?.name === "TimeoutError"
          ? "Roblox API timed out. Please try again."
          : (error?.message || "Unable to connect to Roblox API")
      }, status);
    }
  }
};
