import { fmt } from "./money";
import { activeGoals, goalSaved, tierFor } from "./selectors";
import { ageNow, DAY_MS } from "./time";
import type { Kid } from "./types";

/** Openings for a real conversation, drawn from the last month. At most three, most specific first. */
export function conversationStarters(kid: Kid, now: number): string[] {
  const recent = <T extends { at: number }>(x: T) => now - x.at < 30 * DAY_MS;
  const looked = kid.purchases.filter((p) => p.reflection && recent(p.reflection));
  const faded = looked.find((p) => p.reflection!.happiness <= 2);
  const loved = looked.find((p) => p.reflection!.happiness === 5);
  const wait = kid.waits[0];
  const skip = kid.skips.find(recent);
  const near = activeGoals(kid).find((g) => goalSaved(kid, g.id) * 2 >= g.target);

  const all = [
    wait && `${kid.name} is sleeping on ${wait.title}. Try not to weigh in yet. Ask how they'll decide.`,
    faded && `${kid.name} said ${faded.title} faded fast. Ask what they noticed, not what they should have done.`,
    loved && `${kid.name} gave ${loved.title} five out of five. What made it so good?`,
    skip && `${kid.name} skipped ${skip.title} and kept ${fmt(skip.price)}. That's worth saying out loud.`,
    near && `${near.title} is past halfway. Plan together how you'll celebrate.`,
    kid.dream && `${kid.name} picked “${kid.dream.title}” for the Vault. Ask what a day in that life looks like.`,
    {
      littles: `Which dream is ${kid.name} most excited about this week?`,
      tweens: `Ask ${kid.name} what they'd buy again tomorrow, and what they wouldn't.`,
      teens: `Talk through the difference between trading time for money and building something that earns.`,
    }[tierFor(ageNow(kid, now))],
  ];
  return all.filter((s): s is string => !!s).slice(0, 3);
}
