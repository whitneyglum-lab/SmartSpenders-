import { announce, post } from "./ledger";
import { fmt, splitCents } from "./money";
import { find, need, needAmount, patchIn } from "./rules";
import type { Cents, Ctx, Kid, Opportunity, OpportunityStatus } from "./types";

export type OpportunityInput = Pick<Opportunity, "title" | "emoji" | "payout" | "effort"> & { repeats?: boolean };

function create(kid: Kid, input: OpportunityInput, source: Opportunity["source"], status: OpportunityStatus, ctx: Ctx): Kid {
  need(input.title.trim(), "What's the opportunity?");
  needAmount(input.payout);
  const { title, emoji, payout, effort, repeats = false } = input;
  const opp: Opportunity = { id: ctx.id(), title: title.trim(), emoji, payout, effort, repeats, source, status, updatedAt: ctx.now };
  return { ...kid, opportunities: [opp, ...kid.opportunities] };
}

/** Moves an opportunity along, but only from a step where that makes sense. */
function step(kid: Kid, id: string, from: OpportunityStatus, patch: Partial<Opportunity>, ctx: Ctx): { kid: Kid; opp: Opportunity } {
  const opp = find(kid.opportunities, id);
  need(opp.status === from, "That one has already moved on.");
  return { opp, kid: { ...kid, opportunities: patchIn(kid.opportunities, id, { updatedAt: ctx.now, ...patch }) } };
}

// Grown-up

export const postOpportunity = (kid: Kid, input: OpportunityInput, ctx: Ctx) => create(kid, input, "parent", "open", ctx);

export function editOpportunity(kid: Kid, a: { id: string; patch: Partial<OpportunityInput> }, ctx: Ctx): Kid {
  const next = { ...find(kid.opportunities, a.id), ...a.patch };
  need(next.title.trim(), "What's the opportunity?");
  needAmount(next.payout);
  return { ...kid, opportunities: patchIn(kid.opportunities, a.id, { ...a.patch, updatedAt: ctx.now }) };
}

export function removeOpportunity(kid: Kid, a: { id: string }): Kid {
  return { ...kid, opportunities: kid.opportunities.filter((o) => o.id !== a.id) };
}

export function acceptProposal(kid: Kid, a: { id: string; payout: Cents }, ctx: Ctx): Kid {
  needAmount(a.payout);
  const { kid: next, opp } = step(kid, a.id, "proposed", { status: "open", payout: a.payout }, ctx);
  return announce(next, { emoji: opp.emoji, title: "Your idea got a yes", body: `${opp.title} is ready for you, for ${fmt(a.payout)}.`, from: "parent" }, ctx);
}

export function declineProposal(kid: Kid, a: { id: string; note: string }, ctx: Ctx): Kid {
  const { kid: next, opp } = step(kid, a.id, "proposed", {}, ctx);
  return announce(removeOpportunity(next, a), { emoji: opp.emoji, title: `Not this time: ${opp.title}`, body: a.note.trim() || "Good thinking. What else could you try?", from: "parent" }, ctx);
}

export function approveOpportunity(kid: Kid, a: { id: string }, ctx: Ctx): Kid {
  const current = find(kid.opportunities, a.id);
  const { kid: moved, opp } = step(kid, a.id, "submitted", { status: current.repeats ? "open" : "done", note: undefined }, ctx);
  const next = post(moved, { kind: "earned", label: opp.title, emoji: opp.emoji, ...splitCents(opp.payout, kid.split) }, ctx);
  return announce(next, { emoji: opp.emoji, title: `You earned ${fmt(opp.payout)}`, body: `${opp.title}. Nice work.`, from: "parent" }, ctx);
}

export function sendBack(kid: Kid, a: { id: string; note: string }, ctx: Ctx): Kid {
  const note = a.note.trim() || "Almost there. Have another look.";
  const { kid: next, opp } = step(kid, a.id, "submitted", { status: "taken", note }, ctx);
  return announce(next, { emoji: opp.emoji, title: `Nearly: ${opp.title}`, body: note, from: "parent" }, ctx);
}

// Kid

export const proposeOpportunity = (kid: Kid, input: OpportunityInput, ctx: Ctx) => create(kid, input, "parent", "proposed", ctx);

/** Work out in the world. No one has to post it; the kid just starts. */
export const startIdea = (kid: Kid, input: OpportunityInput, ctx: Ctx) => create(kid, input, "world", "taken", ctx);

export const takeOpportunity = (kid: Kid, a: { id: string }, ctx: Ctx) => step(kid, a.id, "open", { status: "taken" }, ctx).kid;

export function submitOpportunity(kid: Kid, a: { id: string; earned?: Cents }, ctx: Ctx): Kid {
  if (a.earned !== undefined) needAmount(a.earned);
  const patch: Partial<Opportunity> = { status: "submitted", note: undefined };
  // Only outside work reports its own amount. What a grown-up posted, they already priced.
  if (a.earned !== undefined && find(kid.opportunities, a.id).source === "world") patch.payout = a.earned;
  return step(kid, a.id, "taken", patch, ctx).kid;
}

export function dropOpportunity(kid: Kid, a: { id: string }, ctx: Ctx): Kid {
  const { kid: next, opp } = step(kid, a.id, "taken", { status: "open", note: undefined }, ctx);
  return opp.source === "world" ? removeOpportunity(next, a) : next;
}
