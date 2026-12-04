const CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
};

function jsonResponse(body, status = 200) {
    return new Response(typeof body === "string" ? body : JSON.stringify(body), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            ...CORS_HEADERS
        }
    });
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
            return jsonResponse({ ok: true });
        }

        if (path === "/servers") {
            const placeId = url.searchParams.get("placeId") || "";
            if (!/^\\d{1,20}$/.test(placeId)) {
                return jsonResponse({ error: "Invalid placeId" }, 400);
            }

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

            try {
                const resp = await fetch(upstream, {
                    headers: { Accept: "application/json", "User-Agent": "HizenRobloxServerFinder/1.0" }
                });
                const data = await resp.json().catch(() => null);
                if (!resp.ok) {
                    return jsonResponse({
                        error: data?.errors?.[0]?.message || "Roblox server request failed",
                        upstreamStatus: resp.status
                    }, resp.status === 429 ? 429 : (resp.status >= 500 ? 502 : resp.status));
                }
                if (!data || !Array.isArray(data.data)) {
                    return jsonResponse({ error: "Invalid response from Roblox" }, 502);
                }
                return jsonResponse({
                    data: data.data,
                    nextPageCursor: data.nextPageCursor || null,
                    previousPageCursor: data.previousPageCursor || null
                });
            } catch (_) {
                return jsonResponse({ error: "Unable to connect to Roblox Servers API" }, 502);
            }
        }

        if (path === "/game-info") {
            const placeId = url.searchParams.get("placeId") || "";
            if (!/^\d+$/.test(placeId)) {
                return jsonResponse({ error: "Invalid placeId" }, 400);
            }

            const uResp = await fetch(
                `https://apis.roblox.com/universes/v1/places/${placeId}/universe`
            );
            if (!uResp.ok) {
                return jsonResponse({ error: "Failed to resolve universeId" }, uResp.status);
            }
            const { universeId } = await uResp.json();
            if (!universeId) {
                return jsonResponse({ error: "Universe not found" }, 404);
            }

            const [gResp, tResp] = await Promise.all([
                fetch(`https://games.roblox.com/v1/games?universeIds=${universeId}`),
                fetch(
                    `https://thumbnails.roblox.com/v1/games/icons?universeIds=${universeId}&size=150x150&format=Png&isCircular=false`
                )
            ]);

            const gJson = gResp.ok ? await gResp.json() : null;
            const tJson = tResp.ok ? await tResp.json() : null;
            const gameObj = gJson?.data?.[0] || null;
            const iconUrl = tJson?.data?.[0]?.imageUrl || null;

            return jsonResponse({
                placeId,
                universeId,
                name: gameObj?.name || null,
                creator: gameObj?.creator?.name || null,
                playing: gameObj?.playing ?? null,
                maxPlayers: gameObj?.maxPlayers ?? null,
                iconUrl
            });
        }

        return jsonResponse({ error: "Not found" }, 404);
    }
};
