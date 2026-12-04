
async function getJson(url) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "HizenRobloxServerFinder/1.0"
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.errors?.[0]?.message ||
      `Roblox API returned HTTP ${response.status}`
    );

    error.status = response.status;
    throw error;
  }

  return data;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");

  // API ON/OFF
  if (process.env.API_ENABLED === "false") {
    res.setHeader("Cache-Control", "no-store");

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

  try {
    const universe = await getJson(
      `https://apis.roblox.com/universes/v1/places/${placeId}/universe`
    );

    const universeId = universe.universeId;

    if (!universeId) {
      return res.status(404).json({
        error: "Universe not found for this placeId."
      });
    }

    const [gamesResult, iconResult] = await Promise.allSettled([
      getJson(
        `https://games.roblox.com/v1/games?universeIds=${universeId}`
      ),
      getJson(
        `https://thumbnails.roblox.com/v1/games/icons?universeIds=${universeId}&size=150x150&format=Png&isCircular=false`
      )
    ]);

    const game = gamesResult.status === "fulfilled"
      ? gamesResult.value.data?.[0] || null
      : null;

    const icon = iconResult.status === "fulfilled"
      ? iconResult.value.data?.[0]?.imageUrl || null
      : null;

    return res.status(200).json({
      placeId,
      universeId,
      name: game?.name || null,
      creator: game?.creator?.name || null,
      playing: game?.playing ?? null,
      maxPlayers: game?.maxPlayers ?? null,
      iconUrl: icon
    });

  } catch (error) {
    return res.status(error.status || 502).json({
      error: error.message ||
        "Unable to connect to Roblox game API."
    });
  }
}
