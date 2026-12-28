// Built from server/ by npm run build:server. Change it there.

// src/domain/ledger.ts
function balances(kid) {
  const b = { spend: 0, give: 0, vault: 0, goals: 0, total: 0 };
  for (const e of kid.ledger) {
    b.spend += e.spend;
    b.give += e.give;
    b.vault += e.vault;
    b.goals += e.goal;
  }
  b.total = b.spend + b.give + b.vault + b.goals;
  return b;
}
function post(kid, move, ctx) {
  const entry = { id: ctx.id(), at: ctx.now, spend: 0, give: 0, vault: 0, goal: 0, ...move };
  return { ...kid, ledger: [...kid.ledger, entry] };
}
var NEWS_LIMIT = 30;
function announce(kid, news, ctx) {
  return { ...kid, news: [{ id: ctx.id(), at: ctx.now, ...news }, ...kid.news].slice(0, NEWS_LIMIT) };
}

// src/domain/money.ts
function fmt(cents) {
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+$)/g, ",");
  const rest = abs % 100;
  return `${cents < 0 ? "-" : ""}$${dollars}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
}
function splitCents(amount, split) {
  const goal = Math.floor(amount * split.goal / 100);
  const give = Math.floor(amount * split.give / 100);
  const vault = Math.floor(amount * split.vault / 100);
  return { goal, spend: amount - goal - give - vault, give, vault };
}

// src/domain/rules.ts
var RuleError = class extends Error {
};
function need(ok, message) {
  if (!ok) throw new RuleError(message);
}
function needAmount(amount) {
  need(Number.isSafeInteger(amount) && amount > 0, "Enter an amount more than $0.");
}
function find(list2, id) {
  const item = list2.find((x) => x.id === id);
  need(item, "That isn't here any more.");
  return item;
}
function patchIn(list2, id, patch) {
  return list2.map((x) => x.id === id ? { ...x, ...patch } : x);
}

// src/domain/time.ts
var DAY_MS = 24 * 60 * 60 * 1e3;
function startOfDay(at) {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  return d;
}
function wallClock(at, zone) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(at);
  const n = (type) => Number(parts.find((p) => p.type === type).value);
  return new Date(Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second")));
}
function fromWallClock(wall, zone) {
  const ahead = (at) => wallClock(at, zone).getTime() - at;
  const guess = wall.getTime() - ahead(wall.getTime());
  return wall.getTime() - ahead(guess);
}
function addDays(at, days, zone) {
  if (zone) {
    const wall = wallClock(at, zone);
    wall.setUTCDate(wall.getUTCDate() + days);
    return fromWallClock(wall, zone);
  }
  const d = new Date(at);
  d.setDate(d.getDate() + days);
  return d.getTime();
}
function nextWeekday(at, weekday, zone) {
  const ahead = (today) => (weekday - today + 7) % 7 || 7;
  if (zone) {
    const wall = wallClock(at, zone);
    wall.setUTCHours(0, 0, 0, 0);
    wall.setUTCDate(wall.getUTCDate() + ahead(wall.getUTCDay()));
    return fromWallClock(wall, zone);
  }
  const d = startOfDay(at);
  return addDays(d.getTime(), ahead(d.getDay()));
}
function daysBetween(from, to) {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS);
}
function ageNow(kid, now) {
  return kid.age + Math.max(0, Math.floor(daysBetween(kid.ageSetAt, now) / 365.25));
}

// src/domain/selectors.ts
function tierFor(age) {
  if (age <= 8) return "littles";
  return age <= 12 ? "tweens" : "teens";
}
var activeGoals = (kid) => kid.goals.filter((g) => !g.reachedAt);
var goalSaved = (kid, goalId) => kid.ledger.reduce((s, e) => e.goalId === goalId ? s + e.goal : s, 0);
var goalRoom = (kid, goal) => Math.max(0, goal.target - goalSaved(kid, goal.id));
function mainGoal(kid) {
  const open = activeGoals(kid);
  return open.find((g) => g.id === kid.mainGoalId) ?? open[0] ?? null;
}
function pourOrder(kid) {
  const main = mainGoal(kid);
  return main ? [main, ...activeGoals(kid).filter((g) => g.id !== main.id)] : [];
}
var NOT_OWN = ["match", "bonus", "goal_reached"];
var ownSaved = (kid, goalId) => kid.ledger.reduce((s, e) => e.goalId === goalId && !NOT_OWN.includes(e.kind) ? s + e.goal : s, 0);
var isMatched = (kid, goal) => kid.match.percent > 0 && (kid.match.scope === "all" || goal.category === "experience");
function matchDue(kid, goalId) {
  const goal = kid.goals.find((g) => g.id === goalId);
  if (!goal || !isMatched(kid, goal)) return 0;
  const unmatched = Math.max(0, ownSaved(kid, goalId) - goal.matchedUpTo);
  return Math.round(unmatched * kid.match.percent / 100);
}
function bonusDue(kid, goalId) {
  const goal = kid.goals.find((g) => g.id === goalId);
  if (!goal || goal.bonusPaid || kid.bonus <= 0) return 0;
  return goal.reachedAt || goalSaved(kid, goalId) * 2 >= goal.target ? kid.bonus : 0;
}
var OWN_VAULT = ["payday", "earned", "gift", "opened", "vault_add", "vault_release"];
var total = (kid, count) => kid.ledger.reduce((s, e) => count(e) ? s + e.vault : s, 0);
var ownVault = (kid) => total(kid, (e) => OWN_VAULT.includes(e.kind));
var vaultMatched = (kid) => total(kid, (e) => e.kind === "vault_match");
var MILESTONES = [25, 50, 100, 250, 500, 1e3, 2500, 5e3, 1e4, 25e3, 5e4, 1e5].map((d) => d * 100);
function costOf(kid, price) {
  const from = mainGoal(kid);
  const fun = Math.min(price, Math.max(0, kid.ledger.reduce((s, e) => s + e.spend, 0)));
  const goal = from ? Math.min(price - fun, Math.max(0, ownSaved(kid, from.id))) : 0;
  return { fun, goal, short: price - fun - goal, from };
}
var reflectDelay = (kid, now) => (tierFor(ageNow(kid, now)) === "littles" ? 3 : 7) * DAY_MS;
var photoIds = (kid) => kid.opportunities.flatMap((o) => o.photoId ? [o.photoId] : []);

// src/domain/bank.ts
var MAX_CATCH_UP_WEEKS = 52;
function runPaydays(kid, ctx) {
  if (kid.nextPaydayAt > ctx.now) return kid;
  const before = kid.ledger.length;
  let next = kid;
  let weeks = 0;
  while (next.nextPaydayAt <= ctx.now && weeks < MAX_CATCH_UP_WEEKS) {
    next = onePayday(next, { ...ctx, now: next.nextPaydayAt });
    next = { ...next, nextPaydayAt: addDays(next.nextPaydayAt, 7, ctx.zone) };
    weeks++;
  }
  if (next.nextPaydayAt <= ctx.now) next = { ...next, nextPaydayAt: nextWeekday(ctx.now, next.payday, ctx.zone) };
  const posted = next.ledger.slice(before);
  if (posted.length === 0) return next;
  const paid = sum(posted.filter((e) => e.kind === "payday").map((e) => e.spend + e.give + e.vault + e.goal));
  const saved = sum(posted.filter((e) => e.kind === "payday" || e.kind === "autosave").map((e) => e.goal));
  const matched = sum(posted.filter((e) => e.kind === "vault_match").map((e) => e.vault));
  const grew = sum(posted.filter((e) => e.kind === "interest").map((e) => e.vault));
  const parts = [
    paid && `${fmt(paid)} landed${saved ? `, and ${fmt(saved)} of it went straight to your goal` : ""}.`,
    matched && `Your grown-up added ${fmt(matched)} to your Vault.`,
    grew && `Your Vault grew by ${fmt(grew)} all by itself.`
  ].filter(Boolean);
  if (parts.length === 0) return next;
  return announce(next, { emoji: "\u{1F389}", title: weeks > 1 ? `${weeks} paydays!` : "Payday!", body: parts.join(" "), from: "app" }, ctx);
}
function onePayday(kid, ctx) {
  let next = kid;
  const interest = balances(next).vault * next.vaultRate / 100 / 52 + next.vaultCarry;
  const whole = Math.floor(interest);
  next = { ...next, vaultCarry: interest - whole };
  if (whole > 0) next = post(next, { kind: "interest", label: "Vault growth", emoji: "\u{1F331}", vault: whole }, ctx);
  return next.weekly > 0 ? receive(next, { kind: "payday", label: "Weekly money", emoji: "\u{1F4C5}", amount: next.weekly }, ctx) : next;
}
function receive(kid, a, ctx) {
  const { goal, ...jars } = splitCents(a.amount, kid.split);
  return pour(kid, { kind: a.kind, label: a.label, emoji: a.emoji }, { ...jars, goal }, ctx);
}
function pour(kid, what, parts, ctx) {
  let left = parts.goal;
  const shares = pourOrder(kid).flatMap((g) => {
    const amount = Math.min(left, goalRoom(kid, g));
    left -= amount;
    return amount > 0 ? [{ goal: g, amount }] : [];
  });
  const [first, ...rest] = shares;
  const spare = parts.goal - (first?.amount ?? 0);
  let next = post(kid, { ...what, spend: parts.spend + spare, give: parts.give, vault: parts.vault, ...first && { goal: first.amount, goalId: first.goal.id } }, ctx);
  for (const { goal, amount } of rest) {
    next = post(next, { kind: "autosave", label: goal.title, emoji: goal.emoji, spend: -amount, goal: amount, goalId: goal.id }, ctx);
  }
  return matchVault(next, ctx);
}
function matchVault(kid, ctx) {
  const { percent, cap, upTo } = kid.vaultMatch;
  const own2 = ownVault(kid);
  if (percent <= 0 || own2 <= upTo) return kid;
  const next = { ...kid, vaultMatch: { ...kid.vaultMatch, upTo: own2 } };
  const amount = Math.min(Math.round((own2 - upTo) * percent / 100), Math.max(0, cap - vaultMatched(kid)));
  return amount > 0 ? post(next, { kind: "vault_match", label: "Match from your grown-up", emoji: "\u{1F91D}", vault: amount }, ctx) : next;
}
var sum = (ns) => ns.reduce((a, b) => a + b, 0);
function addMoney(kid, a, ctx) {
  needAmount(a.amount);
  const what = { kind: "gift", label: a.label, emoji: "\u{1F4B5}" };
  let next = a.to === "split" ? receive(kid, { ...what, amount: a.amount }, ctx) : post(kid, { ...what, [a.to]: a.amount }, ctx);
  if (a.to === "vault") next = { ...next, vaultMatch: { ...next.vaultMatch, upTo: next.vaultMatch.upTo + a.amount } };
  return announce(next, { emoji: "\u{1F4B5}", title: `${fmt(a.amount)} just arrived`, body: a.label, from: "parent" }, ctx);
}
function sendGift(kid, a, ctx) {
  needAmount(a.amount);
  need(a.from.trim(), "Who is it from?");
  const gift = { id: ctx.id(), at: ctx.now, from: a.from.trim(), note: a.note.trim(), amount: a.amount };
  return { ...kid, gifts: [...kid.gifts, gift] };
}
var takeGiftBack = (kid, a) => ({ ...kid, gifts: kid.gifts.filter((g) => g.id !== a.id) });
function openGift(kid, a, ctx) {
  const gift = find(kid.gifts, a.id);
  const { goal = 0, give = 0, vault = 0 } = a;
  need([goal, give, vault].every((n) => Number.isSafeInteger(n) && n >= 0), "Pick amounts of $0 or more.");
  need(goal + give + vault <= gift.amount, `The gift is ${fmt(gift.amount)}. Take a little off one of them.`);
  const room = sum(pourOrder(kid).map((g) => goalRoom(kid, g)));
  need(goal <= room, `Your goals only need ${fmt(room)} more.`);
  const next = { ...kid, gifts: kid.gifts.filter((g) => g.id !== gift.id) };
  return pour(next, { kind: "opened", label: `Gift from ${gift.from}`, emoji: "\u{1F381}" }, { spend: gift.amount - goal - give - vault, goal, give, vault }, ctx);
}
function correctBalance(kid, a, ctx) {
  need(Number.isSafeInteger(a.amount) && a.amount !== 0, "Enter an amount to add or take off.");
  need(balances(kid)[a.bucket] + a.amount >= 0, `There's only ${fmt(balances(kid)[a.bucket])} there.`);
  return post(kid, { kind: "correction", label: a.label, emoji: "\u270F\uFE0F", [a.bucket]: a.amount }, ctx);
}
function giveAway(kid, a, ctx) {
  needAmount(a.amount);
  need(balances(kid).give >= a.amount, `You have ${fmt(balances(kid).give)} in Give right now.`);
  const next = post(kid, { kind: "give", label: a.cause.title, emoji: a.cause.emoji, give: -a.amount }, ctx);
  const handoff = { id: ctx.id(), at: ctx.now, kind: "give", amount: a.amount, label: a.cause.title, emoji: a.cause.emoji };
  return { ...next, handoffs: [handoff, ...next.handoffs] };
}
function feedVault(kid, a, ctx) {
  needAmount(a.amount);
  need(balances(kid).spend >= a.amount, `You have ${fmt(balances(kid).spend)} in Fun right now.`);
  return matchVault(post(kid, { kind: "vault_add", label: "Fed the Vault", emoji: "\u{1F512}", spend: -a.amount, vault: a.amount }, ctx), ctx);
}
function releaseVault(kid, a, ctx) {
  needAmount(a.amount);
  need(balances(kid).vault >= a.amount, `The Vault holds ${fmt(balances(kid).vault)}.`);
  const next = post(kid, { kind: "vault_release", label: "Vault opened", emoji: "\u{1F513}", spend: a.amount, vault: -a.amount }, ctx);
  return announce(next, { emoji: "\u{1F513}", title: "The Vault opened", body: `${fmt(a.amount)} moved to Fun. You waited for this.`, from: "parent" }, ctx);
}
function settleHandoff(kid, a, ctx) {
  const h = find(kid.handoffs, a.id);
  need(!h.settledAt, "That's already done.");
  const next = { ...kid, handoffs: patchIn(kid.handoffs, h.id, { settledAt: ctx.now }) };
  const news = h.kind === "give" ? { emoji: "\u{1F49B}", title: "Your gift was sent", body: `${fmt(h.amount)} went to ${h.label}. That was you.` } : { emoji: h.emoji, title: "It's yours", body: `You saved for ${h.label}, and now it's real.` };
  return announce(next, { ...news, from: "parent" }, ctx);
}
function sendCheer(kid, a, ctx) {
  need(a.text.trim(), "Write a few words first.");
  return announce(kid, { emoji: a.emoji, title: `From ${a.from}`, body: a.text.trim(), from: "parent" }, ctx);
}
function dismissNews(kid, a) {
  return { ...kid, news: kid.news.filter((n) => n.id !== a.id) };
}

// src/domain/board.ts
var TAKEN_OUT = ["purchase", "takeback", "refund"];
function placeOf(kid, goal, now) {
  const saved = goalSaved(kid, goal.id);
  if (tierFor(ageNow(kid, now)) === "littles") return { done: saved, end: goal.target };
  const takenOut = -kid.ledger.reduce((s, e) => e.goalId === goal.id && TAKEN_OUT.includes(e.kind) ? s + e.goal : s, 0);
  return { done: saved + takenOut, end: goal.target + takenOut };
}
function seeBoard(kid, _args, ctx) {
  const goal = mainGoal(kid);
  if (!goal) return kid;
  const seen = { goalId: goal.id, ...placeOf(kid, goal, ctx.now), entries: kid.ledger.length };
  const same = kid.seen?.goalId === seen.goalId && kid.seen.done === seen.done && kid.seen.end === seen.end && kid.seen.entries === seen.entries;
  return same ? kid : { ...kid, seen };
}

// src/domain/goals.ts
function checkGoal(g) {
  need(g.title.trim(), "Give your goal a name.");
  need(Number.isSafeInteger(g.target) && g.target > 0, "How much does it cost?");
}
var chosen = ({ title, emoji, target, category, visual }) => ({ title: title.trim(), emoji, target, category, visual });
function addGoal(kid, input, ctx) {
  checkGoal(input);
  const goal = { ...chosen(input), id: ctx.id(), createdAt: ctx.now, matchedUpTo: 0, bonusPaid: false };
  return { ...kid, goals: [...kid.goals, goal] };
}
function editGoal(kid, a, _ctx) {
  const goal = openGoal(kid, a.goalId);
  const next = { ...goal, ...a.patch };
  checkGoal(next);
  return { ...kid, goals: patchIn(kid.goals, goal.id, chosen(next)) };
}
function openGoal(kid, id) {
  const goal = find(kid.goals, id);
  need(!goal.reachedAt, "You already reached this one.");
  return goal;
}
function pickMainGoal(kid, a, _ctx) {
  return { ...kid, mainGoalId: openGoal(kid, a.goalId).id };
}
function boostGoal(kid, a, ctx) {
  const goal = openGoal(kid, a.goalId);
  needAmount(a.amount);
  const { spend } = balances(kid);
  need(spend >= a.amount, `You only have ${fmt(spend)} in Fun right now.`);
  const amount = Math.min(a.amount, goalRoom(kid, goal));
  need(amount > 0, "This goal is already full.");
  return post(kid, { kind: "boost", label: goal.title, emoji: goal.emoji, spend: -amount, goal: amount, goalId: goal.id }, ctx);
}
function takeBack(kid, a, ctx) {
  const goal = openGoal(kid, a.goalId);
  needAmount(a.amount);
  const own2 = ownSaved(kid, goal.id);
  need(own2 >= a.amount, `You can take back up to ${fmt(own2)}, the part you saved yourself.`);
  return post(kid, { kind: "takeback", label: goal.title, emoji: goal.emoji, spend: a.amount, goal: -a.amount, goalId: goal.id }, ctx);
}
function reward(kid, goal, kind, amount, ctx) {
  const room = goal.reachedAt ? 0 : goalRoom(kid, goal);
  const toGoal = Math.min(amount, room);
  return post(kid, { kind, label: goal.title, emoji: goal.emoji, goal: toGoal, vault: amount - toGoal, goalId: goal.id }, ctx);
}
function approveMatch(kid, a, ctx) {
  const goal = find(kid.goals, a.goalId);
  const amount = matchDue(kid, goal.id);
  need(amount > 0, "There's no match waiting on this goal.");
  let next = reward(kid, goal, "match", amount, ctx);
  next = { ...next, goals: patchIn(next.goals, goal.id, { matchedUpTo: ownSaved(kid, goal.id) }) };
  return announce(next, { emoji: "\u{1F91D}", title: `${fmt(amount)} match`, body: `You saved for ${goal.title}, so your grown-up added to it.`, from: "parent" }, ctx);
}
function approveBonus(kid, a, ctx) {
  const goal = find(kid.goals, a.goalId);
  const amount = bonusDue(kid, goal.id);
  need(amount > 0, "There's no bonus waiting on this goal.");
  let next = reward(kid, goal, "bonus", amount, ctx);
  next = { ...next, goals: patchIn(next.goals, goal.id, { bonusPaid: true }) };
  return announce(next, { emoji: "\u{1F3C5}", title: `${fmt(amount)} halfway bonus`, body: `You're past halfway to ${goal.title}.`, from: "parent" }, ctx);
}
function reachGoal(kid, a, ctx) {
  const goal = openGoal(kid, a.goalId);
  const saved = goalSaved(kid, goal.id);
  need(saved >= goal.target, `${fmt(goal.target - saved)} to go.`);
  const next = post(kid, { kind: "goal_reached", label: goal.title, emoji: goal.emoji, goal: -saved, spend: saved - goal.target, goalId: goal.id }, ctx);
  return {
    ...next,
    goals: patchIn(next.goals, goal.id, { reachedAt: ctx.now }),
    handoffs: [{ id: ctx.id(), at: ctx.now, kind: "goal", amount: goal.target, label: goal.title, emoji: goal.emoji }, ...next.handoffs],
    purchases: [
      {
        id: ctx.id(),
        at: ctx.now,
        title: goal.title,
        emoji: goal.emoji,
        price: goal.target,
        kind: goal.category === "experience" ? "experience" : "thing",
        how: "goal",
        reflectAt: ctx.now + reflectDelay(kid, ctx.now)
      },
      ...next.purchases
    ]
  };
}
function closeGoal(kid, a, ctx) {
  const goal = openGoal(kid, a.goalId);
  const saved = goalSaved(kid, goal.id);
  const own2 = ownSaved(kid, goal.id);
  const next = saved > 0 ? post(kid, { kind: "goal_closed", label: goal.title, emoji: goal.emoji, goal: -saved, spend: own2, vault: saved - own2, goalId: goal.id }, ctx) : kid;
  return { ...next, goals: next.goals.filter((g) => g.id !== goal.id) };
}

// src/domain/kid.ts
var MAX_AGE = 18;
var needAge = (age) => need(Number.isInteger(age) && age >= 0 && age <= MAX_AGE, `Ages go up to ${MAX_AGE}, in whole years.`);
function newKid(input, ctx) {
  needAge(input.age);
  return {
    id: ctx.id(),
    avatar: "\u{1F98A}",
    skin: "classic",
    onboarded: false,
    ageSetAt: ctx.now,
    createdAt: ctx.now,
    nextPaydayAt: nextWeekday(ctx.now, input.payday, ctx.zone),
    split: { goal: 60, spend: 20, give: 10, vault: 10 },
    vaultRate: 5,
    vaultCarry: 0,
    match: { percent: 25, scope: "all" },
    bonus: 0,
    vaultMatch: { percent: 0, cap: 0, upTo: 0 },
    view: null,
    mainGoalId: null,
    seen: null,
    dream: null,
    cause: null,
    goals: [],
    opportunities: [],
    purchases: [],
    waits: [],
    skips: [],
    handoffs: [],
    gifts: [],
    news: [],
    ledger: [],
    ...input
  };
}
function updateKid(kid, patch, ctx) {
  if (patch.name !== void 0) need(patch.name.trim(), "Add a name.");
  if (patch.age !== void 0) needAge(patch.age);
  if (patch.split) need(patch.split.goal + patch.split.spend + patch.split.give + patch.split.vault === 100, "The four parts need to add up to 100%.");
  const { vaultMatch, ...rest } = patch;
  if (vaultMatch) {
    need(Number.isInteger(vaultMatch.percent) && vaultMatch.percent >= 0 && vaultMatch.percent <= 200, "Pick a match from 0% to 200%.");
    need(vaultMatch.percent === 0 || Number.isSafeInteger(vaultMatch.cap) && vaultMatch.cap > 0, "What's the most you'd add in total?");
  }
  return {
    ...kid,
    ...rest,
    // A match starts from the day it's switched on. Money saved before that was saved without one.
    ...vaultMatch && { vaultMatch: { ...vaultMatch, upTo: kid.vaultMatch.percent > 0 ? kid.vaultMatch.upTo : ownVault(kid) } },
    ...patch.name !== void 0 && { name: patch.name.trim() },
    ...patch.age !== void 0 && { ageSetAt: ctx.now },
    ...patch.payday !== void 0 && patch.payday !== kid.payday && { nextPaydayAt: nextWeekday(ctx.now, patch.payday, ctx.zone) }
  };
}
function setView(kid, a) {
  need(a.view === "game" || a.view === "regular", "Pick Game or Regular.");
  return { ...kid, view: a.view };
}
var setQuiet = (kid, a) => ({ ...kid, quiet: !!a.quiet });
var setLook = (kid, { avatar = kid.avatar, skin = kid.skin }) => ({ ...kid, avatar, skin });
var setDream = (kid, { title, emoji, age }) => ({ ...kid, dream: { title, emoji, age } });

// src/domain/opportunities.ts
function create(kid, input, source, status, ctx) {
  need(input.title.trim(), "What's the challenge?");
  needAmount(input.payout);
  const { title, emoji, payout, effort, repeats = false, needsPhoto = false } = input;
  const opp = { id: ctx.id(), title: title.trim(), emoji, payout, effort, repeats, needsPhoto, source, status, updatedAt: ctx.now };
  return { ...kid, opportunities: [opp, ...kid.opportunities] };
}
function step(kid, id, from, patch, ctx) {
  const opp = find(kid.opportunities, id);
  need(opp.status === from, "That one has already moved on.");
  return { opp, kid: { ...kid, opportunities: patchIn(kid.opportunities, id, { updatedAt: ctx.now, ...patch }) } };
}
var postOpportunity = (kid, input, ctx) => create(kid, input, "parent", "open", ctx);
function editOpportunity(kid, a, ctx) {
  const next = { ...find(kid.opportunities, a.id), ...a.patch };
  need(next.title.trim(), "What's the challenge?");
  needAmount(next.payout);
  return { ...kid, opportunities: patchIn(kid.opportunities, a.id, { ...a.patch, updatedAt: ctx.now }) };
}
function removeOpportunity(kid, a) {
  return { ...kid, opportunities: kid.opportunities.filter((o) => o.id !== a.id) };
}
function acceptProposal(kid, a, ctx) {
  needAmount(a.payout);
  const { kid: next, opp } = step(kid, a.id, "proposed", { status: "open", payout: a.payout }, ctx);
  return announce(next, { emoji: opp.emoji, title: "Your idea got a yes", body: `${opp.title} is ready for you, for ${fmt(a.payout)}.`, from: "parent" }, ctx);
}
function declineProposal(kid, a, ctx) {
  const { kid: next, opp } = step(kid, a.id, "proposed", {}, ctx);
  return announce(removeOpportunity(next, a), { emoji: opp.emoji, title: `Not this time: ${opp.title}`, body: a.note.trim() || "Good thinking. What else could you try?", from: "parent" }, ctx);
}
function approveOpportunity(kid, a, ctx) {
  const current = find(kid.opportunities, a.id);
  const { kid: moved, opp } = step(kid, a.id, "submitted", { status: current.repeats ? "open" : "done", note: void 0, photoId: void 0 }, ctx);
  const next = receive(moved, { kind: "earned", label: opp.title, emoji: opp.emoji, amount: opp.payout }, ctx);
  return announce(next, { emoji: opp.emoji, title: `You earned ${fmt(opp.payout)}`, body: `${opp.title}. Nice work.`, from: "parent" }, ctx);
}
function sendBack(kid, a, ctx) {
  const note = a.note.trim() || "Almost there. Have another look.";
  const { kid: next, opp } = step(kid, a.id, "submitted", { status: "taken", note, photoId: void 0 }, ctx);
  return announce(next, { emoji: opp.emoji, title: `Nearly: ${opp.title}`, body: note, from: "parent" }, ctx);
}
var proposeOpportunity = (kid, input, ctx) => create(kid, input, "parent", "proposed", ctx);
var startIdea = (kid, input, ctx) => create(kid, input, "world", "taken", ctx);
var takeOpportunity = (kid, a, ctx) => step(kid, a.id, "open", { status: "taken" }, ctx).kid;
function submitOpportunity(kid, a, ctx) {
  const current = find(kid.opportunities, a.id);
  need(a.photoId || !current.needsPhoto, "Your grown-up wants to see this one. Add a photo.");
  if (a.earned !== void 0) needAmount(a.earned);
  const patch = { status: "submitted", note: void 0, photoId: a.photoId };
  if (a.earned !== void 0 && current.source === "world") patch.payout = a.earned;
  return step(kid, a.id, "taken", patch, ctx).kid;
}
function dropOpportunity(kid, a, ctx) {
  const { kid: next, opp } = step(kid, a.id, "taken", { status: "open", note: void 0 }, ctx);
  return opp.source === "world" ? removeOpportunity(next, a) : next;
}

// src/domain/spending.ts
function checkItem(item) {
  need(item.title.trim(), "What is it?");
  needAmount(item.price);
}
var withoutWait = (kid, id) => id ? { ...kid, waits: kid.waits.filter((w) => w.id !== id) } : kid;
var plain = ({ title, emoji, price, kind }) => ({ title: title.trim(), emoji, price, kind });
function buy(kid, { item, waitId }, ctx) {
  checkItem(item);
  const { fun, goal, short, from } = costOf(kid, item.price);
  need(short === 0, goal ? `You have ${fmt(fun + goal)} you could use, counting what you saved for ${from.title}.` : `You have ${fmt(fun)} in Fun right now.`);
  const purchase = {
    ...plain(item),
    id: ctx.id(),
    at: ctx.now,
    how: waitId ? "waited" : "now",
    reflectAt: ctx.now + reflectDelay(kid, ctx.now),
    ...from && goal > 0 && { fromGoal: { goalId: from.id, title: from.title, amount: goal } }
  };
  const next = post(withoutWait(kid, waitId), { kind: "purchase", label: purchase.title, emoji: item.emoji, spend: -fun, ...purchase.fromGoal && { goal: -goal, goalId: from.id } }, ctx);
  return { ...next, purchases: [purchase, ...next.purchases] };
}
function removePurchase(kid, a, ctx) {
  const p = find(kid.purchases, a.id);
  need(p.how !== "goal", "This came from a finished goal, so it stays in your story.");
  const goal = kid.goals.find((g) => g.id === p.fromGoal?.goalId && !g.reachedAt);
  const back = goal ? Math.min(p.fromGoal.amount, goalRoom(kid, goal)) : 0;
  const next = post(kid, { kind: "refund", label: p.title, emoji: p.emoji, spend: p.price - back, ...back > 0 && { goal: back, goalId: goal.id } }, ctx);
  return { ...next, purchases: next.purchases.filter((x) => x.id !== p.id) };
}
function skipIt(kid, { item, waitId }, ctx) {
  checkItem(item);
  const next = withoutWait(kid, waitId);
  return { ...next, skips: [{ ...plain(item), id: ctx.id(), at: ctx.now }, ...next.skips] };
}
function sleepOnIt(kid, { item }, ctx) {
  checkItem(item);
  return { ...kid, waits: [{ ...plain(item), id: ctx.id(), at: ctx.now, readyAt: ctx.now + DAY_MS }, ...kid.waits] };
}
function dropWait(kid, a) {
  return withoutWait(kid, a.id);
}
function reflect(kid, a, ctx) {
  const { id, note, happiness, again, worthIt } = a;
  find(kid.purchases, id);
  const reflection = { happiness, again, worthIt, at: ctx.now, ...note?.trim() && { note: note.trim() } };
  return { ...kid, purchases: patchIn(kid.purchases, id, { reflection }) };
}

// src/domain/family.ts
function tick(family, ctx) {
  const kids = family.kids.map((k) => {
    let n = 0;
    return runPaydays(k, { ...ctx, id: () => `pay-${k.nextPaydayAt}-${n++}` });
  });
  const changed = kids.some((k, i) => k !== family.kids[i]);
  let next = changed ? { ...family, kids } : family;
  if (next.pinResetAt !== null && next.pinResetAt <= ctx.now) next = { ...next, pin: null, pinResetAt: null };
  return next;
}
var requestPinReset = (family, _args, ctx) => ({ ...family, pinResetAt: ctx.now + DAY_MS });
var cancelPinReset = (family) => ({ ...family, pinResetAt: null });
function setPin(family, a) {
  need(a.pin === null || /^\d{4}$/.test(a.pin), "A PIN is four numbers.");
  return { ...family, pin: a.pin, pinResetAt: null };
}
function renameParent(family, a) {
  need(a.name.trim(), "What do the kids call you?");
  return { ...family, parentName: a.name.trim() };
}
var addKid = (family, input, ctx) => ({ ...family, kids: [...family.kids, newKid(input, ctx)] });
var removeKid = (family, a) => ({ ...family, kids: family.kids.filter((k) => k.id !== a.id) });
var restoreFamily = (family, a) => ({ ...checkFamily(a.family), sample: false, pin: family.pin });
function finishSetup(kid, { goal, avatar, skin, split, cause, dream }, ctx) {
  need(!kid.onboarded, "You're already set up.");
  const parts = [split.goal, split.spend, split.give, split.vault];
  need(parts.every((p) => Number.isInteger(p) && p >= 0) && parts.reduce((a, b) => a + b) === 100, "The four parts need to add up to 100%.");
  const next = { ...kid, avatar, skin, split, cause, dream, onboarded: true };
  return goal ? addGoal(next, goal, ctx) : next;
}
function fromVersion1(f) {
  const without = (v, what, ...gone) => Object.fromEntries(Object.entries(obj(v, what)).filter(([k]) => !gone.includes(k)));
  const kids = list(f.kids, "kids").map((v) => {
    const kid = obj(v, "kid");
    const split = obj(kid.split, "split");
    const goals = list(kid.goals, "goals").map((g) => obj(g, "goals"));
    const planned = goals.filter((g) => !g.reachedAt).reduce((s, g) => s + int(g.weekly, "goals.weekly"), 0);
    const weekly = int(kid.weekly, "weekly");
    const spend = int(split.spend, "split");
    const goal = weekly > 0 ? Math.min(spend, Math.round(planned / weekly * 100)) : 0;
    return {
      ...kid,
      split: { ...split, goal, spend: spend - goal },
      goals: goals.map((g) => without(g, "goals", "weekly")),
      purchases: list(kid.purchases, "purchases").map((p) => without(p, "purchases", "delayDays", "delayedGoal")),
      vaultMatch: { percent: 0, cap: 0, upTo: 0 },
      gifts: [],
      view: null,
      mainGoalId: null,
      seen: null
    };
  });
  return { ...f, version: 2, kids };
}
function checkFamily(value) {
  const given = obj(value, "family");
  const f = given.version === 1 ? fromVersion1(given) : given;
  if (f.version !== 2) throw new Error("it was made by a different version of the app");
  str(f.parentName, "parentName");
  if (f.pin !== null) str(f.pin, "pin");
  if (f.pinResetAt !== null) int(f.pinResetAt, "pinResetAt");
  list(f.kids, "kids").forEach(checkKid);
  return f;
}
function checkKid(value) {
  const k = obj(value, "kid");
  for (const key of ["id", "name", "avatar", "skin"]) str(k[key], key);
  for (const key of ["age", "ageSetAt", "createdAt", "weekly", "payday", "nextPaydayAt", "bonus"]) int(k[key], key);
  num(k.vaultRate, "vaultRate");
  num(k.vaultCarry, "vaultCarry");
  const split = obj(k.split, "split");
  const parts = ["goal", "spend", "give", "vault"].map((b) => int(split[b], "split"));
  if (parts.some((p) => p < 0) || parts.reduce((a, b) => a + b) !== 100) throw new Error("a money split doesn't add up to 100%");
  const match = obj(k.match, "match");
  num(match.percent, "match");
  str(match.scope, "match");
  const vaultMatch = obj(k.vaultMatch, "vaultMatch");
  for (const key of ["percent", "cap", "upTo"]) int(vaultMatch[key], "vaultMatch");
  if (k.seen !== null) for (const key of ["done", "end", "entries"]) int(obj(k.seen, "seen")[key], "seen");
  const each = (key, strs, ints) => list(k[key], key).forEach((x) => {
    const o = obj(x, key);
    strs.forEach((s) => str(o[s], `${key}.${s}`));
    ints.forEach((n) => int(o[n], `${key}.${n}`));
  });
  each("ledger", ["id", "kind", "label", "emoji"], ["at", "spend", "give", "vault", "goal"]);
  each("goals", ["id", "title", "emoji", "category", "visual"], ["target", "createdAt", "matchedUpTo"]);
  each("opportunities", ["id", "title", "emoji", "source", "effort", "status"], ["payout", "updatedAt"]);
  each("purchases", ["id", "title", "emoji", "kind", "how"], ["at", "price", "reflectAt"]);
  each("waits", ["id", "title", "emoji", "kind"], ["at", "price", "readyAt"]);
  each("skips", ["id", "title", "emoji", "kind"], ["at", "price"]);
  each("handoffs", ["id", "kind", "label", "emoji"], ["at", "amount"]);
  each("gifts", ["id", "from", "note"], ["at", "amount"]);
  each("news", ["id", "emoji", "title", "body", "from"], ["at"]);
}
var wrong = (what) => new Error(`${what} is missing or damaged`);
function obj(v, what) {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw wrong(what);
  return v;
}
function list(v, what) {
  if (!Array.isArray(v)) throw wrong(what);
  return v;
}
function str(v, what) {
  if (typeof v !== "string") throw wrong(what);
  return v;
}
function num(v, what) {
  if (typeof v !== "number" || !Number.isFinite(v)) throw wrong(what);
  return v;
}
function int(v, what) {
  if (!Number.isSafeInteger(num(v, what))) throw wrong(what);
  return v;
}

// src/domain/actions.ts
var kidRules = {
  addGoal,
  boostGoal,
  buy,
  closeGoal,
  dismissNews,
  dropOpportunity,
  dropWait,
  editGoal,
  feedVault,
  finishSetup,
  giveAway,
  openGift,
  pickMainGoal,
  proposeOpportunity,
  reachGoal,
  reflect,
  removePurchase,
  seeBoard,
  setDream,
  setLook,
  setQuiet,
  setView,
  skipIt,
  sleepOnIt,
  startIdea,
  submitOpportunity,
  takeBack,
  takeOpportunity
};
var grownupRules = {
  acceptProposal,
  addMoney,
  approveBonus,
  approveMatch,
  approveOpportunity,
  correctBalance,
  declineProposal,
  editOpportunity,
  postOpportunity,
  releaseVault,
  removeOpportunity,
  sendBack,
  sendCheer,
  sendGift,
  settleHandoff,
  takeGiftBack,
  updateKid
};
var familyRules = { addKid, cancelPinReset, removeKid, renameParent, requestPinReset, restoreFamily, setPin };
var own = (rules, name) => Object.hasOwn(rules, name) ? rules[name] : void 0;
var names = new Map([kidRules, grownupRules, familyRules].flatMap((rules) => Object.entries(rules).map(([name, rule]) => [rule, name])));
function applyAction(family, action, who, when) {
  let n = 0;
  const ctx = { ...when, id: () => `${action.id}.${n++}` };
  const { rule: name, kidId } = action;
  const args = action.args;
  const forFamily = own(familyRules, name);
  const forGrownups = own(grownupRules, name);
  if (forFamily || forGrownups) need(who.role === "grownup", "Only a grown-up can do that.");
  if (forFamily) return forFamily(family, args, ctx);
  const rule = forGrownups ?? own(kidRules, name);
  if (!rule) throw new RuleError("This needs a newer version of SmartSpenders.");
  const mine = family.kids.some((k) => k.id === kidId) && (who.role === "grownup" || who.kidId === null || who.kidId === kidId);
  need(mine, "That isn't here any more.");
  return { ...family, kids: family.kids.map((k) => k.id === kidId ? rule(k, args, ctx) : k) };
}

// server/family.ts
var MINUTE = 6e4;
var DAY = 24 * 60 * MINUTE;
var CODE_LASTS = 15 * MINUTE;
var MOST_TRIES = 10;
var MOST_ACTIONS = 100;
var MOST_PHOTOS = 40;
var OFFLINE = 30 * DAY;
var REMEMBER = 500;
var BIGGEST = 4e6;
var BIGGEST_PHOTO = 8e5;
var SignedOut = class extends Error {
};
function createServer({ db, accounts, now = Date.now, mostFamilies = 50 }) {
  async function newDevice(q, family, me, kind) {
    const key = randomKey();
    await q("insert into family_app.devices (family, key_hash, role, kid_id, name, kind, seen_at) values ($1, $2, $3, $4, $5, $6, $7)", [family, await sha256(key), me.role, me.kidId, me.name, typeof kind === "string" ? kind.slice(0, 20) : "", date(now())]);
    return key;
  }
  async function create2(b) {
    const { email, password: password2 } = login(b);
    need(password2.length >= 8, "Use a password with at least 8 characters.");
    const family = readFamily(b.family);
    need(!family.sample, "Set up your own family first.");
    const zone = text(b.zone, 60);
    need(realZone(zone), "This device's time zone couldn't be read.");
    const name = text(b.name, 40);
    const [{ n }] = await db.query("select count(*)::int as n from family_app.families");
    need(n < mostFamilies, "SmartSpenders is full for now. Your family still works on this device.");
    const owner2 = await accounts.create(email, password2);
    need(owner2, "That email already has an account. Sign in instead.");
    try {
      return await db.begin(async (q) => {
        const saved = { data: { ...family, lastKidId: null }, version: 1, zone, applied: [] };
        const [row] = await q("insert into family_app.families (owner, data, zone) values ($1, $2::text::jsonb, $3) returning id", [owner2, JSON.stringify(saved.data), zone]);
        const me = { role: "grownup", kidId: null, name };
        return { key: await newDevice(q, row.id, me, b.kind), ...answer(me, saved) };
      });
    } catch (e) {
      await accounts.remove(owner2);
      throw e;
    }
  }
  async function ownerBy(b) {
    const { email, password: password2 } = login(b);
    const who = await sha256(`signin:${email}`);
    const [{ n }] = await db.query("select count(*)::int as n from family_app.tries where who = $1 and at > $2", [who, date(now() - CODE_LASTS)]);
    need(n < MOST_TRIES, "That's a lot of tries. Wait 15 minutes, then try again.");
    const owner2 = await accounts.check(email, password2);
    if (!owner2) {
      await db.query("delete from family_app.tries where at < $1", [date(now() - DAY)]);
      await db.query("insert into family_app.tries (who, at) values ($1, $2)", [who, date(now())]);
      throw new RuleError("That email and password don't go together.");
    }
    return owner2;
  }
  async function signin(b) {
    const owner2 = await ownerBy(b);
    return db.begin(async (q) => {
      const [row] = await q("select id, data, version, zone, applied from family_app.families where owner = $1", [owner2]);
      need(row, "There's no family on that account.");
      const saved = fromRow(row);
      const me = { role: "grownup", kidId: null, name: saved.data.parentName };
      return { key: await newDevice(q, row.id, me, b.kind), ...answer(me, saved) };
    });
  }
  async function join(b) {
    const code = String(b.code ?? "").toUpperCase().replace(/[^A-Z]/g, "");
    return db.begin(async (q) => {
      const [invite2] = await q("delete from family_app.invites where code_hash = $1 returning family, role, kid_id, name, expires_at", [await sha256(`code:${code}`)]);
      need(invite2 && time(invite2.expires_at) > now(), "That code didn't work. Codes last 15 minutes and work once, so ask for a new one.");
      const [row] = await q("select data, version, zone, applied from family_app.families where id = $1", [invite2.family]);
      const me = { role: invite2.role, kidId: invite2.kid_id, name: invite2.name };
      return { key: await newDevice(q, invite2.family, me, b.kind), ...answer(me, fromRow(row)) };
    });
  }
  async function whoIs(key) {
    const [d] = key ? await db.query("select id, family, role, kid_id, name, seen_at from family_app.devices where key_hash = $1", [await sha256(key)]) : [];
    if (!d) throw new SignedOut();
    if (now() - time(d.seen_at) > 5 * MINUTE) await db.query("update family_app.devices set seen_at = $2 where id = $1", [d.id, date(now())]);
    return { id: d.id, family: d.family, role: d.role, kidId: d.kid_id, name: d.name };
  }
  const read = async (q, d, lock = "") => {
    const [row] = await q(`select data, version, zone, applied from family_app.families where id = $1 ${lock}`, [d.family]);
    if (!row) throw new SignedOut();
    return fromRow(row);
  };
  const caughtUp = (s) => tick(s.data, { now: now(), zone: s.zone, id: () => crypto.randomUUID() });
  async function sync(d, b) {
    const actions = readActions(b.actions);
    const known = Number(b.version) || 0;
    const seen = await read(db.query, d);
    if (!actions.length && caughtUp(seen) === seen.data) return answer(d, seen, known);
    return db.begin(async (q) => {
      const s = await read(q, d, "for update");
      const before = s.data;
      const refused = [];
      const applied = [...s.applied];
      let data = caughtUp(s);
      for (const a of actions) {
        if (applied.includes(a.id)) continue;
        applied.push(a.id);
        try {
          const at = Math.min(now(), Math.max(a.at, now() - OFFLINE));
          data = readFamily(applyAction(data, a, d, { now: at, zone: s.zone }));
        } catch (e) {
          if (!(e instanceof RuleError)) console.error("refused", a.rule, e);
          refused.push({ id: a.id, message: e instanceof RuleError ? e.message : "That didn't work. Please try again." });
        }
      }
      const next = { ...s, data, applied: applied.slice(-REMEMBER), version: data === before ? s.version : s.version + 1 };
      await q("update family_app.families set data = $2::text::jsonb, version = $3, applied = $4::text::jsonb, updated_at = $5 where id = $1", [d.family, JSON.stringify(next.data), next.version, JSON.stringify(next.applied), date(now())]);
      await tidyPhotos(q, d.family, before, data);
      return answer(d, next, known, refused);
    });
  }
  async function tidyPhotos(q, family, before, after) {
    const wanted = after.kids.flatMap(photoIds);
    const answered = before.kids.flatMap(photoIds).filter((id) => !wanted.includes(id));
    await q("delete from family_app.photos where family = $1 and not (id = any($2::text[])) and (id = any($3::text[]) or created_at < $4)", [family, wanted, answered, date(now() - 2 * DAY)]);
  }
  async function addPhoto(d, b) {
    const id = text(b.id, 80);
    const picture = typeof b.picture === "string" ? b.picture : "";
    need(picture.length <= BIGGEST_PHOTO, "That photo is too big.");
    need(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(picture), "That photo can't be used. Try another one.");
    const [{ n }] = await db.query("select count(*)::int as n from family_app.photos where family = $1 and id <> $2", [d.family, id]);
    need(n < MOST_PHOTOS, "There are a lot of photos waiting. Ask your grown-up to look at some first.");
    await db.query("insert into family_app.photos (family, id, picture, created_at) values ($1, $2, $3, $4) on conflict do nothing", [d.family, id, picture, date(now())]);
    return {};
  }
  async function photo(d, b) {
    const id = text(b.id, 80);
    const mine = view((await read(db.query, d)).data, d).kids.flatMap(photoIds).includes(id);
    const [row] = mine ? await db.query("select picture from family_app.photos where family = $1 and id = $2", [d.family, id]) : [];
    return { picture: row?.picture ?? null };
  }
  async function invite(d, b) {
    grownup(d);
    const role = b.role === "grownup" ? "grownup" : "kid";
    const kidId = role === "kid" && typeof b.kidId === "string" ? b.kidId : null;
    const name = text(b.name, 40);
    const { data } = await read(db.query, d);
    need(kidId === null || data.kids.some((k) => k.id === kidId), "That isn't here any more.");
    const code = randomCode();
    const expiresAt = now() + CODE_LASTS;
    await db.query("delete from family_app.invites where expires_at < $1", [date(now())]);
    await db.query("insert into family_app.invites (code_hash, family, role, kid_id, name, expires_at) values ($1, $2, $3, $4, $5, $6)", [await sha256(`code:${code.replace("-", "")}`), d.family, role, kidId, name, date(expiresAt)]);
    return { code, expiresAt };
  }
  async function devices(d) {
    grownup(d);
    const { data } = await read(db.query, d);
    const rows = await db.query("select id, name, kind, role, kid_id, seen_at from family_app.devices where family = $1 order by created_at, id", [d.family]);
    return {
      devices: rows.filter((r) => r.kid_id === null || data.kids.some((k) => k.id === r.kid_id)).map((r) => ({ id: r.id, name: r.name, kind: r.kind, role: r.role, kidId: r.kid_id, seenAt: time(r.seen_at), here: r.id === d.id }))
    };
  }
  async function removeDevice(d, b) {
    grownup(d);
    await db.query("delete from family_app.devices where family = $1 and id::text = $2", [d.family, text(b.id, 80)]);
    return {};
  }
  async function signout(d) {
    await db.query("delete from family_app.devices where id = $1", [d.id]);
    return {};
  }
  async function owner(d, b) {
    grownup(d);
    const id = await ownerBy(b);
    const [mine] = await db.query("select 1 from family_app.families where id = $1 and owner = $2", [d.family, id]);
    need(mine, "That's a different family's account.");
    return id;
  }
  async function password(d, b) {
    const next = typeof b.next === "string" ? b.next : "";
    need(next.length >= 8 && next.length <= 72, "Use a password with at least 8 characters.");
    await accounts.setPassword(await owner(d, b), next);
    return {};
  }
  async function deleteFamily(d, b) {
    await accounts.remove(await owner(d, b));
    return {};
  }
  const open = { create: create2, signin, join };
  const inside = { sync, addPhoto, photo, invite, devices, removeDevice, signout, password, deleteFamily };
  return async (req) => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    try {
      const b = await readBody(req);
      const what = String(b.do);
      if (Object.hasOwn(open, what)) return json(200, await open[what](b));
      need(Object.hasOwn(inside, what), "This needs a newer version of SmartSpenders.");
      return json(200, await inside[what](await whoIs(req.headers.get("x-device")), b));
    } catch (e) {
      if (e instanceof SignedOut) return json(401, { error: "This device isn't connected to the family any more." });
      if (e instanceof RuleError) return json(400, { error: e.message });
      console.error(e);
      return json(500, { error: "Something went wrong on our side. Please try again." });
    }
  };
}
function view(family, who) {
  if (who.role === "grownup") return family;
  const kids = who.kidId === null ? family.kids : family.kids.filter((k) => k.id === who.kidId);
  return { ...family, kids, pin: null, pinResetAt: null };
}
function answer(me, s, known = 0, refused = []) {
  if (me.kidId !== null && !s.data.kids.some((k) => k.id === me.kidId)) throw new SignedOut();
  const { role, kidId, name } = me;
  return { version: s.version, me: { role, kidId, name }, refused, ...known !== s.version && { family: view(s.data, me) } };
}
var grownup = (d) => need(d.role === "grownup", "Only a grown-up can do that.");
async function readBody(req) {
  need(Number(req.headers.get("content-length") ?? 0) <= BIGGEST, "That's too big to send.");
  const raw = await req.text();
  need(raw.length <= BIGGEST, "That's too big to send.");
  let body = null;
  try {
    body = JSON.parse(raw);
  } catch {
  }
  need(req.method === "POST" && body && typeof body === "object", "That request didn't make sense.");
  return body;
}
function text(v, longest) {
  const s = typeof v === "string" ? v.trim() : "";
  need(s && s.length <= longest, "Something was missing. Please try again.");
  return s;
}
function login(b) {
  const email = (typeof b.email === "string" ? b.email : "").trim().toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 200, "Enter your email address.");
  need(password && password.length <= 72, password ? "That password is too long." : "Enter your password.");
  return { email, password };
}
function readFamily(value) {
  let family;
  try {
    family = checkFamily(value);
  } catch (e) {
    throw e instanceof RuleError ? e : new RuleError("That didn't look right, so it wasn't saved.");
  }
  need(JSON.stringify(family).length <= BIGGEST, "There's too much saved for this family already.");
  return family;
}
function readActions(value) {
  need(Array.isArray(value) && value.length <= MOST_ACTIONS, "That request didn't make sense.");
  return value.map((a) => {
    need(a && typeof a.id === "string" && a.id && a.id.length <= 80 && typeof a.at === "number" && Number.isFinite(a.at) && typeof a.rule === "string", "That request didn't make sense.");
    return { id: a.id, at: a.at, rule: a.rule, kidId: typeof a.kidId === "string" ? a.kidId : null, args: a.args ?? {} };
  });
}
function realZone(zone) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
var date = (ms) => new Date(ms).toISOString();
var time = (v) => new Date(v).getTime();
var parsed = (v) => typeof v === "string" ? JSON.parse(v) : v;
var fromRow = (r) => ({ data: parsed(r.data), version: Number(r.version), zone: r.zone, applied: parsed(r.applied) });
var CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, x-device", "access-control-allow-methods": "POST, OPTIONS", "access-control-max-age": "86400" };
var json = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });
async function sha256(s) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function randomKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}
var LETTERS = "BCDFGHJKMNPQRSTVWX";
function randomCode() {
  const picked = [];
  while (picked.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 252 && picked.length < 8) picked.push(LETTERS[b % 18]);
  return `${picked.slice(0, 4).join("")}-${picked.slice(4).join("")}`;
}

// server/supabase.ts
function supabaseAccounts(url, secret) {
  const ask = async (method, path, body) => {
    const res = await fetch(`${url}/auth/v1/${path}`, {
      method,
      headers: { "content-type": "application/json", apikey: secret, authorization: `Bearer ${secret}` },
      ...body && { body: JSON.stringify(body) }
    });
    if (res.status === 429) throw new RuleError("It's busy right now. Wait a few minutes, then try again.");
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
  const failed = (what, r) => new Error(`${what}: ${r.status} ${JSON.stringify(r.body)}`);
  const weak = (r) => r.body.error_code === "weak_password" && new RuleError(r.body.msg ?? "Use a stronger password.");
  return {
    async create(email, password) {
      const r = await ask("POST", "admin/users", { email, password, email_confirm: true });
      if (r.status === 200 || r.status === 201) return r.body.id;
      if (r.body.error_code === "email_exists") return null;
      throw weak(r) || failed("create", r);
    },
    async check(email, password) {
      const r = await ask("POST", "token?grant_type=password", { email, password });
      if (r.status === 200) return r.body.user.id;
      if (r.body.error_code === "invalid_credentials") return null;
      throw failed("check", r);
    },
    async setPassword(id, password) {
      const r = await ask("PUT", `admin/users/${id}`, { password });
      if (r.status !== 200) throw weak(r) || failed("setPassword", r);
    },
    async remove(id) {
      const r = await ask("DELETE", `admin/users/${id}`);
      if (r.status !== 200 && r.status !== 404) throw failed("remove", r);
    }
  };
}
export {
  createServer,
  supabaseAccounts
};
