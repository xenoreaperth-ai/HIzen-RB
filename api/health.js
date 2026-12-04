export default function handler(req, res) {
  if (process.env.API_ENABLED === "false") {
    return res.status(503).json({
      ok: false,
      message: "API is disabled"
    });
  }

  res.setHeader("Cache-Control", "no-store");

  res.status(200).json({
    ok: true,
    service: "hizen-roblox-api",
    timestamp: new Date().toISOString()
  });
}
