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

  try {
    const universeResponse = await fetch(
      `https://apis.roblox.com/universes/v1/places/${placeId}/universe`
    );
    if (!universeResponse.ok) {
      return res.status(universeResponse.status).json({ error: "Failed to resolve universeId" });
    }

    const universeData = await universeResponse.json();
    const universeId = universeData.universeId;
    if (!universeId) return res.status(404).json({ error: "Universe not found" });

    const [gameResponse, thumbnailResponse] = await Promise.all([
      fetch(`https://games.roblox.com/v1/games?universeIds=${universeId}`),
      fetch(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${universeId}&size=150x150&format=Png&isCircular=false`)
    ]);

    const gameData = gameResponse.ok ? await gameResponse.json() : null;
    const thumbnailData = thumbnailResponse.ok ? await thumbnailResponse.json() : null;
    const game = gameData && gameData.data && gameData.data[0];
    const iconUrl = thumbnailData && thumbnailData.data && thumbnailData.data[0]
      ? thumbnailData.data[0].imageUrl
      : null;

    return res.status(200).json({
      placeId,
      universeId,
      name: game ? game.name : null,
      creator: game && game.creator ? game.creator.name : null,
      playing: game ? game.playing : null,
      maxPlayers: game ? game.maxPlayers : null,
      iconUrl
    });
  } catch (error) {
    return res.status(502).json({ error: "Roblox game info API is temporarily unavailable" });
  }
};
