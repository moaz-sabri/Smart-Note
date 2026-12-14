// While a session runs: tick the clock, keep the screen on, announce the end once.
import { t } from "../i18n.js";
import { elapsedMs, clock } from "../domain/sessions.js";
import { toast } from "./components.js";

export function watchSession(getData) {
    let lock = null;
    let announced = "";
    const running = () => getData()?.sessions.find(s => s.status === "running");
    const sync = async () => {
        const wanted = running() && !document.hidden;
        try {
            if (wanted && (!lock || lock.released)) lock = await navigator.wakeLock?.request("screen");
            if (!wanted && lock) { await lock.release(); lock = null; }
        } catch (e) { /* The screen lock is a convenience; refusal is fine. */ }
    };
    const tick = () => {
        const s = running();
        if (!s) return;
        const spent = elapsedMs(s, Date.now());
        const el = document.querySelector(`[data-clock="${CSS.escape(s.id)}"]`);
        if (!el) return;
        el.textContent = clock(spent);
        const bar = el.parentElement.querySelector(".progress-bar");
        if (bar && s.minutes) bar.style.width = `${Math.min(100, spent / (s.minutes * 600))}%`;
        // Only when the planned time passes now, not on every later visit.
        const over = spent - s.minutes * 60000;
        if (s.minutes && over >= 0 && over < 5000 && announced !== s.id) {
            announced = s.id;
            toast(t("timeUp"));
            navigator.vibrate?.(200);
        }
    };
    setInterval(() => { tick(); sync(); }, 1000);
    document.addEventListener("visibilitychange", sync);
}
