// A session stores raw time segments; elapsed time is always derived.
export const isActive = s => s.status === "running" || s.status === "paused";

export const elapsedMs = (session, now) =>
    session.segments.reduce((sum, [from, to]) => sum + Math.max(0, (to ?? now) - from), 0);

const close = (segments, now) => segments.map(([from, to]) => [from, to ?? Math.max(from, now)]);

export const start = (s, now) => ({ ...s, status: "running", segments: [...close(s.segments, now), [now, null]] });
export const pause = (s, now) => ({ ...s, status: "paused", segments: close(s.segments, now) });
export const finish = (s, now) => ({ ...s, status: "done", segments: close(s.segments, now) });

export function clock(ms) {
    const total = Math.floor(ms / 1000);
    const pad = n => String(n).padStart(2, "0");
    const hours = Math.floor(total / 3600);
    return `${hours ? `${hours}:` : ""}${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
}
