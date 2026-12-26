import { RuleError } from "../src/domain/rules";
import type { Accounts } from "./family";

/** Emails and passwords, kept by Supabase Auth. `secret` is the project's secret key, which only the server ever has. */
export function supabaseAccounts(url: string, secret: string): Accounts {
  const ask = async (method: string, path: string, body?: object): Promise<{ status: number; body: Record<string, any> }> => {
    const res = await fetch(`${url}/auth/v1/${path}`, {
      method,
      headers: { "content-type": "application/json", apikey: secret, authorization: `Bearer ${secret}` },
      ...(body && { body: JSON.stringify(body) }),
    });
    if (res.status === 429) throw new RuleError("It's busy right now. Wait a few minutes, then try again.");
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
  const failed = (what: string, r: { status: number; body: object }) => new Error(`${what}: ${r.status} ${JSON.stringify(r.body)}`);
  /** Supabase has its own idea of a good password, and says so in words a person can read. */
  const weak = (r: { body: Record<string, any> }) => r.body.error_code === "weak_password" && new RuleError(r.body.msg ?? "Use a stronger password.");

  return {
    async create(email, password) {
      // Counts as confirmed straight away: sending emails needs a mail service, which isn't set up yet.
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
    },
  };
}
