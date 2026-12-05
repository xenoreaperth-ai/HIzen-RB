(() => {
    const THEME_KEY = "hizen-theme";
    const RECENT_KEY = "hizen-roblox-recent-places";
    const root = document.documentElement;

    // Shrink the header into a floating pill while scrolling down.
    const topbar = document.querySelector(".topbar");
    if (topbar) {
        let lastScrollY = window.scrollY;
        let scrollTicking = false;
        const mobileHeader = window.matchMedia("(max-width: 600px)");

        const updateTopbarOnScroll = () => {
            const currentY = window.scrollY;
            topbar.classList.toggle("is-compact", currentY > 48);

            if (mobileHeader.matches) {
                const delta = currentY - lastScrollY;
                if (currentY < 36) {
                    topbar.classList.remove("is-slide-hidden");
                } else if (delta > 14) {
                    // Keep the header visible during fast flick-scrolling.
                    topbar.classList.remove("is-slide-hidden");
                } else if (delta > 5) {
                    topbar.classList.add("is-slide-hidden");
                } else if (delta < -5) {
                    topbar.classList.remove("is-slide-hidden");
                }
            } else {
                topbar.classList.remove("is-slide-hidden");
            }

            lastScrollY = currentY;
            scrollTicking = false;
        };

        window.addEventListener("scroll", () => {
            if (!scrollTicking) {
                window.requestAnimationFrame(updateTopbarOnScroll);
                scrollTicking = true;
            }
        }, { passive: true });
        updateTopbarOnScroll();
    }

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

    if (themeToggle) {
        updateThemeButton();
        themeToggle.addEventListener("click", () => {
            const isLight = root.classList.toggle("light-theme");
            setStorage(THEME_KEY, isLight ? "light" : "dark");
            updateThemeButton();
        });
    }

    const el = {
        proxyStatus: document.getElementById("proxyStatus"),
        searchForm: document.getElementById("searchForm"),
        placeInput: document.getElementById("placeInput"),
        searchBtn: document.getElementById("searchBtn"),
        minOnePlayer: document.getElementById("minOnePlayer"),
        limitSelect: document.getElementById("limitSelect"),
        recentWrap: document.getElementById("recentWrap"),
        recentList: document.getElementById("recentList"),
        statusBanner: document.getElementById("statusBanner"),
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
            const res = await fetch(base + "/health", { cache: "no-store" });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.ok === true) {
                el.proxyStatus.textContent = "API ONLINE";
                el.proxyStatus.className = "proxy-badge proxy-badge--ok";
            } else {
                throw new Error("HTTP " + res.status);
            }
        } catch (_) {
            el.proxyStatus.textContent = "OFFLINE";
            el.proxyStatus.className = "proxy-badge proxy-badge--err";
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
                const diffPlayers = Number(a.playing ?? 0) - Number(b.playing ?? 0);
                if (diffPlayers !== 0) return diffPlayers;
                const diffPing = Number(a.ping ?? 9999) - Number(b.ping ?? 9999);
                if (diffPing !== 0) return diffPing;
                return Number(b.fps ?? 0) - Number(a.fps ?? 0);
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

        const res = await fetch(`${base}/servers?${params.toString()}`, {
            headers: { Accept: "application/json" },
            cache: "no-store",
            signal: AbortSignal.timeout(15000)
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            if (res.status === 429) {
                throw new Error("Roblox จำกัดคำขอชั่วคราว (429 Too Many Requests) กรุณารอสักครู่แล้วลองใหม่");
            }
            const apiMsg = data.error || data.errors?.[0]?.message;
            throw new Error(apiMsg || `ดึงข้อมูลเซิร์ฟเวอร์ไม่สำเร็จ (HTTP ${res.status})`);
        }
        if (!data || !Array.isArray(data.data)) {
            throw new Error("รูปแบบข้อมูลจาก API ไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง");
        }
        return data;
    };

    const fetchGameInfo = async (placeId) => {
        const base = getApiBase();
        if (!base) return null;
        try {
            const res = await fetch(`${base}/game-info?placeId=${encodeURIComponent(placeId)}`, {
                headers: { Accept: "application/json" },
                cache: "no-store",
                signal: AbortSignal.timeout(10000)
            });
            if (!res.ok) return null;
            return await res.json();
        } catch (_) {
            return null;
        }
    };

    let searchSequence = 0;
    const runSearch = async (overridePlaceId = "") => {
        const sequence = ++searchSequence;
        const placeId = overridePlaceId || extractPlaceId(el.placeInput.value);
        if (!placeId || !/^\d{1,20}$/.test(placeId)) {
            showStatus("ไม่พบ Place ID กรุณาวางลิงก์แมพ Roblox หรือกรอกตัวเลข Place ID ให้ถูกต้อง", "error");
            return;
        }

        el.searchBtn.disabled = true;
        el.searchBtn.textContent = "กำลังค้นหา...";
        showStatus("กำลังดึงรายชื่อเซิร์ฟเวอร์ที่คนน้อยที่สุดจาก Roblox...", "info");
        el.spotlightCard.hidden = true;
        el.resultsSection.hidden = true;

        state = { placeId, allServers: [], nextCursor: null };

        try {
            const [serverRes, gameInfo] = await Promise.all([
                fetchPage(placeId, null),
                fetchGameInfo(placeId)
            ]);

            if (sequence !== searchSequence) return;
            saveRecent(placeId, gameInfo?.name ? `${gameInfo.name} (${placeId})` : `Place ${placeId}`);

            state.allServers = Array.isArray(serverRes.data) ? serverRes.data : [];
            state.nextCursor = serverRes.nextPageCursor || null;

            if (state.allServers.length === 0) {
                showStatus("ไม่พบเซิร์ฟเวอร์สาธารณะที่เปิดอยู่สำหรับแมพนี้", "warn");
            } else {
                showStatus("", "info");
            }

            renderServers();

            if (el.autoJoin && el.autoJoin.checked) {
                const best = getFilteredServers()[0];
                if (best) {
                    window.location.href = buildAppJoinUrl(placeId, best.id);
                }
            }
        } catch (err) {
            if (sequence === searchSequence) {
                showStatus(err.name === "TimeoutError" ? "การเชื่อมต่อหมดเวลา กรุณาลองใหม่" : (err.message || "เกิดข้อผิดพลาดในการเชื่อมต่อ"), "error");
            }
        } finally {
            if (sequence === searchSequence) {
                el.searchBtn.disabled = false;
                el.searchBtn.textContent = "ค้นหาเซิร์ฟเวอร์";
            }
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
