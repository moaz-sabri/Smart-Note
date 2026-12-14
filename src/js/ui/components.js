import * as base from "../foundation/ui/components.js";
import { t, locale } from "../i18n.js";
import { fromISO } from "../domain/dates.js";
import { CATEGORIES } from "../domain/schema.js";

export const categoryIcon = id => CATEGORIES.find(c => c[0] === id)?.[1] ?? "📌";
export const dateText = (s, opts = { day: "numeric", month: "short" }) => fromISO(s).toLocaleDateString(locale(), opts);

// Shared building blocks come from Foundation; only what needs this app's texts is defined here.
export * from "../foundation/ui/components.js";
export const empty = () => base.empty(t("empty"));
export const list = rows => base.list(rows, t("empty"));
export const toast = (message, error = false) => base.toast(error ? message : `✓ ${message}`, { error });

