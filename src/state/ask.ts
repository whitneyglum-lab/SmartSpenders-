import { RuleError } from "../domain/rules";

/** No signal, or a server having a bad moment. Worth trying again. */
export class Offline extends Error {
  constructor() {
    super("Couldn't get through. Check your connection and try again.");
  }
}

/** This device isn't part of the family any more. */
export class SignedOut extends Error {}

// The server and the app are typed separately, so what comes back is described where it's used.
export type Ask = <T = any>(body: object, key?: string) => Promise<T>;

const PATIENCE = 20_000;

/** Talks to server/family.ts. When it says no, the reason is written for people, so it arrives as a RuleError. */
export function createAsk(url: string, send: typeof fetch = (...a) => fetch(...a)): Ask {
  return async (body, key) => {
    const giveUp = new AbortController();
    const timer = setTimeout(() => giveUp.abort(), PATIENCE);
    let status: number;
    let answer: { error?: string };
    try {
      const res = await send(url, { method: "POST", headers: { "content-type": "application/json", ...(key && { "x-device": key }) }, body: JSON.stringify(body), signal: giveUp.signal });
      status = res.status;
      answer = await res.json();
    } catch {
      throw new Offline();
    } finally {
      clearTimeout(timer);
    }
    if (status === 200) return answer as any;
    if (status === 401) throw new SignedOut(answer.error);
    if (status === 400 && answer.error) throw new RuleError(answer.error);
    throw new Offline();
  };
}
