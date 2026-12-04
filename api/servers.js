module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const placeId = String(req.query.placeId || "");
  if (!/^\\d+$/.test(placeId)) {
    return res.status(400).json({ error: "Invalid placeId" });
  }

  const rawLimit = String(req.query.limit || "100");
  const limit = ["10", "25", "50", "100"].includes(rawLimit) ? rawLimit : "100";
  const upstream = new URL(
    `https://games.roblox.com/v1/games/${placeId}/servers/Public`
  );
  upstream.searchParams.set("sortOrder", "Asc");
  upstream.searchParams.set("limit", limit);
  upstream.searchParams.set("excludeFullGames", "true");
  if (req.query.cursor) upstream.searchParams.set("cursor", String(req.query.cursor));

  try {
    const response = await fetch(upstream, {
      headers: { "User-Agent": "HizenRobloxServerFinder/1.0" }
    });
    const body = await response.text();
    res.status(response.status);
    res.setHeader("Content-Type", response.headers.get("content-type") || "application/json; charset=utf-8");
    return res.send(body);
  } catch (error) {
    return res.status(502).json({ error: "Roblox servers API is temporarily unavailable" });
  }
};
