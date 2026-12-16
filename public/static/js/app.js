document.addEventListener("DOMContentLoaded", () => {
    // Security helpers to prevent DOM XSS and unsafe URL schemes
    function escapeHtml(val) {
        return String(val ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function safeHttpUrl(url) {
        try {
            const parsed = new URL(String(url || ""), window.location.origin);
            if (parsed.protocol === "https:" || parsed.protocol === "http:") {
                return parsed.href;
            }
        } catch (e) {}
        return "#";
    }

    function sanitizeSettingsForStorage(cfg) {
        if (!cfg || typeof cfg !== "object") return cfg;
        const copy = { ...cfg };
        delete copy.bot_token; // Never persist plaintext Telegram Bot Token in localStorage
        return copy;
    }

    let currentTf = "1h";
    let chartManager = null;

    // Initialize Chart
    if (typeof GoldChartManager !== "undefined") {
        chartManager = new GoldChartManager("candleChartContainer");
    }

    // Timeframe selector buttons
    const tfButtons = document.querySelectorAll(".tf-btn");
    tfButtons.forEach(btn => {
        btn.addEventListener("click", (e) => {
            tfButtons.forEach(b => b.classList.remove("active"));
            e.target.classList.add("active");
            currentTf = e.target.getAttribute("data-tf");
            loadDashboardData();
        });
    });

    // Refresh button
    const refreshBtn = document.getElementById("refreshBtn");
    if (refreshBtn) {
        refreshBtn.addEventListener("click", () => {
            loadDashboardData();
            loadWhaleRadar();
            loadMacroLongTerm();
        });
    }

    // Toggle switches
    const toggleEMA = document.getElementById("toggleEMA");
    if (toggleEMA && chartManager) {
        toggleEMA.addEventListener("change", (e) => {
            chartManager.setEMAVisible(e.target.checked);
        });
    }

    const toggleBB = document.getElementById("toggleBB");
    if (toggleBB && chartManager) {
        toggleBB.addEventListener("change", (e) => {
            chartManager.setBBVisible(e.target.checked);
        });
    }

    const toggleSignals = document.getElementById("toggleSignals");
    if (toggleSignals) {
        toggleSignals.addEventListener("change", () => {
            loadDashboardData();
        });
    }

    // Backtest Button
    const runBacktestBtn = document.getElementById("runBacktestBtn");
    if (runBacktestBtn) {
        runBacktestBtn.addEventListener("click", () => {
            runBacktest();
        });
    }

    // AI Optimization Button
    const runOptimizeBtn = document.getElementById("runOptimizeBtn");
    if (runOptimizeBtn) {
        runOptimizeBtn.addEventListener("click", runAIOptimization);
    }

    // Paper Trading Elements
    const paperEquity = document.getElementById("paperEquity");
    const paperPnL = document.getElementById("paperPnL");
    const paperPositionBox = document.getElementById("paperPositionBox");
    const paperPosStatus = document.getElementById("paperPosStatus");

    const paperBuyBtn = document.getElementById("paperBuyBtn");
    const paperSellBtn = document.getElementById("paperSellBtn");
    const paperCloseBtn = document.getElementById("paperCloseBtn");
    const paperResetBtn = document.getElementById("paperResetBtn");
    const paperAmountOz = document.getElementById("paperAmountOz");
    const paperAmountMinus = document.getElementById("paperAmountMinus");
    const paperAmountPlus = document.getElementById("paperAmountPlus");

    if (paperBuyBtn) paperBuyBtn.addEventListener("click", () => placePaperTrade("BUY"));
    if (paperSellBtn) paperSellBtn.addEventListener("click", () => placePaperTrade("SELL"));
    if (paperCloseBtn) paperCloseBtn.addEventListener("click", () => closePaperTrade(null));
    if (paperResetBtn) paperResetBtn.addEventListener("click", resetPaperAccount);

    if (paperAmountMinus && paperAmountOz) {
        paperAmountMinus.addEventListener("click", () => {
            let val = parseFloat(paperAmountOz.value) || 1.0;
            val = Math.max(0.1, parseFloat((val - 0.5).toFixed(1)));
            paperAmountOz.value = val;
        });
    }

    if (paperAmountPlus && paperAmountOz) {
        paperAmountPlus.addEventListener("click", () => {
            let val = parseFloat(paperAmountOz.value) || 1.0;
            val = Math.min(100.0, parseFloat((val + 0.5).toFixed(1)));
            paperAmountOz.value = val;
        });
    }

    // Toggle Mode Button for First Bank Section
    const toggleQuoteViewBtn = document.getElementById("toggleQuoteViewBtn");
    const nativeQuoteBoard = document.getElementById("nativeQuoteBoard");
    const iframeQuoteWrapper = document.getElementById("iframeQuoteWrapper");
    const toggleQuoteModeText = document.getElementById("toggleQuoteModeText");

    if (toggleQuoteViewBtn && nativeQuoteBoard && iframeQuoteWrapper && toggleQuoteModeText) {
        toggleQuoteViewBtn.addEventListener("click", () => {
            if (iframeQuoteWrapper.style.display === "none") {
                iframeQuoteWrapper.style.display = "block";
                nativeQuoteBoard.style.display = "none";
                toggleQuoteModeText.textContent = "切換原生手機版";
            } else {
                iframeQuoteWrapper.style.display = "none";
                nativeQuoteBoard.style.display = "flex";
                toggleQuoteModeText.textContent = "切換原廠網頁";
            }
        });
    }

    // Global Event & News Tab Switcher Function
    window.switchEventTab = function(tabName) {
        const tabCal = document.getElementById("tabCalendarBtn");
        const tabNw = document.getElementById("tabNewsBtn");
        const calContainer = document.getElementById("eventsTimelineContainer");
        const nwContainer = document.getElementById("liveNewsContainer");

        if (tabName === "calendar") {
            if (calContainer) calContainer.style.display = "block";
            if (nwContainer) nwContainer.style.display = "none";
            if (tabCal) tabCal.className = "event-tab-btn active calendar";
            if (tabNw) tabNw.className = "event-tab-btn news";
        } else if (tabName === "news") {
            if (calContainer) calContainer.style.display = "none";
            if (nwContainer) nwContainer.style.display = "block";
            if (tabCal) tabCal.className = "event-tab-btn calendar";
            if (tabNw) tabNw.className = "event-tab-btn active news";
        }
    };

    const tabCal = document.getElementById("tabCalendarBtn");
    const tabNw = document.getElementById("tabNewsBtn");
    if (tabCal) tabCal.addEventListener("click", () => window.switchEventTab("calendar"));
    if (tabNw) tabNw.addEventListener("click", () => window.switchEventTab("news"));

    // Initial Data Fetching
    loadDashboardData();
    loadPaperAccount();
    loadWhaleRadar();
    loadMacroLongTerm();
    loadDailyEvents();
    loadOptimizationStatus();
    loadFirstBankRates();
    loadSpotQuoteBoard();
    loadAlertSettings();

    // Auto polling every 15 seconds
    setInterval(() => {
        loadDashboardData(true);
        loadPaperAccount();
        loadWhaleRadar();
        loadMacroLongTerm();
        loadDailyEvents();
        loadOptimizationStatus();
        loadFirstBankRates();
        loadSpotQuoteBoard();
        loadAlertSettings(true);
    }, 15000);

    async function loadDashboardData(silent = false) {
        try {
            // Fetch candles & signal analysis
            const res = await fetch(`/api/gold/candles?symbol=XAUUSD&interval=${currentTf}`);
            const json = await res.json();
            
            if (json && json.data && chartManager) {
                try {
                    chartManager.updateData(json.data);
                } catch (e) {
                    console.warn("Chart rendering warning:", e);
                }
            }

            // Fetch latest summary
            const sumRes = await fetch(`/api/gold/summary?symbol=XAUUSD&interval=${currentTf}`);
            const summary = await sumRes.json();
            
            updateSummaryUI(summary);

        } catch (err) {
            console.error("Error fetching dashboard data:", err);
        }
    }

    async function loadFirstBankRates() {
        try {
            const res = await fetch("/api/gold/firstbank");
            const data = await res.json();
            
            if (!data) return;

            const fbGramSell = document.getElementById("fbGramSell");
            const fbGramBuy = document.getElementById("fbGramBuy");
            const fbUsdSell = document.getElementById("fbUsdSell");
            const fbUsdBuy = document.getElementById("fbUsdBuy");

            if (fbGramSell) {
                const usdOzSell = data.usd_gold_sell ? Number(data.usd_gold_sell).toFixed(2) : "0.00";
                fbGramSell.textContent = `NT$ ${data.gram_sell.toLocaleString()} / 公克 (1盎司: $${usdOzSell} 美元)`;
            }
            if (fbGramBuy) {
                const usdOzBuy = data.usd_gold_buy ? Number(data.usd_gold_buy).toFixed(2) : "0.00";
                fbGramBuy.textContent = `NT$ ${data.gram_buy.toLocaleString()} / 公克 (1盎司: $${usdOzBuy} 美元)`;
            }

            if (fbUsdSell && data.usd_spot_sell) fbUsdSell.textContent = data.usd_spot_sell.toFixed(3);
            if (fbUsdBuy && data.usd_spot_buy) fbUsdBuy.textContent = data.usd_spot_buy.toFixed(3);

            // Cache latest rates in window for instant fill & modal sync
            window._latestFirstBankRates = data;

            // Dynamically refresh Alert Modal live rates
            if (typeof refreshAlertModalRates === "function") {
                const curUnit = document.getElementById("alertUnit")?.value || "usd_oz";
                refreshAlertModalRates(curUnit);
            }

        } catch (e) {
            console.error("Failed to load First Bank gold rates:", e);
        }
    }

    async function loadSpotQuoteBoard() {
        try {
            const res = await fetch("/api/gold/spot_quote");
            const data = await res.json();
            if (!data) return;

            const sqDate = document.getElementById("sqDate");
            const sqTime = document.getElementById("sqTime");
            const sqBuy = document.getElementById("sqBuy");
            const sqSell = document.getElementById("sqSell");
            const sqLast = document.getElementById("sqLast");
            const sqChange = document.getElementById("sqChange");
            const sqPrevClose = document.getElementById("sqPrevClose");
            const sqOpen = document.getElementById("sqOpen");
            const sqHigh = document.getElementById("sqHigh");
            const sqLow = document.getElementById("sqLow");

            const sqTwdOz = document.getElementById("sqTwdOz");
            const sqTwdChien = document.getElementById("sqTwdChien");
            const sqTwdGram = document.getElementById("sqTwdGram");
            const sqFutPrice = document.getElementById("sqFutPrice");
            const sqFutSpread = document.getElementById("sqFutSpread");

            if (sqDate) sqDate.textContent = data.date || "----/--/--";
            if (sqTime) sqTime.textContent = data.time || "--:--:--";
            if (sqBuy) sqBuy.textContent = `$${data.buy_price}`;
            if (sqSell) sqSell.textContent = `$${data.sell_price}`;
            if (sqLast) sqLast.textContent = `$${data.last_price}`;
            
            if (sqChange) {
                const isBull = data.change >= 0;
                const sign = isBull ? "▲" : "▼";
                const changeStr = `${sign} ${Math.abs(data.change).toFixed(2)} (${isBull ? "+" : ""}${data.change_pct}%)`;
                sqChange.textContent = changeStr;
                sqChange.className = `nq-val ${isBull ? "bullish" : "bearish"}`;
            }

            if (sqPrevClose) sqPrevClose.textContent = `$${data.prev_close}`;
            if (sqOpen) sqOpen.textContent = `$${data.open}`;
            if (sqHigh) sqHigh.textContent = `$${data.high}`;
            if (sqLow) sqLow.textContent = `$${data.low}`;

            if (sqTwdOz && data.twd_per_oz) sqTwdOz.textContent = `NT$ ${data.twd_per_oz}`;
            if (sqTwdChien && data.twd_per_chien) sqTwdChien.textContent = `NT$ ${data.twd_per_chien}`;
            if (sqTwdGram && data.twd_per_gram) sqTwdGram.textContent = `NT$ ${data.twd_per_gram}`;
            if (sqFutPrice && data.futures_gc1) sqFutPrice.textContent = `$${data.futures_gc1}`;
            if (sqFutSpread && data.spread_futures) {
                sqFutSpread.textContent = `${data.spread_futures}`;
                sqFutSpread.className = `tm-val ${parseFloat(data.spread_futures) >= 0 ? "bullish" : "bearish"}`;
            }

            if (data.trend_points && Array.isArray(data.trend_points)) {
                renderSpotTrendChart(data.trend_points);
            }
        } catch (err) {
            console.error("Error loading spot quote board:", err);
        }
    }

    function renderSpotTrendChart(points) {
        const canvas = document.getElementById("spotTrendCanvas");
        if (!canvas || !points || points.length < 2) return;
        
        const ctx = canvas.getContext("2d");
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.scale(dpr, dpr);

        const width = rect.width;
        const height = rect.height;
        const padding = { top: 15, right: 60, bottom: 22, left: 10 };

        ctx.clearRect(0, 0, width, height);

        const prices = points.map(p => p.price);
        const minPrice = Math.min(...prices);
        const maxPrice = Math.max(...prices);
        const range = (maxPrice - minPrice) || 1;

        const isBullish = points[points.length - 1].price >= points[0].price;
        const strokeColor = isBullish ? "#00E676" : "#FF1744";
        const gradientStart = isBullish ? "rgba(0, 230, 118, 0.25)" : "rgba(255, 23, 68, 0.25)";
        const gradientEnd = "rgba(0, 0, 0, 0.0)";

        const chartWidth = width - padding.left - padding.right;
        const chartHeight = height - padding.top - padding.bottom;

        const getX = (idx) => padding.left + (idx / (points.length - 1)) * chartWidth;
        const getY = (price) => padding.top + chartHeight - ((price - minPrice) / range) * chartHeight;

        // Background grid lines & labels
        ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
        ctx.lineWidth = 1;
        ctx.font = "10px Outfit, sans-serif";
        ctx.fillStyle = "#9CA3AF";

        // Top line & label
        ctx.beginPath();
        ctx.moveTo(padding.left, getY(maxPrice));
        ctx.lineTo(width - padding.right, getY(maxPrice));
        ctx.stroke();
        ctx.fillText(`$${maxPrice.toFixed(2)}`, width - padding.right + 6, getY(maxPrice) + 3);

        // Bottom line & label
        ctx.beginPath();
        ctx.moveTo(padding.left, getY(minPrice));
        ctx.lineTo(width - padding.right, getY(minPrice));
        ctx.stroke();
        ctx.fillText(`$${minPrice.toFixed(2)}`, width - padding.right + 6, getY(minPrice) + 3);

        // Draw Fill Gradient
        const grad = ctx.createLinearGradient(0, padding.top, 0, height - padding.bottom);
        grad.addColorStop(0, gradientStart);
        grad.addColorStop(1, gradientEnd);

        ctx.beginPath();
        ctx.moveTo(getX(0), getY(points[0].price));
        for (let i = 1; i < points.length; i++) {
            ctx.lineTo(getX(i), getY(points[i].price));
        }
        ctx.lineTo(getX(points.length - 1), height - padding.bottom);
        ctx.lineTo(getX(0), height - padding.bottom);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // Draw Smooth Trend Line
        ctx.beginPath();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2;
        ctx.moveTo(getX(0), getY(points[0].price));
        for (let i = 1; i < points.length; i++) {
            ctx.lineTo(getX(i), getY(points[i].price));
        }
        ctx.stroke();

        // Draw Time labels
        ctx.fillStyle = "#6B7280";
        ctx.fillText(points[0].time, padding.left, height - 4);
        const midIdx = Math.floor(points.length / 2);
        ctx.fillText(points[midIdx].time, getX(midIdx) - 12, height - 4);
        ctx.fillText(points[points.length - 1].time, getX(points.length - 1) - 20, height - 4);

        // Draw Latest Price Pulsing Dot
        const lastX = getX(points.length - 1);
        const lastY = getY(points[points.length - 1].price);

        ctx.beginPath();
        ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
        ctx.fillStyle = strokeColor;
        ctx.fill();
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }

    // ==========================================
    // Robust Paper Trading Engine (v3)
    // ==========================================
    const PAPER_STORAGE_KEY = "gold_paper_trading_account_v3";

    function getLocalPaperAccount() {
        try {
            const raw = localStorage.getItem(PAPER_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed.cash === "number" && Array.isArray(parsed.positions)) {
                    return parsed;
                }
            }
        } catch (e) {
            console.warn("Error reading paper account from localStorage:", e);
        }
        return {
            initial_balance: 100000.0,
            cash: 100000.0,
            positions: [],
            trades: []
        };
    }

    function saveLocalPaperAccount(account) {
        try {
            localStorage.setItem(PAPER_STORAGE_KEY, JSON.stringify(account));
        } catch (e) {
            console.warn("Error saving paper account to localStorage:", e);
        }
    }

    function getPaperCurrentPrice() {
        if (window.currentGoldPrice && window.currentGoldPrice > 0) {
            return window.currentGoldPrice;
        }
        const heroSpotPrice = document.getElementById("heroSpotPrice");
        if (heroSpotPrice && heroSpotPrice.textContent) {
            const parsed = parseFloat(heroSpotPrice.textContent.replace(/[^0-9.]/g, ""));
            if (parsed > 0) return parsed;
        }
        const tickerPrice = document.getElementById("tickerPrice");
        if (tickerPrice && tickerPrice.textContent) {
            const parsed = parseFloat(tickerPrice.textContent.replace(/[^0-9.]/g, ""));
            if (parsed > 0) return parsed;
        }
        return 4450.0;
    }

    function loadPaperAccount() {
        try {
            const account = getLocalPaperAccount();
            const currentPrice = getPaperCurrentPrice();
            const positions = account.positions || [];

            let totalUnrealizedPnl = 0.0;
            let totalEntryValue = 0.0;

            positions.forEach(pos => {
                let posPnl = 0.0;
                if (pos.side === "BUY") {
                    posPnl = (currentPrice - pos.entry_price) * pos.amount_oz;
                } else {
                    posPnl = (pos.entry_price - currentPrice) * pos.amount_oz;
                }
                pos.currentPnl = posPnl;
                totalUnrealizedPnl += posPnl;
                totalEntryValue += pos.entry_price * pos.amount_oz;
            });

            const equity = account.cash + totalUnrealizedPnl;
            const pnlPct = totalEntryValue > 0 ? (totalUnrealizedPnl / totalEntryValue) * 100 : 0.0;

            if (paperEquity) {
                paperEquity.textContent = `$${equity.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
            }

            const sign = totalUnrealizedPnl >= 0 ? "+" : "";
            if (paperPnL) {
                paperPnL.textContent = `${sign}$${totalUnrealizedPnl.toFixed(2)} (${sign}${pnlPct.toFixed(2)}%)`;
                paperPnL.className = `p-val ${totalUnrealizedPnl > 0 ? "bullish" : (totalUnrealizedPnl < 0 ? "bearish" : "neutral")}`;
            }

            if (positions.length > 0 && paperPosStatus && paperPositionBox) {
                paperPosStatus.innerHTML = "";
                positions.forEach((pos, idx) => {
                    const sideIsBuy = pos.side === "BUY";
                    const sideClass = sideIsBuy ? "buy" : "sell";
                    const sideText = sideIsBuy ? "多" : "空";
                    const pnlSign = pos.currentPnl >= 0 ? "+" : "";
                    const pnlClass = pos.currentPnl >= 0 ? "bullish" : "bearish";
                    const posId = String(pos.id || `pos_${idx}`);

                    const item = document.createElement("div");
                    item.className = `paper-pos-item ${sideClass}`;
                    item.innerHTML = `
                        <span class="pos-badge ${sideClass}">${sideText}</span>
                        <div class="pos-info-text">
                            <span>@ $${Number(pos.entry_price).toFixed(2)} (${Number(pos.amount_oz)}oz)</span>
                            <span class="pos-pnl ${pnlClass}">${pnlSign}$${Number(pos.currentPnl).toFixed(2)}</span>
                        </div>
                    `;
                    const closeBtn = document.createElement("button");
                    closeBtn.type = "button";
                    closeBtn.className = "pos-single-close-btn";
                    closeBtn.title = "平掉此單";
                    closeBtn.textContent = "平倉";
                    closeBtn.addEventListener("click", () => window.closeSinglePaperPos(posId));
                    item.appendChild(closeBtn);
                    paperPosStatus.appendChild(item);
                });

                paperPositionBox.className = "paper-pos-box has-pos";
                if (paperCloseBtn) paperCloseBtn.disabled = false;
            } else if (paperPosStatus && paperPositionBox) {
                paperPosStatus.innerHTML = '<span style="color: var(--text-dim);">目前無持倉倉位</span>';
                paperPositionBox.className = "paper-pos-box empty";
                if (paperCloseBtn) paperCloseBtn.disabled = true;
            }
        } catch (e) {
            console.error("Failed to load paper account:", e);
        }
    }

    async function placePaperTrade(side) {
        try {
            const amountInput = document.getElementById("paperAmountOz");
            const amount = amountInput ? parseFloat(amountInput.value) || 1.0 : 1.0;
            if (amount <= 0) {
                alert("請輸入大於 0 的手數");
                return;
            }

            const currentPrice = getPaperCurrentPrice();
            const now = new Date();
            const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
            const dateStr = `${now.getFullYear()}/${(now.getMonth()+1).toString().padStart(2, '0')}/${now.getDate().toString().padStart(2, '0')} ${timeStr}`;

            const account = getLocalPaperAccount();
            if (!account.positions) account.positions = [];

            const newPos = {
                id: "pos_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
                side: side.toUpperCase(),
                entry_price: currentPrice,
                amount_oz: amount,
                entry_time: dateStr,
                tp: side === "BUY" ? currentPrice * 1.02 : currentPrice * 0.98,
                sl: side === "BUY" ? currentPrice * 0.98 : currentPrice * 1.02
            };

            account.positions.push(newPos);
            saveLocalPaperAccount(account);
            loadPaperAccount();
        } catch (e) {
            console.error("Paper trade failed:", e);
        }
    }

    async function closePaperTrade(targetPosId = null) {
        try {
            const account = getLocalPaperAccount();
            let positions = account.positions || [];
            if (positions.length === 0) return;

            const exitPrice = getPaperCurrentPrice();
            const now = new Date();
            const exitTime = `${now.getFullYear()}/${(now.getMonth()+1).toString().padStart(2, '0')}/${now.getDate().toString().padStart(2, '0')} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

            if (!account.trades) account.trades = [];

            if (targetPosId) {
                // Close single specific position
                const posIndex = positions.findIndex((p, idx) => (p.id === targetPosId || `pos_${idx}` === targetPosId));
                if (posIndex !== -1) {
                    const pos = positions[posIndex];
                    let profit = 0;
                    if (pos.side === "BUY") {
                        profit = (exitPrice - pos.entry_price) * pos.amount_oz;
                    } else {
                        profit = (pos.entry_price - exitPrice) * pos.amount_oz;
                    }

                    account.trades.push({
                        side: pos.side,
                        entry_time: pos.entry_time,
                        entry_price: pos.entry_price,
                        exit_time: exitTime,
                        exit_price: exitPrice,
                        amount_oz: pos.amount_oz,
                        profit: parseFloat(profit.toFixed(2)),
                        win: profit > 0
                    });

                    account.cash = parseFloat((account.cash + profit).toFixed(2));
                    positions.splice(posIndex, 1);
                }
            } else {
                // Close all positions
                let totalProfit = 0;
                positions.forEach(pos => {
                    let profit = 0;
                    if (pos.side === "BUY") {
                        profit = (exitPrice - pos.entry_price) * pos.amount_oz;
                    } else {
                        profit = (pos.entry_price - exitPrice) * pos.amount_oz;
                    }
                    totalProfit += profit;

                    account.trades.push({
                        side: pos.side,
                        entry_time: pos.entry_time,
                        entry_price: pos.entry_price,
                        exit_time: exitTime,
                        exit_price: exitPrice,
                        amount_oz: pos.amount_oz,
                        profit: parseFloat(profit.toFixed(2)),
                        win: profit > 0
                    });
                });

                account.cash = parseFloat((account.cash + totalProfit).toFixed(2));
                positions = [];
            }

            account.positions = positions;
            saveLocalPaperAccount(account);
            loadPaperAccount();
        } catch (e) {
            console.error("Paper close failed:", e);
        }
    }

    // Expose close single position function to global window for onclick handler
    window.closeSinglePaperPos = function(id) {
        closePaperTrade(id);
    };

    async function resetPaperAccount() {
        try {
            if (!confirm("確定要重置模擬交易帳戶？資金將恢復為 $100,000 USD 並清空所有持倉。")) {
                return;
            }
            const defaultAccount = {
                initial_balance: 100000.0,
                cash: 100000.0,
                positions: [],
                trades: []
            };
            saveLocalPaperAccount(defaultAccount);
            loadPaperAccount();
        } catch (e) {
            console.error("Paper reset failed:", e);
        }
    }

    function updateSummaryUI(summary) {
        if (!summary || !summary.current_price) return;
        window.currentGoldPrice = summary.current_price;
        loadPaperAccount();

        // Update Live Gold Price Hero Banner
        const heroSpotPrice = document.getElementById("heroSpotPrice");
        const heroPriceChange = document.getElementById("heroPriceChange");
        const heroOpen = document.getElementById("heroOpen");
        const heroHigh = document.getElementById("heroHigh");
        const heroLow = document.getElementById("heroLow");
        const heroRange = document.getElementById("heroRange");

        if (heroSpotPrice) heroSpotPrice.textContent = `$${summary.current_price.toFixed(2)}`;

        const chg = summary.price_change || 0;
        const pct = summary.price_change_pct || 0;
        const sign = chg >= 0 ? "+" : "";

        if (heroPriceChange) {
            heroPriceChange.textContent = `${sign}${chg.toFixed(2)} (${sign}${pct.toFixed(2)}%)`;
            heroPriceChange.className = `hero-change-badge ${chg > 0 ? "bullish" : (chg < 0 ? "bearish" : "neutral")}`;
        }

        if (heroOpen) heroOpen.textContent = summary.open ? `$${summary.open.toFixed(2)}` : `$${summary.current_price.toFixed(2)}`;
        if (heroHigh) heroHigh.textContent = summary.high ? `$${summary.high.toFixed(2)}` : `$${summary.current_price.toFixed(2)}`;
        if (heroLow) heroLow.textContent = summary.low ? `$${summary.low.toFixed(2)}` : `$${summary.current_price.toFixed(2)}`;

        if (heroRange && summary.high && summary.low) {
            const range = summary.high - summary.low;
            heroRange.textContent = `$${range.toFixed(2)}`;
        }

        // Ticker
        const tickerPrice = document.getElementById("tickerPrice");
        const tickerChange = document.getElementById("tickerChange");
        
        if (tickerPrice) tickerPrice.textContent = `$${summary.current_price.toFixed(2)}`;
        if (tickerChange) {
            tickerChange.textContent = `${sign}${chg.toFixed(2)} (${sign}${pct.toFixed(2)}%)`;
            tickerChange.className = `ticker-change ${chg > 0 ? "bullish" : (chg < 0 ? "bearish" : "neutral")}`;
        }

        // Signal Badge
        const signalBadge = document.getElementById("signalBadge");
        const signalScore = document.getElementById("signalScore");
        const signalTime = document.getElementById("signalTime");

        if (signalBadge) {
            signalBadge.textContent = getChineseSignalText(summary.signal_type);
            signalBadge.className = `signal-badge ${summary.signal_type}`;
        }

        if (signalScore) signalScore.textContent = `${summary.signal_score > 0 ? "+" : ""}${summary.signal_score}`;
        if (signalTime) signalTime.textContent = `更新時間: ${summary.timestamp ? (summary.timestamp.split(" ")[1] || summary.timestamp) : "--:--"}`;

        // TP / SL
        const tpPrice = document.getElementById("tpPrice");
        const slPrice = document.getElementById("slPrice");
        if (tpPrice && summary.take_profit) tpPrice.textContent = `$${summary.take_profit.toFixed(2)}`;
        if (slPrice && summary.stop_loss) slPrice.textContent = `$${summary.stop_loss.toFixed(2)}`;

        // Indicators Monitor
        const rsiValue = document.getElementById("rsiValue");
        const macdValue = document.getElementById("macdValue");
        const atrValue = document.getElementById("atrValue");
        const emaRatio = document.getElementById("emaRatio");

        if (rsiValue) rsiValue.textContent = summary.rsi_14;
        if (macdValue) macdValue.textContent = summary.macd_hist;
        if (atrValue) atrValue.textContent = summary.atr_14;
        if (emaRatio) emaRatio.textContent = `${summary.ema_9} / ${summary.ema_50}`;

        // Reasons List
        const reasonsList = document.getElementById("reasonsList");
        if (reasonsList) {
            reasonsList.innerHTML = "";
            if (summary.reasons && summary.reasons.length > 0) {
                summary.reasons.forEach(r => {
                    const li = document.createElement("li");
                    li.textContent = r;
                    reasonsList.appendChild(li);
                });
            } else {
                const li = document.createElement("li");
                li.textContent = "多空指標力道均衡，無顯著突破條件。";
                reasonsList.appendChild(li);
            }
        }
    }

    function getChineseSignalText(sigType) {
        switch (sigType) {
            case "STRONG_BUY": return "強烈買進 (Strong Buy)";
            case "BUY": return "買進 (Buy)";
            case "NEUTRAL": return "觀望 (Neutral)";
            case "SELL": return "賣出 (Sell)";
            case "STRONG_SELL": return "強烈賣出 (Strong Sell)";
            default: return sigType;
        }
    }

    async function runBacktest() {
        try {
            const btn = document.getElementById("runBacktestBtn");
            if (btn) btn.textContent = "計算中...";
            const res = await fetch(`/api/gold/backtest?symbol=XAUUSD&interval=${currentTf}`);
            const result = await res.json();
            
            const btWinRate = document.getElementById("btWinRate");
            const btReturn = document.getElementById("btReturn");
            const btPF = document.getElementById("btPF");
            const btMDD = document.getElementById("btMDD");

            if (btWinRate) btWinRate.textContent = `${result.win_rate_pct}%`;
            if (btReturn) btReturn.textContent = `${result.total_return_pct > 0 ? "+" : ""}${result.total_return_pct}%`;
            if (btPF) btPF.textContent = result.profit_factor;
            if (btMDD) btMDD.textContent = `-${result.max_drawdown_pct}%`;

            if (btn) {
                btn.innerHTML = '<i class="fa-solid fa-check"></i> 完成';
                setTimeout(() => {
                    btn.innerHTML = '<i class="fa-solid fa-play"></i> 執行回測';
                }, 2000);
            }
        } catch (err) {
            console.error("Backtest failed:", err);
            const btn = document.getElementById("runBacktestBtn");
            if (btn) btn.innerHTML = '<i class="fa-solid fa-play"></i> 執行回測';
        }
    }

    async function loadMacroLongTerm() {
        try {
            const res = await fetch("/api/gold/longterm");
            const data = await res.json();
            
            if (!data || data.status === "ERROR") return;

            const ratingEl = document.getElementById("macroRatingText");
            const zoneEl = document.getElementById("macroAccumulateZone");
            const target3MEl = document.getElementById("macroTarget3M");
            const target6MEl = document.getElementById("macroTarget6M");
            const sma200El = document.getElementById("macroSMA200");

            if (ratingEl) ratingEl.textContent = data.rating_text;
            if (zoneEl) zoneEl.textContent = data.accumulate_zone;
            if (target3MEl) target3MEl.textContent = `$${data.target_3m.toFixed(2)}`;
            if (target6MEl) target6MEl.textContent = `$${data.target_6m.toFixed(2)}`;
            if (sma200El) sma200El.textContent = `$${data.sma_200.toFixed(2)}`;

            // Technical proofs list
            const proofsList = document.getElementById("macroProofsList");
            if (proofsList && data.technical_proofs) {
                proofsList.innerHTML = "";
                data.technical_proofs.forEach(pf => {
                    const li = document.createElement("li");
                    li.textContent = pf;
                    proofsList.appendChild(li);
                });
            }

        } catch (e) {
            console.error("Failed to load long-term macro strategy:", e);
        }
    }

    async function loadWhaleRadar() {
        try {
            const res = await fetch("/api/gold/whale-radar?symbol=XAUUSD");
            const data = await res.json();
            if (!data || data.status === "ERROR") return;

            const decisionBox = document.getElementById("whaleDecisionBox");
            const signalTag = document.getElementById("whaleSignalTag");
            const headlineText = document.getElementById("whaleHeadlineText");
            const adviceText = document.getElementById("whaleAdviceText");
            const dateBadge = document.getElementById("whaleDateBadge");
            const toastText = document.getElementById("whaleToastText");

            // 1. Decision Box styling & texts
            if (decisionBox) {
                let cls = "neutral";
                if (data.decision_type === "BUY_ALERT") cls = "buy";
                else if (data.decision_type === "SELL_ALERT") cls = "sell";
                decisionBox.className = `whale-decision-box ${cls}`;
            }

            if (signalTag) {
                signalTag.textContent = data.action_badge || "分析完成";
            }
            if (headlineText) {
                headlineText.textContent = data.headline || "";
            }
            if (adviceText) {
                let adviceHtml = escapeHtml(data.simple_advice || "");
                adviceHtml = adviceHtml.replace(/【(.*?)】/g, '<b class="hl-gold">【$1】</b>');
                adviceHtml = adviceHtml.replace(/(-\d+\.?\d*\%|\+\d+\.?\d*\%)/g, '<b class="hl-green">$1</b>');
                adviceHtml = adviceHtml.replace(/(\$4\d{3}\.?\d*)/g, '<b class="hl-gold">$1</b>');
                adviceHtml = adviceHtml.replace(/(第一批買進|分批加碼|買進機會|逢低回購|回補黃金坑)/g, '<span class="hl-badge-green">$1</span>');
                adviceHtml = adviceHtml.replace(/(獲利了結|分批出場|全數落袋|謹防大跌)/g, '<span class="hl-badge-red">$1</span>');
                adviceText.innerHTML = adviceHtml;
            }
            if (dateBadge && data.date) {
                dateBadge.innerHTML = `📅 <b>${escapeHtml(data.date)}</b> 判定`;
            }
            if (toastText) {
                let toastHtml = escapeHtml(data.daily_alert_text || "");
                toastHtml = toastHtml.replace(/🟢|🔴|⚠️/g, '');
                toastHtml = toastHtml.replace(/【(.*?)】/g, '<b class="hl-green">【$1】</b>');
                toastHtml = toastHtml.replace(/(-\d+\.?\d*\%|\+\d+\.?\d*\%)/g, '<b class="hl-green">$1</b>');
                toastHtml = toastHtml.replace(/(\$4\d{3}\.?\d*)/g, '<b class="hl-gold">$1</b>');
                toastText.innerHTML = toastHtml;
            }

            // 2. Metrics & Progress Bars
            const wmGainLow = document.getElementById("wmGainLow");
            const wmGainBar = document.getElementById("wmGainBar");
            const wmDropHigh = document.getElementById("wmDropHigh");
            const wmDropBar = document.getElementById("wmDropBar");

            const gainPct = data.gain_from_month_low_pct || 0;
            const dropPct = data.effective_drop_pct || data.drop_from_month_high_pct || 0;

            if (wmGainLow) wmGainLow.textContent = `${gainPct >= 0 ? "+" : ""}${gainPct.toFixed(1)}%`;
            if (wmGainBar) {
                const barW = Math.min(100, Math.max(0, (gainPct / 20) * 100));
                wmGainBar.style.width = `${barW}%`;
            }

            if (wmDropHigh) wmDropHigh.textContent = `${dropPct.toFixed(1)}%`;
            if (wmDropBar) {
                const barW = Math.min(100, Math.max(0, (Math.abs(dropPct) / 18) * 100));
                wmDropBar.style.width = `${barW}%`;
            }

            // 3. Anchors row
            const waBias200 = document.getElementById("waBias200");
            const waDist50 = document.getElementById("waDist50");
            const waFibRet = document.getElementById("waFibRet");
            const waRsi = document.getElementById("waRsi");

            if (waBias200) {
                const b = data.bias_200sma_pct || 0;
                waBias200.textContent = `${b >= 0 ? "+" : ""}${b.toFixed(1)}%`;
                waBias200.style.color = b >= 15 ? "#FF4444" : (b <= -10 ? "#00E676" : "#F8FAFC");
            }
            if (waDist50) {
                const d50 = data.dist_50sma_pct || 0;
                waDist50.textContent = `${d50 >= 0 ? "+" : ""}${d50.toFixed(1)}%`;
                waDist50.style.color = Math.abs(d50) <= 2.5 ? "#00E676" : "#F8FAFC";
            }
            if (waFibRet) {
                const fib = (data.fib_retrace_pct || 0).toFixed(1);
                waFibRet.textContent = `${fib}%`;
                waFibRet.style.color = parseFloat(fib) >= 38.2 ? "#00E676" : "#F8FAFC";
            }
            if (waRsi) {
                const r = data.rsi_14 || 50;
                waRsi.textContent = r.toFixed(1);
                waRsi.style.color = r >= 70 ? "#FF4444" : (r <= 40 ? "#00E676" : "#F8FAFC");
            }

            // 4. Checklists
            const sellScoreBadge = document.getElementById("sellScoreBadge");
            const buyScoreBadge = document.getElementById("buyScoreBadge");
            if (sellScoreBadge) sellScoreBadge.textContent = `${data.sell_score || 0}/4`;
            if (buyScoreBadge) buyScoreBadge.textContent = `${data.buy_score || 0}/4`;

            const sellContainer = document.getElementById("sellChecklistContainer");
            if (sellContainer && Array.isArray(data.sell_checklist)) {
                sellContainer.innerHTML = data.sell_checklist.map(item => {
                    const trig = item.triggered;
                    return `
                        <div class="w-check-item ${trig ? 'triggered sell-type' : ''}">
                            <i class="${trig ? 'fa-solid fa-triangle-exclamation w-check-icon active-sell' : 'fa-regular fa-circle w-check-icon inactive'}"></i>
                            <div class="w-check-body">
                                <div class="w-check-title">
                                    <span>${escapeHtml(item.title)}</span>
                                    <span class="w-check-status-badge ${trig ? 'active-sell' : 'inactive'}">${trig ? '已觸發 ⚠️' : '未達門檻'}</span>
                                </div>
                                <div class="w-check-desc">${escapeHtml(item.desc)}</div>
                            </div>
                        </div>
                    `;
                }).join("");
            }

            const buyContainer = document.getElementById("buyChecklistContainer");
            if (buyContainer && Array.isArray(data.buy_checklist)) {
                buyContainer.innerHTML = data.buy_checklist.map(item => {
                    const trig = item.triggered;
                    return `
                        <div class="w-check-item ${trig ? 'triggered' : ''}">
                            <i class="${trig ? 'fa-solid fa-circle-check w-check-icon active-buy' : 'fa-regular fa-circle w-check-icon inactive'}"></i>
                            <div class="w-check-body">
                                <div class="w-check-title">
                                    <span>${escapeHtml(item.title)}</span>
                                    <span class="w-check-status-badge ${trig ? 'active-buy' : 'inactive'}">${trig ? '已滿足 ✅' : '未達門檻'}</span>
                                </div>
                                <div class="w-check-desc">${escapeHtml(item.desc)}</div>
                            </div>
                        </div>
                    `;
                }).join("");
            }

        } catch (e) {
            console.error("Failed to load whale radar:", e);
        }
    }

    // Tab Switcher for Whale Criteria
    const tabBtnSell = document.getElementById("tabBtnSell");
    const tabBtnBuy = document.getElementById("tabBtnBuy");
    const sellCriteriaTab = document.getElementById("sellCriteriaTab");
    const buyCriteriaTab = document.getElementById("buyCriteriaTab");

    if (tabBtnSell && tabBtnBuy && sellCriteriaTab && buyCriteriaTab) {
        tabBtnSell.addEventListener("click", () => {
            tabBtnSell.classList.add("active");
            tabBtnBuy.classList.remove("active");
            sellCriteriaTab.classList.add("active");
            buyCriteriaTab.classList.remove("active");
        });
        tabBtnBuy.addEventListener("click", () => {
            tabBtnBuy.classList.add("active");
            tabBtnSell.classList.remove("active");
            buyCriteriaTab.classList.add("active");
            sellCriteriaTab.classList.remove("active");
        });
    }

    // Telegram manual push button
    const btnSendWhaleTelegram = document.getElementById("btnSendWhaleTelegram");
    if (btnSendWhaleTelegram) {
        btnSendWhaleTelegram.addEventListener("click", async () => {
            try {
                btnSendWhaleTelegram.disabled = true;
                btnSendWhaleTelegram.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 發送中...';
                const res = await fetch("/api/gold/whale-radar/send-telegram", { method: "POST" });
                const json = await res.json();
                if (json.status === "SUCCESS") {
                    btnSendWhaleTelegram.innerHTML = '<i class="fa-solid fa-check"></i> 已推播';
                } else {
                    alert("發送失敗: " + (json.message || "請先確認 Telegram 憑證已設定"));
                    btnSendWhaleTelegram.innerHTML = '<i class="fa-brands fa-telegram"></i> 每日推播';
                }
                setTimeout(() => {
                    btnSendWhaleTelegram.disabled = false;
                    btnSendWhaleTelegram.innerHTML = '<i class="fa-brands fa-telegram"></i> 每日推播';
                }, 3000);
            } catch (err) {
                alert("發送失敗: " + err);
                btnSendWhaleTelegram.disabled = false;
                btnSendWhaleTelegram.innerHTML = '<i class="fa-brands fa-telegram"></i> 每日推播';
            }
        });
    }

    async function loadDailyEvents() {
        try {
            const res = await fetch("/api/gold/events");
            const data = await res.json();
            
            if (!data) return;

            // Date & Live Sync Indicator
            const updateDateEl = document.getElementById("eventUpdateDate");
            if (updateDateEl && data.date) {
                updateDateEl.textContent = `📅 ${data.date}`;
            }

            // Macro Sentiment Tag
            const sentimentTag = document.getElementById("eventSentimentTag");
            if (sentimentTag && data.macro_sentiment) {
                sentimentTag.textContent = data.macro_sentiment.sentiment_label;
            }

            // Key Drivers List
            const driversList = document.getElementById("driversList");
            if (driversList && data.macro_sentiment && data.macro_sentiment.key_drivers) {
                driversList.innerHTML = "";
                data.macro_sentiment.key_drivers.forEach(d => {
                    const li = document.createElement("li");
                    li.textContent = d;
                    driversList.appendChild(li);
                });
            }

            // Events Timeline List
            const eventsList = document.getElementById("eventsList");
            if (eventsList && data.events) {
                eventsList.innerHTML = "";
                data.events.forEach(ev => {
                    const li = document.createElement("li");
                    const impactCls = ev.impact === "HIGH" ? "HIGH" : "MEDIUM";
                    li.className = `event-item ${impactCls}`;
                    li.innerHTML = `
                        <div class="event-top">
                            <span class="event-time"><i class="fa-regular fa-clock"></i> ${escapeHtml(ev.time)}</span>
                            <span class="event-impact ${impactCls}">${impactCls === 'HIGH' ? '🔴 重大' : '🟡 中等'}</span>
                        </div>
                        <div class="event-title">${escapeHtml(ev.title)}</div>
                        <div class="event-vals">
                            <span>預期: <strong>${escapeHtml(ev.forecast)}</strong></span>
                            <span>前值: <strong>${escapeHtml(ev.previous)}</strong></span>
                        </div>
                        <div class="event-analysis">${escapeHtml(ev.analysis)}</div>
                    `;
                    eventsList.appendChild(li);
                });
            }

            // Live News List
            const liveNewsList = document.getElementById("liveNewsList");
            if (liveNewsList && data.live_news) {
                liveNewsList.innerHTML = "";
                if (data.live_news.length === 0) {
                    liveNewsList.innerHTML = "<li style='color:var(--text-muted); font-size:11px;'>暫無即時快訊，請稍候重新載入</li>";
                } else {
                    data.live_news.forEach(nw => {
                        const li = document.createElement("li");
                        li.className = "event-item";
                        li.style.borderLeftColor = "var(--accent-blue, #2962FF)";
                        const safeLink = safeHttpUrl(nw.link);
                        li.innerHTML = `
                            <div class="event-top">
                                <span class="event-time" style="color:var(--gold-primary); font-weight:600;"><i class="fa-solid fa-bolt"></i> ${escapeHtml(nw.source || '即時快訊')}</span>
                                <span class="event-time">${escapeHtml(nw.pub_date ? String(nw.pub_date).slice(0, 16) : '')}</span>
                            </div>
                            <a href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer" style="color:var(--text-primary); font-size:11px; line-height:1.4; font-weight:600; text-decoration:none; margin: 2px 0; display:block;">
                                ${escapeHtml(nw.title)} <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:9px; opacity:0.6; margin-left:2px;"></i>
                            </a>
                        `;
                        liveNewsList.appendChild(li);
                    });
                }
            }

        } catch (e) {
            console.error("Failed to load daily events:", e);
        }
    }

    async function loadOptimizationStatus() {
        try {
            const res = await fetch("/api/gold/optimize_status");
            const data = await res.json();
            
            if (!data) return;

            const genBadge = document.getElementById("aiGenBadge");
            const winRateEl = document.getElementById("aiEvolvedWinRate");
            const wEMA = document.getElementById("wEMA");
            const wMACD = document.getElementById("wMACD");
            const wRSI = document.getElementById("wRSI");
            const wADX = document.getElementById("wADX");

            if (genBadge) genBadge.textContent = `Gen ${data.generation || 1} 自適應優化`;
            if (winRateEl) winRateEl.textContent = `${(data.win_rate_pct || 54.17).toFixed(2)}%`;
            if (wEMA) wEMA.textContent = `${data.ema_weight || 30}%`;
            if (wMACD) wMACD.textContent = `${data.macd_weight || 25}%`;
            if (wRSI) wRSI.textContent = `${data.rsi_weight || 20}%`;
            if (wADX) wADX.textContent = `${data.adx_threshold || 20}`;

        } catch (e) {
            console.error("Failed to load optimization status:", e);
        }
    }

    async function runAIOptimization() {
        try {
            const btn = document.getElementById("runOptimizeBtn");
            if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 進化中...';
            
            const res = await fetch("/api/gold/optimize", { method: "POST" });
            const data = await res.json();

            loadOptimizationStatus();
            loadDashboardData();

            if (btn) {
                btn.innerHTML = '<i class="fa-solid fa-check"></i> 已升級進化';
                setTimeout(() => {
                    btn.innerHTML = '<i class="fa-solid fa-bolt"></i> 啟動 AI 權重進化';
                }, 2000);
            }
        } catch (e) {
            console.error("AI Optimization failed:", e);
        }
    }

    /* ===================================================
       First Bank Gold Buy-Price Telegram Alert System
       =================================================== */
    let currentAlertSettings = null;
    let isAlertModalDirty = false;

    async function loadAlertSettings(silent = false) {
        let localCfg = null;
        try {
            const raw = localStorage.getItem("gold_alert_settings");
            if (raw) localCfg = JSON.parse(raw);
        } catch (e) {}

        // Instant optimistic display
        if (!currentAlertSettings && localCfg) {
            currentAlertSettings = localCfg;
            updateAlertBadgeUI(localCfg, window._latestFirstBankRates);
            if (!silent && !isAlertModalDirty) {
                populateAlertModalUI(localCfg, window._latestFirstBankRates);
            }
        }

        try {
            const res = await fetch("/api/alerts/settings");
            const data = await res.json();
            if (data && data.status === "SUCCESS") {
                const serverCfg = data.settings || {};
                const localUpdated = (localCfg && localCfg.updated_at) ? Number(localCfg.updated_at) : 0;
                const serverUpdated = serverCfg.updated_at ? Number(serverCfg.updated_at) : 0;

                let effectiveSettings = serverCfg;
                // If local user recently saved newer settings, keep local and self-heal server
                if (localUpdated > serverUpdated) {
                    effectiveSettings = { ...serverCfg, ...localCfg };
                    // Preserve server's has_bot_token if local copy doesn't have it
                    if (serverCfg.has_bot_token) {
                        effectiveSettings.has_bot_token = true;
                        effectiveSettings.bot_token_masked = serverCfg.bot_token_masked || effectiveSettings.bot_token_masked || "";
                    }
                    fetch("/api/alerts/settings", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(sanitizeSettingsForStorage(effectiveSettings))
                    }).catch(() => {});
                } else {
                    try {
                        localStorage.setItem("gold_alert_settings", JSON.stringify(sanitizeSettingsForStorage(serverCfg)));
                    } catch (e) {}
                }

                currentAlertSettings = effectiveSettings;
                updateAlertBadgeUI(effectiveSettings, data.current_rates);
                if (!silent) {
                    if (!isAlertModalDirty) {
                        populateAlertModalUI(effectiveSettings, data.current_rates);
                    } else {
                        const curUnit = document.getElementById("alertUnit")?.value || effectiveSettings.unit || "usd_oz";
                        refreshAlertModalRates(curUnit);
                        renderAlertHistory(effectiveSettings.history || []);
                    }
                }
                return;
            }
        } catch (e) {
            if (!silent) console.error("Failed to load alert settings from API:", e);
        }

        if (localCfg) {
            currentAlertSettings = localCfg;
            updateAlertBadgeUI(localCfg, window._latestFirstBankRates);
            if (!silent && !isAlertModalDirty) {
                populateAlertModalUI(localCfg, window._latestFirstBankRates);
            }
        }
    }

    function updateAlertBadgeUI(settings, rates) {
        const dot = document.getElementById("alertStatusDot");
        const sub = document.getElementById("alertSummaryText");
        if (!dot || !sub) return;

        if (settings && settings.enabled && settings.target_price > 0) {
            dot.className = "status-dot-pulse active";
            let unitText = "g";
            let currSym = "NT$ ";
            if (settings.unit === "usd_oz") {
                unitText = "oz(美元)";
                currSym = "$";
            } else if (settings.unit === "chien") {
                unitText = "錢";
                currSym = "NT$ ";
            }
            const sym = settings.comparison === "gte" ? "≥" : "≤";
            sub.textContent = `監控中: ${sym} ${currSym}${Number(settings.target_price).toLocaleString()}/${unitText}`;
            sub.style.color = "#00E676";
        } else {
            dot.className = "status-dot-pulse inactive";
            sub.textContent = "點擊設定目標價";
            sub.style.color = "#B3E5FC";
        }
    }

    function refreshAlertModalRates(unit = "usd_oz") {
        const data = window._latestFirstBankRates;
        if (!data) return;

        const modalCurrentSell = document.getElementById("modalCurrentSell");
        const modalCurrentBuy = document.getElementById("modalCurrentBuy");
        const modalSubSell = document.getElementById("modalSubSell");
        const modalSubBuy = document.getElementById("modalSubBuy");
        const lblTargetPrice = document.getElementById("lblTargetPrice");
        const targetPriceHint = document.getElementById("targetPriceHint");
        const alertTargetPrice = document.getElementById("alertTargetPrice");

        if (unit === "usd_oz") {
            const usdSell = data.usd_gold_sell ? Number(data.usd_gold_sell).toFixed(2) : "--";
            const usdBuy = data.usd_gold_buy ? Number(data.usd_gold_buy).toFixed(2) : "--";
            if (modalCurrentSell) modalCurrentSell.textContent = `$${usdSell} 美元 / 盎司`;
            if (modalCurrentBuy) modalCurrentBuy.textContent = `$${usdBuy} 美元 / 盎司`;
            if (modalSubSell && data.gram_sell) modalSubSell.textContent = `(折合約 NT$ ${data.gram_sell.toLocaleString()} / 公克)`;
            if (modalSubBuy && data.gram_buy) modalSubBuy.textContent = `(折合約 NT$ ${data.gram_buy.toLocaleString()} / 公克)`;
            if (lblTargetPrice) lblTargetPrice.textContent = "買進目標價格 (美元 USD/oz)";
            if (targetPriceHint) targetPriceHint.textContent = "當一銀官方牌價賣出價跌至或低於此美元價位時發送 Telegram 訊息";
            if (alertTargetPrice && !alertTargetPrice.value) alertTargetPrice.placeholder = "例: 4300";
        } else if (unit === "chien") {
            const chienSell = data.chien_sell || Math.round(data.gram_sell * 3.75);
            const chienBuy = data.chien_buy || Math.round(data.gram_buy * 3.75);
            if (modalCurrentSell) modalCurrentSell.textContent = `NT$ ${chienSell.toLocaleString()} / 台錢`;
            if (modalCurrentBuy) modalCurrentBuy.textContent = `NT$ ${chienBuy.toLocaleString()} / 台錢`;
            if (modalSubSell && data.gram_sell) modalSubSell.textContent = `(每公克: NT$ ${data.gram_sell.toLocaleString()})`;
            if (modalSubBuy && data.gram_buy) modalSubBuy.textContent = `(每公克: NT$ ${data.gram_buy.toLocaleString()})`;
            if (lblTargetPrice) lblTargetPrice.textContent = "買進目標價格 (新臺幣 NT$/台錢)";
            if (targetPriceHint) targetPriceHint.textContent = "當一銀牌價賣出價跌至或低於此台錢價位時發送 Telegram 訊息";
            if (alertTargetPrice && !alertTargetPrice.value) alertTargetPrice.placeholder = "例: 16500";
        } else { // gram
            if (modalCurrentSell && data.gram_sell) modalCurrentSell.textContent = `NT$ ${data.gram_sell.toLocaleString()} / 公克`;
            if (modalCurrentBuy && data.gram_buy) modalCurrentBuy.textContent = `NT$ ${data.gram_buy.toLocaleString()} / 公克`;
            const usdSell = data.usd_gold_sell ? Number(data.usd_gold_sell).toFixed(2) : "--";
            const usdBuy = data.usd_gold_buy ? Number(data.usd_gold_buy).toFixed(2) : "--";
            if (modalSubSell) modalSubSell.textContent = `(1盎司: $${usdSell} 美元)`;
            if (modalSubBuy) modalSubBuy.textContent = `(1盎司: $${usdBuy} 美元)`;
            if (lblTargetPrice) lblTargetPrice.textContent = "買進目標價格 (新臺幣 NT$/g)";
            if (targetPriceHint) targetPriceHint.textContent = "當一銀牌價賣出價跌至或低於此公克價位時發送 Telegram 訊息";
            if (alertTargetPrice && !alertTargetPrice.value) alertTargetPrice.placeholder = "例: 4400";
        }
    }

    function populateAlertModalUI(settings, rates) {
        if (!settings) return;
        const enabledEl = document.getElementById("alertEnabled");
        const unitEl = document.getElementById("alertUnit");
        const comparisonEl = document.getElementById("alertComparison");
        const targetPriceEl = document.getElementById("alertTargetPrice");
        const cooldownEl = document.getElementById("alertCooldown");
        const botTokenEl = document.getElementById("alertBotToken");
        const chatIdEl = document.getElementById("alertChatId");

        const curUnit = settings.unit || "usd_oz";
        if (enabledEl) enabledEl.checked = !!settings.enabled;
        if (unitEl) unitEl.value = curUnit;
        if (comparisonEl) comparisonEl.value = settings.comparison || "lte";
        if (targetPriceEl && settings.target_price) targetPriceEl.value = settings.target_price;
        if (cooldownEl) cooldownEl.value = settings.cooldown_minutes || 30;
        if (botTokenEl) {
            botTokenEl.value = "";
            if (settings.has_bot_token) {
                botTokenEl.placeholder = `已安全儲存 (${settings.bot_token_masked || "****"})，若不變更請留空`;
            } else {
                botTokenEl.placeholder = "例如: 123456789:ABCdef...";
            }
        }
        if (chatIdEl) chatIdEl.value = settings.chat_id || "";

        const quietEnabledEl = document.getElementById("alertQuietHoursEnabled");
        const quietStartEl = document.getElementById("alertQuietStart");
        const quietEndEl = document.getElementById("alertQuietEnd");
        const quietInputsContainer = document.getElementById("quietHoursTimeInputs");

        if (quietEnabledEl) {
            quietEnabledEl.checked = settings.quiet_hours_enabled !== false;
            if (quietInputsContainer) {
                quietInputsContainer.style.opacity = quietEnabledEl.checked ? "1.0" : "0.4";
                quietInputsContainer.style.pointerEvents = quietEnabledEl.checked ? "auto" : "none";
            }
        }
        if (quietStartEl) quietStartEl.value = settings.quiet_hours_start || "18:00";
        if (quietEndEl) quietEndEl.value = settings.quiet_hours_end || "08:00";

        refreshAlertModalRates(curUnit);
        renderAlertHistory(settings.history || []);
    }

    function renderAlertHistory(history) {
        const listEl = document.getElementById("alertHistoryList");
        if (!listEl) return;
        if (!history || history.length === 0) {
            listEl.innerHTML = '<div class="empty-hint" style="color: var(--text-dim); font-size: 11px; text-align: center; padding: 6px;">尚無觸發紀錄</div>';
            return;
        }

        listEl.innerHTML = history.map(h => {
            const cls = h.success ? "" : "failed";
            const sym = h.comparison === "gte" ? "≥" : "≤";
            return `
                <div class="alert-history-item ${cls}">
                    <span><b>${escapeHtml(h.timestamp)}</b> 觸發: 牌價 NT$ ${Number(h.current_price).toLocaleString()} (${sym} 目標 NT$ ${Number(h.target_price).toLocaleString()})</span>
                    <span style="color: ${h.success ? '#00E676' : '#FF5252'}; font-weight: 600;">${escapeHtml(h.detail)}</span>
                </div>
            `;
        }).join("");
    }

    // Modal Events
    const alertModal = document.getElementById("firstbankAlertModal");
    const btnOpenAlertModal = document.getElementById("btnOpenAlertModal");
    const btnCloseAlertModal = document.getElementById("btnCloseAlertModal");
    const btnCancelAlert = document.getElementById("btnCancelAlert");

    function openAlertModal() {
        if (alertModal) {
            isAlertModalDirty = false;
            alertModal.style.display = "flex";
            setTimeout(() => alertModal.classList.add("open"), 10);
            if (currentAlertSettings) {
                populateAlertModalUI(currentAlertSettings, window._latestFirstBankRates);
            }
            loadAlertSettings(false);
        }
    }

    function closeAlertModal() {
        if (alertModal) {
            isAlertModalDirty = false;
            alertModal.classList.remove("open");
            setTimeout(() => alertModal.style.display = "none", 250);
            const msgEl = document.getElementById("testResultMsg");
            if (msgEl) msgEl.textContent = "";
        }
    }

    if (btnOpenAlertModal) btnOpenAlertModal.addEventListener("click", openAlertModal);
    if (btnCloseAlertModal) btnCloseAlertModal.addEventListener("click", closeAlertModal);
    if (btnCancelAlert) btnCancelAlert.addEventListener("click", closeAlertModal);

    if (alertModal) {
        alertModal.addEventListener("click", (e) => {
            if (e.target === alertModal) closeAlertModal();
        });
        alertModal.addEventListener("input", (e) => {
            if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) {
                isAlertModalDirty = true;
            }
        });
        alertModal.addEventListener("change", (e) => {
            if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) {
                isAlertModalDirty = true;
            }
        });
    }

    // Toggle Guide
    const btnToggleGuide = document.getElementById("btnToggleGuide");
    const tgGuideContent = document.getElementById("tgGuideContent");
    const guideArrow = document.getElementById("guideArrow");
    if (btnToggleGuide && tgGuideContent) {
        btnToggleGuide.addEventListener("click", () => {
            const isHidden = tgGuideContent.style.display === "none";
            tgGuideContent.style.display = isHidden ? "block" : "none";
            if (guideArrow) {
                guideArrow.className = isHidden ? "fa-solid fa-chevron-up" : "fa-solid fa-chevron-down";
            }
        });
    }

    // Toggle Token Eye
    const btnToggleTokenEye = document.getElementById("btnToggleTokenEye");
    const alertBotToken = document.getElementById("alertBotToken");
    if (btnToggleTokenEye && alertBotToken) {
        btnToggleTokenEye.addEventListener("click", () => {
            const isPwd = alertBotToken.type === "password";
            alertBotToken.type = isPwd ? "text" : "password";
            btnToggleTokenEye.innerHTML = isPwd ? '<i class="fa-solid fa-eye-slash"></i>' : '<i class="fa-solid fa-eye"></i>';
        });
    }

    // Fast Fill Current Price
    const btnFillCurrent = document.getElementById("btnFillCurrent");
    const alertTargetPrice = document.getElementById("alertTargetPrice");
    const alertUnit = document.getElementById("alertUnit");
    if (btnFillCurrent && alertTargetPrice) {
        btnFillCurrent.addEventListener("click", () => {
            const rates = window._latestFirstBankRates;
            if (!rates) {
                alert("正在獲取第一銀行牌價，請稍候...");
                return;
            }
            const unit = alertUnit ? alertUnit.value : "usd_oz";
            let price = rates.usd_gold_sell;
            if (unit === "chien") price = rates.chien_sell;
            else if (unit === "gram") price = rates.gram_sell;
            if (price) {
                alertTargetPrice.value = price;
                isAlertModalDirty = true;
            }
        });
    }

    // Listen to unit dropdown changes
    if (alertUnit) {
        alertUnit.addEventListener("change", (e) => {
            refreshAlertModalRates(e.target.value);
        });
    }

    // Test Telegram Notification
    const btnTestTelegram = document.getElementById("btnTestTelegram");
    const testResultMsg = document.getElementById("testResultMsg");
    if (btnTestTelegram) {
        btnTestTelegram.addEventListener("click", async () => {
            const token = document.getElementById("alertBotToken")?.value?.trim() || "";
            const chat = document.getElementById("alertChatId")?.value?.trim() || "";
            const hasSavedToken = Boolean(currentAlertSettings && currentAlertSettings.has_bot_token);

            if ((!token && !hasSavedToken) || !chat) {
                if (testResultMsg) {
                    testResultMsg.className = "test-result-msg error";
                    testResultMsg.textContent = "❌ 請先填寫 Telegram Bot Token 與 Chat ID！";
                }
                return;
            }

            btnTestTelegram.disabled = true;
            btnTestTelegram.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 正在發送測試推播...';
            if (testResultMsg) testResultMsg.textContent = "";

            try {
                const res = await fetch("/api/alerts/test", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ bot_token: token, chat_id: chat })
                });
                const data = await res.json();

                if (data.status === "SUCCESS") {
                    testResultMsg.className = "test-result-msg success";
                    testResultMsg.innerHTML = '✅ <b>測試訊息發送成功！</b>請查看您的 Telegram。';
                } else {
                    testResultMsg.className = "test-result-msg error";
                    testResultMsg.textContent = `❌ 發送失敗: ${data.message || '未知錯誤'}`;
                }
            } catch (e) {
                testResultMsg.className = "test-result-msg error";
                testResultMsg.textContent = `❌ 連線伺服器異常: ${e.message}`;
            } finally {
                btnTestTelegram.disabled = false;
                btnTestTelegram.innerHTML = '<i class="fa-solid fa-paper-plane"></i> 📨 立即發送測試訊息到 Telegram';
            }
        });
    }

    // Quiet hours toggle listener
    const alertQuietHoursEnabled = document.getElementById("alertQuietHoursEnabled");
    if (alertQuietHoursEnabled) {
        alertQuietHoursEnabled.addEventListener("change", (e) => {
            const container = document.getElementById("quietHoursTimeInputs");
            if (container) {
                container.style.opacity = e.target.checked ? "1.0" : "0.4";
                container.style.pointerEvents = e.target.checked ? "auto" : "none";
            }
        });
    }

    // Save Alert Settings
    const btnSaveAlert = document.getElementById("btnSaveAlert");
    if (btnSaveAlert) {
        btnSaveAlert.addEventListener("click", async () => {
            const enabled = document.getElementById("alertEnabled")?.checked || false;
            const unit = document.getElementById("alertUnit")?.value || "gram";
            const comparison = document.getElementById("alertComparison")?.value || "lte";
            const target_price = parseFloat(document.getElementById("alertTargetPrice")?.value || 0);
            const cooldown_minutes = parseInt(document.getElementById("alertCooldown")?.value || 30);
            const quiet_hours_enabled = document.getElementById("alertQuietHoursEnabled")?.checked ?? true;
            const quiet_hours_start = document.getElementById("alertQuietStart")?.value || "18:00";
            const quiet_hours_end = document.getElementById("alertQuietEnd")?.value || "08:00";
            const bot_token = document.getElementById("alertBotToken")?.value?.trim() || "";
            const chat_id = document.getElementById("alertChatId")?.value?.trim() || "";

            const hasSavedToken = Boolean(currentAlertSettings && currentAlertSettings.has_bot_token);
            if (enabled) {
                if (!Number.isFinite(target_price) || target_price <= 0) {
                    alert("請輸入有效的買進目標價格！");
                    return;
                }
                if ((!bot_token && !hasSavedToken) || !chat_id) {
                    alert("啟用推播時，必須填寫 Telegram Bot Token 與 Chat ID！");
                    return;
                }
            }

            const payload = {
                enabled,
                unit,
                comparison,
                target_price,
                cooldown_minutes,
                quiet_hours_enabled,
                quiet_hours_start,
                quiet_hours_end,
                bot_token,
                chat_id,
                updated_at: Date.now()
            };

            btnSaveAlert.disabled = true;
            btnSaveAlert.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 儲存中...';

            try {
                const res = await fetch("/api/alerts/settings", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });
                const data = await res.json().catch(() => ({}));

                if (res.ok && data.status === "SUCCESS") {
                    const savedSettings = data.settings || {
                        ...sanitizeSettingsForStorage(payload),
                        has_bot_token: Boolean(bot_token || hasSavedToken),
                        bot_token_masked: currentAlertSettings?.bot_token_masked || ""
                    };
                    try {
                        localStorage.setItem("gold_alert_settings", JSON.stringify(sanitizeSettingsForStorage(savedSettings)));
                    } catch (e) {}
                    currentAlertSettings = savedSettings;
                    isAlertModalDirty = false;
                    updateAlertBadgeUI(savedSettings, window._latestFirstBankRates);
                    alert("一銀黃金價格警報通知設定已成功儲存！");
                    closeAlertModal();
                } else {
                    alert(`儲存失敗: ${data.message || data.detail || '未知錯誤'}`);
                }
            } catch (e) {
                alert(`儲存設定時連線錯誤: ${e.message}`);
            } finally {
                btnSaveAlert.disabled = false;
                btnSaveAlert.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> 儲存並套用設定';
            }
        });
    }
});
