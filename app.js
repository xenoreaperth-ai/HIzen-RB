(() => {
    const THEME_KEY = "hizen-theme";
    const PROXY_KEY = "hizen-roblox-api-base";
    const RECENT_KEY = "hizen-roblox-recent-places";
    const root = document.documentElement;

    const getStorage = (key) => {
        try {
            return localStorage.getItem(key);
        } catch (_) {
            return null;
        }
    };

    const setStorage = (key, value) => {
        try {
            if (value === null || value === "") {
                localStorage.removeItem(key);
            } else {
                localStorage.setItem(key, value);
            }
        } catch (_) {}
    };

    const themeToggle = document.getElementById("themeToggle");
    const updateThemeButton = () => {
        const isLight = root.classList.contains("light-theme");
        themeToggle.textContent = isLight ? "☾ โหมดมืด" : "☀ โหมดสว่าง";
        themeToggle.setAttribute("aria-pressed", String(isLight));
    };

    updateThemeButton();
    themeToggle.addEventListener("click", () => {
        const isLight = root.classList.toggle("light-theme");
        setStorage(THEME_KEY, isLight ? "light" : "dark");
        updateThemeButton();
    });

    const el = {
        proxyStatus: document.getElementById("proxyStatus"),
        searchForm: document.getElementById("searchForm"),
        placeInput: document.getElementById("placeInput"),
        searchBtn: document.getElementById("searchBtn"),
        minOnePlayer: document.getElementById("minOnePlayer"),
        autoJoin: document.getElementById("autoJoin"),
        limitSelect: document.getElementById("limitSelect"),
        recentWrap: document.getElementById("recentWrap"),
        recentList: document.getElementById("recentList"),
        statusBanner: document.getElementById("statusBanner"),
        gameInfoCard: document.getElementById("gameInfoCard"),
        gameIcon: document.getElementById("gameIcon"),
        gameName: document.getElementById("gameName"),
        gameCreator: document.getElementById("gameCreator"),
        gamePlaying: document.getElementById("gamePlaying"),
        gameMaxPlayers: document.getElementById("gameMaxPlayers"),
        gamePageLink: document.getElementById("gamePageLink"),
        spotlightCard: document.getElementById("spotlightCard"),
        bestPlayers: document.getElementById("bestPlayers"),
        bestMetrics: document.getElementById("bestMetrics"),
        bestJoinApp: document.getElementById("bestJoinApp"),
        bestJoinWeb: document.getElementById("bestJoinWeb"),
        bestCopyJob: document.getElementById("bestCopyJob"),
        resultsSection: document.getElementById("resultsSection"),
        serverCount: document.getElementById("serverCount"),
        nextPageBtn: document.getElementById("nextPageBtn"),
        serverGrid: document.getElementById("serverGrid")
    };

    const getApiBase = () => {
        if (window.location.protocol === "file:") return "";
        return "/api";
    };

    const checkProxyHealth = async () => {
        const base = getApiBase();
        if (!base) {
            el.proxyStatus.textContent = "เปิดผ่าน file:// (ต้องรัน server.ps1 หรือตั้ง Proxy URL)";
            el.proxyStatus.className = "proxy-badge proxy-badge--warn";
            return;
        }
        try {
            const res = await fetch(base + "/health");
            if (res.ok) {
                el.proxyStatus.textContent = "Proxy พร้อมใช้งาน";
                el.proxyStatus.className = "proxy-badge proxy-badge--ok";
            } else {
                throw new Error("HTTP " + res.status);
            }
        } catch (_) {
            el.proxyStatus.textContent = "เชื่อมต่อ Proxy ไม่ได้";
            el.proxyStatus.className = "proxy-badge proxy-badge--warn";
        }
    };

    checkProxyHealth();

    const extractPlaceId = (raw) => {
        const text = (raw || "").trim();
        if (!text) return "";
        if (/^\d+$/.test(text)) return text;

        const gamesMatch = text.match(/roblox\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?games\/(\d+)/i);
        if (gamesMatch) return gamesMatch[1];

        const queryMatch = text.match(/(?:[?&:/]|^)placeId=(\d+)/i);
        if (queryMatch) return queryMatch[1];

        return "";
    };

    const buildAppJoinUrl = (placeId, jobId) =>
        `roblox://experiences/start?placeId=${encodeURIComponent(placeId)}&gameInstanceId=${encodeURIComponent(jobId)}`;

    const buildWebJoinUrl = (placeId, jobId) =>
        `https://www.roblox.com/games/start?placeId=${encodeURIComponent(placeId)}&gameInstanceId=${encodeURIComponent(jobId)}`;

    const copyText = async (text, button) => {
        const original = button.textContent;
        try {
            await navigator.clipboard.writeText(text);
            button.textContent = "คัดลอกแล้ว!";
        } catch (_) {
            button.textContent = "คัดลอกไม่สำเร็จ";
        }
        setTimeout(() => {
            button.textContent = original;
        }, 1400);
    };

    const showStatus = (message, kind = "info") => {
        if (!message) {
            el.statusBanner.hidden = true;
            el.statusBanner.textContent = "";
            return;
        }
        el.statusBanner.hidden = false;
        el.statusBanner.className = `status-banner status-banner--${kind}`;
        el.statusBanner.textContent = message;
    };

    const loadRecents = () => {
        try {
            const parsed = JSON.parse(getStorage(RECENT_KEY) || "[]");
            return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
            return [];
        }
    };

    const saveRecent = (placeId, label) => {
        const list = loadRecents().filter((item) => item.placeId !== placeId);
        list.unshift({ placeId, label: label || "Place " + placeId });
        setStorage(RECENT_KEY, JSON.stringify(list.slice(0, 6)));
        renderRecents();
    };

    const renderRecents = () => {
        const list = loadRecents();
        el.recentList.innerHTML = "";
        if (list.length === 0) {
            el.recentWrap.hidden = true;
            return;
        }
        el.recentWrap.hidden = false;
        list.forEach((item) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "recent-chip";
            btn.textContent = item.label;
            btn.addEventListener("click", () => {
                el.placeInput.value = item.placeId;
                runSearch(item.placeId);
            });
            el.recentList.appendChild(btn);
        });
    };

    renderRecents();

    let state = {
        placeId: "",
        allServers: [],
        nextCursor: null
    };

    const fallbackGameIcon = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
          <defs>
            <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#101b2b"/>
              <stop offset="1" stop-color="#071018"/>
            </linearGradient>
            <linearGradient id="glow" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#55f4ed"/>
              <stop offset="1" stop-color="#368bff"/>
            </linearGradient>
            <filter id="blur"><feGaussianBlur stdDeviation="10"/></filter>
          </defs>
          <rect width="256" height="256" rx="42" fill="url(#bg)"/>
          <circle cx="128" cy="118" r="76" fill="#20d9dc" opacity=".16" filter="url(#blur)"/>
          <path d="M128 48 195 87v82l-67 39-67-39V87z" fill="none" stroke="url(#glow)" stroke-width="5" opacity=".9"/>
          <path d="m128 48 67 39-67 40-67-40z" fill="#54e8e7" opacity=".15"/>
          <path d="M128 127v81m-67-121 67 40 67-40" fill="none" stroke="url(#glow)" stroke-width="4" opacity=".85"/>
          <path d="M103 103h18v18h-18zm32 0h18v18h-18zm-32 32h18v18h-18zm32 0h18v18h-18z" fill="#bafcff" opacity=".9"/>
          <text x="128" y="235" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" font-weight="700" letter-spacing="4" fill="#82dfff">ROBLOX</text>
        </svg>`);
    
    el.gameIcon.addEventListener("error", () => {
        const stage = Number(el.gameIcon.dataset.imageFallbackStage || "0");
        if (stage === 0 && el.gameIcon.dataset.iconFallback) {
            el.gameIcon.dataset.imageFallbackStage = "1";
            el.gameIcon.src = el.gameIcon.dataset.iconFallback;
            return;
        }
        if (stage < 2) {
            el.gameIcon.dataset.imageFallbackStage = "2";
            el.gameIcon.src = fallbackGameIcon;
        }
    });

    const renderGameInfo = (info, placeId) => {
        if (!info || !info.name) {
            el.gameInfoCard.hidden = true;
            return;
        }
        el.gameInfoCard.hidden = false;
        el.gameName.textContent = info.name;
        el.gameCreator.textContent = info.creator ? "ผู้สร้าง: " + info.creator : "";
        el.gamePlaying.textContent =
            typeof info.playing === "number"
                ? `กำลังเล่นทั้งหมด: ${info.playing.toLocaleString("th-TH")} คน`
                : "กำลังเล่น: -";
        el.gameMaxPlayers.textContent =
            typeof info.maxPlayers === "number"
                ? `สูงสุดต่อห้อง: ${info.maxPlayers} คน`
                : "สูงสุดต่อห้อง: -";
        el.gamePageLink.href = `https://www.roblox.com/games/${encodeURIComponent(placeId)}`;
        el.gameIcon.dataset.imageFallbackStage = "0";
        el.gameIcon.dataset.iconFallback = info.iconUrl || "";
        el.gameIcon.alt = info.name;
        el.gameIcon.hidden = false;
        el.gameIcon.src = info.coverUrl || info.iconUrl || fallbackGameIcon;
    };

    const getFilteredServers = () => {
        const minPlayers = el.minOnePlayer.checked ? 1 : 0;
        return state.allServers
            .filter((srv) => {
                const playing = Number(srv.playing ?? 0);
                const maxPlayers = Number(srv.maxPlayers ?? 0);
                if (maxPlayers > 0 && playing >= maxPlayers) return false;
                return playing >= minPlayers;
            })
            .sort((a, b) => {
                const diffPlayers = (a.playing ?? 0) - (b.playing ?? 0);
                if (diffPlayers !== 0) return diffPlayers;
                const diffPing = (a.ping ?? 9999) - (b.ping ?? 9999);
                if (diffPing !== 0) return diffPing;
                return (b.fps ?? 0) - (a.fps ?? 0);
            });
    };

    const renderServers = () => {
        const list = getFilteredServers();
        el.serverGrid.innerHTML = "";
        el.serverCount.textContent = String(list.length);
        el.resultsSection.hidden = state.allServers.length === 0;
        el.nextPageBtn.hidden = !state.nextCursor;

        if (list.length === 0) {
            el.spotlightCard.hidden = true;
            if (state.allServers.length > 0) {
                showStatus(
                    "พบเซิร์ฟเวอร์ แต่ไม่ตรงเงื่อนไขตัวกรอง (ลองปิดตัวเลือก 'อย่างน้อย 1 คน' หรือโหลดหน้าถัดไป)",
                    "warn"
                );
            }
            return;
        }

        const best = list[0];
        el.spotlightCard.hidden = false;
        el.bestPlayers.textContent = `${best.playing ?? 0} / ${best.maxPlayers ?? "?"} คน`;

        el.bestMetrics.innerHTML = "";
        [
            `Ping: ${best.ping ?? "-"} ms`,
            `FPS: ${typeof best.fps === "number" ? best.fps.toFixed(1) : "-"}`,
            `JobId: ${best.id}`
        ].forEach((text) => {
            const span = document.createElement("span");
            span.textContent = text;
            el.bestMetrics.appendChild(span);
        });

        el.bestJoinApp.href = buildAppJoinUrl(state.placeId, best.id);
        el.bestJoinWeb.href = buildWebJoinUrl(state.placeId, best.id);
        el.bestCopyJob.onclick = () => copyText(best.id, el.bestCopyJob);

        list.forEach((srv, index) => {
            const playing = Number(srv.playing ?? 0);
            const maxPlayers = Math.max(Number(srv.maxPlayers ?? 1), 1);
            const pct = Math.min(100, Math.round((playing / maxPlayers) * 100));

            const card = document.createElement("article");
            card.className = "server-card";

            const top = document.createElement("div");
            top.className = "server-card-top";

            const rank = document.createElement("span");
            rank.className = "server-rank";
            rank.textContent = `#${index + 1}`;

            const players = document.createElement("span");
            players.className = "server-players";
            players.textContent = `${playing} / ${srv.maxPlayers ?? "?"} คน`;
            top.append(rank, players);

            const bar = document.createElement("div");
            bar.className = "capacity-bar";
            const fill = document.createElement("div");
            fill.className = "capacity-fill";
            fill.style.width = pct + "%";
            bar.appendChild(fill);

            const specs = document.createElement("div");
            specs.className = "server-specs";
            const pingEl = document.createElement("span");
            pingEl.textContent = `Ping: ${srv.ping ?? "-"} ms`;
            const fpsEl = document.createElement("span");
            fpsEl.textContent = `FPS: ${typeof srv.fps === "number" ? srv.fps.toFixed(1) : "-"}`;
            specs.append(pingEl, fpsEl);

            const jobEl = document.createElement("div");
            jobEl.className = "server-jobid";
            jobEl.textContent = srv.id;

            const actions = document.createElement("div");
            actions.className = "server-actions";

            const joinApp = document.createElement("a");
            joinApp.className = "btn btn-primary";
            joinApp.href = buildAppJoinUrl(state.placeId, srv.id);
            joinApp.textContent = "จอย (App)";

            const joinWeb = document.createElement("a");
            joinWeb.className = "btn btn-secondary";
            joinWeb.href = buildWebJoinUrl(state.placeId, srv.id);
            joinWeb.target = "_blank";
            joinWeb.rel = "noopener noreferrer";
            joinWeb.textContent = "เปิดเว็บ";

            const copyBtn = document.createElement("button");
            copyBtn.type = "button";
            copyBtn.className = "btn btn-ghost";
            copyBtn.textContent = "คัดลอก ID";
            copyBtn.addEventListener("click", () => copyText(srv.id, copyBtn));

            actions.append(joinApp, joinWeb, copyBtn);
            card.append(top, bar, specs, jobEl, actions);
            el.serverGrid.appendChild(card);
        });
    };

    const fetchPage = async (placeId, cursor = null) => {
        const base = getApiBase();
        if (!base) {
            throw new Error(
                "กรุณาเปิดเว็บผ่านเซิร์ฟเวอร์ (รัน start.bat หรือ server.ps1) หรือตั้งค่า Proxy URL ก่อนครับ"
            );
        }

        const params = new URLSearchParams({
            placeId,
            limit: el.limitSelect.value
        });
        if (cursor) params.set("cursor", cursor);

        const res = await fetch(`${base}/servers?${params.toString()}`);
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            if (res.status === 429) {
                throw new Error("Roblox จำกัดคำขอชั่วคราว (429 Too Many Requests) กรุณารอสักครู่แล้วลองใหม่");
            }
            const apiMsg = data.error || data.errors?.[0]?.message;
            throw new Error(apiMsg || `ดึงข้อมูลเซิร์ฟเวอร์ไม่สำเร็จ (HTTP ${res.status})`);
        }
        return data;
    };

    const fetchGameInfo = async (placeId) => {
        const base = getApiBase();
        if (!base) return null;
        try {
            const res = await fetch(`${base}/game-info?placeId=${encodeURIComponent(placeId)}`);
            if (!res.ok) return null;
            return await res.json();
        } catch (_) {
            return null;
        }
    };

    const runSearch = async (overridePlaceId = "") => {
        const placeId = overridePlaceId || extractPlaceId(el.placeInput.value);
        if (!placeId) {
            showStatus("ไม่พบ Place ID กรุณาวางลิงก์แมพ Roblox หรือกรอกตัวเลข Place ID ให้ถูกต้อง", "error");
            return;
        }

        el.searchBtn.disabled = true;
        el.searchBtn.textContent = "กำลังค้นหา...";
        showStatus("กำลังดึงรายชื่อเซิร์ฟเวอร์ที่คนน้อยที่สุดจาก Roblox...", "info");
        el.spotlightCard.hidden = true;
        el.resultsSection.hidden = true;
        el.gameInfoCard.hidden = true;

        state = { placeId, allServers: [], nextCursor: null };

        try {
            const [serverRes, gameInfo] = await Promise.all([
                fetchPage(placeId, null),
                fetchGameInfo(placeId)
            ]);

            renderGameInfo(gameInfo, placeId);
            saveRecent(placeId, gameInfo?.name ? `${gameInfo.name} (${placeId})` : `Place ${placeId}`);

            state.allServers = Array.isArray(serverRes.data) ? serverRes.data : [];
            state.nextCursor = serverRes.nextPageCursor || null;

            if (state.allServers.length === 0) {
                showStatus("ไม่พบเซิร์ฟเวอร์สาธารณะที่เปิดอยู่สำหรับแมพนี้", "warn");
            } else {
                showStatus("", "info");
            }

            renderServers();

            if (el.autoJoin.checked) {
                const best = getFilteredServers()[0];
                if (best) {
                    window.location.href = buildAppJoinUrl(placeId, best.id);
                }
            }
        } catch (err) {
            showStatus(err.message || "เกิดข้อผิดพลาดในการเชื่อมต่อ", "error");
        } finally {
            el.searchBtn.disabled = false;
            el.searchBtn.textContent = "ค้นหาเซิร์ฟเวอร์";
        }
    };

    el.searchForm.addEventListener("submit", (event) => {
        event.preventDefault();
        runSearch();
    });

    el.minOnePlayer.addEventListener("change", () => {
        if (state.allServers.length > 0) {
            showStatus("", "info");
            renderServers();
        }
    });

    el.nextPageBtn.addEventListener("click", async () => {
        if (!state.nextCursor || !state.placeId) return;
        el.nextPageBtn.disabled = true;
        el.nextPageBtn.textContent = "กำลังโหลด...";
        try {
            const nextRes = await fetchPage(state.placeId, state.nextCursor);
            const more = Array.isArray(nextRes.data) ? nextRes.data : [];
            const seen = new Set(state.allServers.map((s) => s.id));
            more.forEach((s) => {
                if (!seen.has(s.id)) state.allServers.push(s);
            });
            state.nextCursor = nextRes.nextPageCursor || null;
            renderServers();
        } catch (err) {
            showStatus(err.message || "โหลดหน้าถัดไปไม่สำเร็จ", "error");
        } finally {
            el.nextPageBtn.disabled = false;
            el.nextPageBtn.textContent = "โหลดหน้าถัดไป";
        }
    });
})();
