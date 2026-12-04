export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  // API ON/OFF
  if (process.env.API_ENABLED === "false") {
    return res.status(503).json({
      ok: false,
      error: "API_DISABLED",
      message: "HIzen API is currently disabled."
    });
  }

  // API WORKING
  res.status(200).json({
    ok: true,
    service: "hizen-roblox-api",
    timestamp: new Date().toISOString()
  });
}
