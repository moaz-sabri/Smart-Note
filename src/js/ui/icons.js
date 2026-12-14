// Page icons from the shared Foundation set.
import { icon as base } from "../foundation/ui/icons.js";

const NAMES = { today: "today", tasks: "tasks", sessions: "timer", notes: "note", habits: "repeat", reports: "chart", settings: "settings" };
export const icon = name => base(NAMES[name] ?? name);
