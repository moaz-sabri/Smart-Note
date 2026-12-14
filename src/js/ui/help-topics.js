// Structure of the in-app guide. The texts live in src/i18n (help.<id>.*, faq.<n>.*).
// A topic's "tip" is what the "?" buttons show; "steps" is the full explanation.
export const TOPICS = [
    {"id":"start","icon":"◉","title":"help.start.title","tip":"help.start.tip","steps":["help.start.step1","help.start.step2","help.start.step3"]},
    {"id":"tasks","icon":"✓","title":"help.tasks.title","tip":"help.tasks.tip","steps":["help.tasks.step1","help.tasks.step2","help.tasks.step3"]},
    {"id":"sessions","icon":"◷","title":"help.sessions.title","tip":"help.sessions.tip","steps":["help.sessions.step1","help.sessions.step2","help.sessions.step3"]},
    {"id":"notes","icon":"✎","title":"help.notes.title","tip":"help.notes.tip","steps":["help.notes.step1","help.notes.step2","help.notes.step3"]},
    {"id":"habits","icon":"↻","title":"help.habits.title","tip":"help.habits.tip","steps":["help.habits.step1","help.habits.step2","help.habits.step3"]},
    {"id":"reports","icon":"▥","title":"help.reports.title","tip":"help.reports.tip","steps":[]},
    {"id":"data","icon":"⛁","title":"help.data.title","tip":"help.data.tip","steps":["help.data.step1","help.data.step2","help.data.step3"]},
    {"id":"install","icon":"⤓","title":"help.install.title","tip":"help.install.tip","steps":["help.install.step1","help.install.step2"]}
];

export const FAQ = [
    ["faq.1.q","faq.1.a"],
    ["faq.2.q","faq.2.a"],
    ["faq.3.q","faq.3.a"],
    ["faq.4.q","faq.4.a"],
    ["faq.5.q","faq.5.a"]
];
