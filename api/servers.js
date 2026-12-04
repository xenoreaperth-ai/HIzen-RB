const ROBLOX_SERVERS_URL = "https://games.roblox.com/v1/games";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const placeId = String(req.query.placeId || "");
  if (!/^\\d{1,20}$/.test(placeId)) {
    return res.status(400).json({ error: "Invalid placeId" });
  }

  const requestedLimit = Number(req.query.limit || 100);
  const limit = [10, 25, 50, 100].includes(requestedLimit) ? requestedLimit : 100;
  const cursor = req.query.cursor == null ? "" : String(req.query.cursor);
  if (cursor.length > 2048) {
    return res.status(400).json({ error: "Invalid cursor" });
  }

  const params = new URLSearchParams({
    sortOrder: "Asc",
    limit: String(limit),
    excludeFullGames: "true"
  });
  if (cursor) params.set("cursor", cursor);

  try {
    const upstream = await fetch(
      `${ROBLOX_SERVERS_URL}/${placeId}/servers/Public?${params.toString()}`,
      {
        headers: {
          Accept: "application/json",
          "User-Agent": "HizenRobloxServerFinder/1.0"
        },
        signal: AbortSignal.timeout(12000)
      }
    );

    const body = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      const status = upstream.status === 429 ? 429 : (upstream.status >= 500 ? 502 : upstream.status);
      return res.status(status).json({
        error: body?.errors?.[0]?.message ||
          (upstream.status === 429
            ? "Roblox จำกัดคำขอชั่วคราว กรุณารอสักครู่แล้วลองใหม่"
            : "Roblox server request failed."),
        upstreamStatus: upstream.status
      });
    }

    if (!body || !Array.isArray(body.data)) {
      return res.status(502).json({ error: "Roblox ส่งข้อมูลเซิร์ฟเวอร์กลับมาไม่ถูกต้อง" });
    }

    return res.status(200).json({
      data: body.data,
      nextPageCursor: body.nextPageCursor || null,
      previousPageCursor: body.previousPageCursor || null
    });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    return res.status(502).json({
      error: timedOut
        ? "Roblox API ตอบกลับช้าเกินไป กรุณาลองใหม่"
        : "ไม่สามารถเชื่อมต่อ Roblox Servers API ได้"
    });
  }
}
