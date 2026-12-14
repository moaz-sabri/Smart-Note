import { h } from "../../foundation/ui/dom.js";
import { t } from "../../i18n.js";
import { today } from "../../domain/dates.js";
import { report } from "../../domain/reports.js";
import { card, list, row, bar, stat, segmented, dateText, categoryIcon } from "../components.js";

const view = { days: 7 };

export function reports(ctx) {
    const r = report(ctx.data, today(), view.days);
    const max = Math.max(1, ...r.perDay.map(d => d[1]));
    return [
        segmented([[7, t("last7")], [30, t("last30")]], view.days, v => { view.days = v; ctx.render(); }),
        h("div.row.row-cols-2.row-cols-md-4.g-3.mb-3", {},
            stat(t("focusMinutes"), r.minutes), stat(t("sessionCount"), r.sessions),
            stat(t("tasksDone"), r.tasksDone), stat(t("habitRate"), r.habitRate === null ? "—" : `${r.habitRate}%`)),
        card(t("perDay"), h("div.chart", {}, r.perDay.map(([date, minutes]) =>
            h("div.chart-bar", { style: `height:${minutes / max * 100}%`, title: `${dateText(date)}: ${minutes}`, role: "img", "aria-label": `${dateText(date)}: ${minutes}` })))),
        card(t("byCategory"), list(r.byCategory.map(([id, minutes]) => row({
            lead: categoryIcon(id), title: t(`cat_${id}`), end: t("min", minutes), extra: bar(minutes / Math.max(1, r.minutes), t(`cat_${id}`))
        }))))
    ];
}
