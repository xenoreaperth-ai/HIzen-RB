
const ROBLOX_SERVERS_URL = "https://games.roblox.com/v1/games";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  // API ON/OFF
  if (process.env.API_ENABLED === "false") {
    return res.status(503).json({
      error: "API_DISABLED",
      message: "HIzen API is currently disabled."
    });
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const placeId = String(req.query.placeId || "");

  if (!/^\d{1,20}$/.test(placeId)) {
    return res.status(400).json({ error: "Invalid placeId" });
  }

  const requestedLimit = Number(req.query.limit || 100);
  const limit = [10, 25, 50, 100].includes(requestedLimit)
    ? requestedLimit
    : 100;

  const params = new URLSearchParams({
    sortOrder: "Asc",
    limit: String(limit),
    excludeFullGames: "true"
  });

  if (req.query.cursor) {
    const cursor = String(req.query.cursor);

    if (cursor.length > 2048) {
      return res.status(400).json({ error: "Invalid cursor" });
    }

    params.set("cursor", cursor);
  }

  try {
    const upstream = await fetch(
      `${ROBLOX_SERVERS_URL}/${placeId}/servers/Public?${params.toString()}`,
      {
        headers: {
          Accept: "application/json",
          "User-Agent": "HizenRobloxServerFinder/1.0"
        }
      }
    );

    const body = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      const message =
        body.errors?.[0]?.message ||
        (upstream.status === 429
          ? "Roblox rate limit reached. Please wait and try again."
          : "Roblox server request failed.");

      return res.status(upstream.status).json({
        error: message,
        details: body
      });
    }

    return res.status(200).json({
      data: Array.isArray(body.data) ? body.data : [],
      nextPageCursor: body.nextPageCursor || null,
      previousPageCursor: body.previousPageCursor || null
    });

  } catch (error) {
    return res.status(502).json({
      error: "Unable to connect to Roblox servers API.",
      details: error.message
    });
  }
}
