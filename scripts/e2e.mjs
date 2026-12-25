// Lives through two weeks with a made-up family in a real browser, checking the money at every step.
//   npx expo export --platform web --output-dir dist && npm run e2e
// ONLY=photo runs just the stories with that in their name.
// SITE_URL=https://... runs it against a deployed site instead. SHOTS=dir also saves screenshots.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { serve } from "./serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

const site = process.env.SITE_URL ? { url: process.env.SITE_URL, close() {} } : await serve(process.argv[2] ?? "dist");
const shop = await serve(process.argv[2] ?? "dist"); // One that can go offline partway through.
const problems = [];

// Every story gets its own browser: pages in one browser share one graphics process, and a busy board would freeze the rest.
const LANES = 3;
const waiting = [];
let running = 0;
const lane = () => (running < LANES ? void running++ : new Promise((go) => waiting.push(go)));
const leave = () => (waiting.length ? waiting.shift()() : running--);

// Drawing the board without a graphics card is slow, and Chromium says so. That is about this machine, not the app.
const MACHINE = /GL Driver Message|GPU stall|software WebGL/;

async function open(browser, { width = 390, height = 844, at, url = site.url, moving = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: shots ? 2 : 1, reducedMotion: moving ? "no-preference" : "reduce", acceptDownloads: true, locale: "en-US" });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && !MACHINE.test(m.text()) && problems.push(`console ${m.type()}: ${m.text()}`));
  if (at) await page.clock.install({ time: at });
  await page.goto(url);
  return page;
}

/** Words for what a person does, so the stories below read like one. */
function hands(page) {
  // The sheet on top, or the whole page when none is open.
  const top = async () => ((await page.getByRole("dialog").count()) ? page.getByRole("dialog").last() : page.locator("body"));
  const h = {
    page,
    tap: async (name) => (await top()).getByRole("button", { name, exact: typeof name === "string" }).first().click(),
    pick: async (name) => (await top()).getByRole("radio", { name, exact: typeof name === "string" }).first().click(),
    type: async (label, text) => (await top()).getByLabel(label, { exact: true }).fill(text),
    tab: (name) => page.getByRole("tab", { name }).click(),
    see: (text) => page.getByText(text).last().waitFor(),
    gone: (text) => page.getByText(text).first().waitFor({ state: "hidden" }),
    sheet: (title) => page.getByRole("dialog").getByRole("heading", { name: title, exact: true }).waitFor(),
    closed: () => page.getByRole("dialog").first().waitFor({ state: "hidden" }),
    pin: async (digits) => {
      for (const d of digits) await h.tap(d);
    },
    later: async (ms) => {
      await page.clock.fastForward(ms);
      await page.reload();
      await h.tap("Switch person"); // It reopens on whoever was here last.
      await h.see("Who's here?");
    },
    shot: async (name) => shots && page.screenshot({ path: `${shots}/${name}.png` }),
    /** What the grown-up is told they're holding, in cents, straight off the screen. */
    holding: async () => {
      await h.see("You're holding for");
      const text = await page.locator("body").innerText();
      const cents = (label) => Math.round(Number(new RegExp(`${label}\\s+\\$([\\d,.]+)`).exec(text)[1].replace(/,/g, "")) * 100);
      const parts = { goals: cents("Goals"), fun: cents("Fun"), give: cents("Give"), vault: cents("Vault") };
      const total = Math.round(Number(/You're holding for \w+\s+\$([\d,.]+)/.exec(text)[1].replace(/,/g, "")) * 100);
      assert.equal(sum(parts), total, "the four parts add up to the total");
      return parts;
    },
  };
  return h;
}

async function story(name, options, run) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
  await lane();
  const began = Date.now();
  const took = () => `${Math.round((Date.now() - began) / 1000)}s`;
  const browser = await chromium.launch();
  const page = await open(browser, options);
  const h = hands(page);
  let step = "opening the app";
  const did = (what) => (step = what);
  try {
    await run(h, did);
    console.log(`ok    ${name} (${took()})`);
  } catch (e) {
    problems.push(`${name}: after "${step}": ${e.message.split("\n").slice(0, 6).join("\n      ")}`);
    console.log(`FAIL  ${name} (${took()})`);
    await page.screenshot({ path: `e2e-failed-${name.replace(/\W+/g, "-")}.png` }).catch(() => {});
  } finally {
    await browser.close();
    leave();
  }
}

const asParent = async (h, kid) => {
  await h.tap("Grown-ups");
  await h.pin("2468");
  await h.see("Your kids");
  if (kid) await h.tap(`Open ${kid}`);
};
const parentDone = async (h) => {
  await h.tap("Back to family");
  await h.tap("Done");
  await h.see("Who's here?");
};

async function setUp(h, did) {
  await h.tap("Set up our family");
  await h.type("What do the kids call you?", "Mom");
  await h.tap("Next");
  await h.pin("2468");
  await h.see("Once more to be sure");
  await h.pin("1111");
  await h.see("That's not it. Try again.");
  await h.pin("2468");
  did("choosing a PIN");
  await h.type("Their first name", "Maya");
  await h.type("Age", "11");
  await h.see(/Ages? 9.12/);
  await h.type("Weekly money", "20");
  await h.pick("Sat");
  await h.tap("Create our family");
  await h.see("Who's here?");
  did("creating the family");

  await h.tap("Maya");
  await h.see(/Hi Maya!/);
  await h.tap("Next");
  await h.pick("Nature");
  await h.tap("Next");
  await h.pick("Something else");
  await h.type("What is it?", "Drum kit");
  await h.type("How much does it cost?", "40");
  await h.tap("Next");
  await h.pick("Animal shelter");
  await h.tap("Next");
  await h.pick("My own dream");
  await h.type("What is it?", "Northern lights");
  await h.type("How old will you be?", "18");
  await h.tap("Next");
  await h.pick("Goal getter"); // 60% goal, 20% fun, 10% give, 10% vault
  await h.tap("Next");
  await h.see("Your Vault at age 18");
  await h.tap("Start");
  await h.page.locator("canvas").waitFor(); // Under 13, Home is a game board.
  await h.see("$40 to go");
  did("the kid's setup");
}

const WEDNESDAY = new Date(2026, 0, 7, 16, 0); // Payday is Saturday.

await Promise.all([
  story("two weeks with a real family", { at: WEDNESDAY }, async (h, did) => {
    await setUp(h, did);
    await h.shot("kid-home-new");

    // Birthday money, straight to Fun so the sums below are easy to follow.
    await h.tap("Switch person");
    await asParent(h, "Maya");
    assert.deepEqual(await h.holding(), { goals: 0, fun: 0, give: 0, vault: 0 });
    await h.tap("Add money");
    await h.pick("Straight in");
    await h.type("How much?", "50");
    await h.type("What's it from?", "Birthday money");
    await h.pick("Fun");
    await h.tap("Add $50 for Maya");
    await h.closed();
    assert.deepEqual(await h.holding(), { goals: 0, fun: 5000, give: 0, vault: 0 });
    await h.tap("Send a cheer");
    await h.type("Say it", "I saw you help Leo with his shoes.");
    await h.tap("Send");
    await h.closed();
    await parentDone(h);
    did("adding birthday money and a cheer");

    // Skip one thing and put the money to work, sleep on another, buy a third.
    await h.tap("Maya");
    await h.see("I saw you help Leo with his shoes.");
    await h.tap("Dismiss: From Mom");
    await h.gone("I saw you help Leo with his shoes.");
    await h.tap("Buy something");
    await h.type("What is it?", "Game skin");
    await h.type("How much?", "10");
    await h.tap("Check it");
    await h.see("Your Fun money covers it.");
    await h.see("Drum kit stays right where it is.");
    await h.shot("spend-check");
    await h.tap("Skip it, keep $10");
    await h.tap("Move $10 to Drum kit");
    await h.closed();
    await h.see("$30 to go");
    did("skipping a purchase and boosting the goal");

    await h.tap("Check something");
    await h.type("What is it?", "Hoodie");
    await h.type("How much?", "12");
    await h.tap("Check it");
    await h.tap("Sleep on it");
    await h.tap("Done");
    await h.closed();
    await h.tap("Check something");
    await h.type("What is it?", "Climbing gym");
    await h.type("How much?", "8.50");
    await h.pick("Something to do");
    await h.tap("I already bought it");
    await h.see("Enjoy it!");
    await h.tap("Done");
    await h.closed();
    did("sleeping on one thing and buying another");

    // Too expensive even with the goal's money: offers a goal instead.
    await h.tap("Check something");
    await h.type("What is it?", "Scooter");
    await h.type("How much?", "90");
    await h.tap("Check it");
    await h.see(/You're \$48\.50 short right now/);
    await h.tap("Make it a goal");
    await h.tap("Start saving");
    await h.closed();
    did("turning a too-big want into a goal");

    // Everything is still there after closing the app overnight.
    await h.later(DAY);
    await h.tap("Maya");
    await h.see("Still want Hoodie?");
    await h.tap("Decide now");
    await h.tap("Skip it, keep $12");
    await h.tap("Leave it in Fun");
    await h.closed();
    await h.gone("Still want Hoodie?");
    did("coming back the next day");

    // Post, take, finish, send back, finish again, approve.
    await h.tap("Switch person");
    await asParent(h, "Maya");
    await h.pick("Chores");
    await h.tap("Post a chore or challenge");
    await h.type("What's the challenge?", "Wash the car");
    await h.type("Pays", "15");
    await h.tap("Post it for Maya");
    await h.closed();
    await parentDone(h);
    await h.tap("Maya");
    await h.tap("Earn more");
    await h.see("$9 closer to Drum kit");
    await h.tap("I'll do it: Wash the car");
    await h.tap("It's done");
    await h.tap("Send without a photo");
    await h.closed();
    await h.see("$15 once it's confirmed");
    await h.tap("Switch person");
    await asParent(h, "Maya");
    await h.tap("Not quite yet");
    await h.type("What's left to do?", "Just the wheels");
    await h.tap("Send it back");
    await h.closed();
    await parentDone(h);
    await h.tap("Maya");
    await h.tab("Earn");
    await h.see("“Just the wheels”");
    await h.tap("It's done");
    await h.tap("Send without a photo");
    await h.closed();
    did("doing a chore, twice");

    await h.tap("Pitch your own idea");
    await h.type("What's the challenge?", "Teach Leo to ride");
    await h.type("Pays", "20");
    await h.tap("Send it");
    await h.closed();
    await h.tap("Switch person");
    await asParent(h, "Maya");
    assert.deepEqual(await h.holding(), { goals: 1000, fun: 5000 - 1000 - 850, give: 0, vault: 0 });
    await h.tap("Approve $15");
    await h.see("$15 split up for Maya.");
    await h.tap("Say yes");
    await h.type("You'll pay", "12");
    await h.tap("Post it for $12");
    await h.closed();
    assert.deepEqual(await h.holding(), { goals: 1000 + 900, fun: 3150 + 300, give: 150, vault: 150 }, "$15 splits 60/20/10/10");
    did("approving work and answering a pitch");

    // Goal match: percent comes from the grown-up, money only moves once they approve it.
    await h.pick("Money setup");
    await h.tap("Change goal match");
    await h.pick("50%");
    await h.tap("Save");
    await h.closed();
    // Long-term match: goes in by itself, up to a limit.
    await h.tap("Change long-term match");
    await h.pick("100%");
    await h.type("Up to, in total", "100");
    await h.shot("match-setup");
    await h.tap("Save");
    await h.closed();
    await h.pick("Right now");
    await h.tap("Add $9.50 match to Drum kit");
    await h.see("Match added.");
    assert.equal((await h.holding()).goals, 2850);
    await parentDone(h);
    did("matching the goal");

    // Saturday: $20 arrives. $12 is for goals: the Drum kit only needs $11.50, so the rest rolls on to the Scooter.
    await h.later(3 * DAY);
    await asParent(h, "Maya");
    assert.deepEqual(await h.holding(), { goals: 2850 + 1200, fun: 3450 + 400, give: 150 + 200, vault: 150 + 200 + 200 }, "payday, with the Vault's share matched");
    await parentDone(h);
    did("payday");

    // Finish the goal, celebrate, and hand it to the grown-up.
    await h.tap("Maya");
    await h.tap("Claim Drum kit");
    await h.tap("Make it real");
    await h.see("You did it.");
    await h.shot("goal-reached");
    await h.tap("Take a bow");
    await h.closed();
    await h.see("$89.50 to go"); // The Scooter is on the board now.
    await h.tab("Goals");
    await h.see("Dreams you made real");
    did("reaching the goal");

    // Give, from Home.
    await h.tab("Home");
    await h.tap(/^Give, /);
    await h.pick(/^All \$/);
    await h.tap(/^Give \$/);
    await h.see("Your grown-up will send it on");
    await h.tap("Close");
    await h.closed();
    await h.tap("Switch person");
    await asParent(h, "Maya");
    assert.equal((await h.holding()).give, 0);
    await h.tap("We did it");
    await h.tap("I sent it");
    await h.gone("I sent it");
    await parentDone(h);
    await h.tap("Maya");
    await h.see(/Animal shelter/);
    did("giving, and hearing it arrived");

    // A week on, the app asks how the climbing felt.
    await h.later(8 * DAY);
    await h.tap("Maya");
    await h.tap("Look back at a purchase");
    await h.tap("Look back at Climbing gym");
    await h.page.getByRole("dialog").getByRole("radio").nth(4).click();
    await h.pick("Yes");
    await h.page.getByRole("dialog").getByRole("radio", { name: "Yes" }).last().click();
    await h.type("Anything to remember? (optional)", "Go with Kai next time");
    await h.tap("Save");
    await h.closed();
    await h.see("Still glowing");
    await h.see("“Go with Kai next time”");
    did("looking back");

    await h.tab("Vault");
    await h.see(/Northern lights/);
    await h.shot("vault");
    await h.tap("Change your look");
    await h.page.getByRole("dialog").getByRole("radio").nth(2).click();
    await h.tap("Close");
    await h.closed();

    // Backup, erase, restore: every cent comes back.
    await h.tap("Switch person");
    await asParent(h, "Maya");
    const kept = await h.holding();
    await h.tap("Back to family");
    await h.tap("Family settings");
    const [file] = await Promise.all([h.page.waitForEvent("download"), h.tap("Save a file")]);
    const path = await file.path();
    await h.tap("Erase everything");
    await h.sheet("Erase everything?");
    await h.tap("Erase everything");
    await h.see("Kids who think before they spend.");
    await h.page.reload();
    await h.see("Kids who think before they spend.");
    await h.tap("I have a backup");
    const [chooser] = await Promise.all([h.page.waitForEvent("filechooser"), h.tap("Choose a backup file")]);
    await chooser.setFiles(path);
    await h.see("Mom's family");
    await h.tap("Use this backup");
    await h.see("Who's here?");
    await h.tap("Grown-ups"); // no PIN: backups leave it out
    await h.tap("Open Maya");
    assert.deepEqual(await h.holding(), kept);
    did("backup, erase and restore");
  }),

  story("a gift, a photo, and dipping into the goal", { at: WEDNESDAY }, async (h, did) => {
    await setUp(h, did);
    await h.tap("Switch person");
    await asParent(h, "Maya");
    await h.tap("Add money");
    await h.type("How much?", "20");
    await h.type("Who's it from?", "Grandma");
    await h.type("A note (optional)", "Do something fun!");
    await h.tap("Wrap it up");
    await h.closed();
    assert.equal(sum(await h.holding()), 0, "a wrapped gift isn't anyone's money yet");
    await h.pick("Money setup");
    await h.tap("Change long-term match");
    await h.pick("100%");
    await h.type("Up to, in total", "50");
    await h.tap("Save");
    await h.closed();
    await h.pick("Chores");
    await h.tap("Post a chore or challenge");
    await h.type("What's the challenge?", "Sweep the porch");
    await h.type("Pays", "10");
    await h.pick("Photo needed");
    await h.tap("Post it for Maya");
    await h.closed();
    await parentDone(h);
    did("wrapping a gift and posting a chore");

    await h.tap("Maya");
    await h.tap("Open your gift from Grandma");
    await h.see("“Do something fun!”");
    await h.tap("Share it out");
    for (let i = 0; i < 5; i++) await h.tap("More to Vault");
    await h.shot("gift");
    await h.tap("Keep $15 for fun");
    await h.closed();
    await h.gone("Grandma sent you a gift!");
    did("opening the gift and saving some");

    await h.tab("Earn");
    await h.tap("I'll do it: Sweep the porch");
    await h.tap("Show it's done");
    await h.see(/Take a photo of Sweep the porch/);
    assert.equal(await h.page.getByRole("button", { name: "Send without a photo" }).count(), 0);
    const [chooser] = await Promise.all([h.page.waitForEvent("filechooser"), h.tap("Add a photo")]);
    await chooser.setFiles("assets/icon.png");
    await h.page.getByLabel("Your photo").waitFor();
    await h.shot("show-your-work");
    await h.tap("Send to my grown-up");
    await h.closed();
    const kept = () => h.page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("/photo/")).length);
    assert.equal(await kept(), 1);
    await h.tap("Switch person");
    await asParent(h, "Maya");
    await h.page.getByLabel("Maya's photo of Sweep the porch").waitFor();
    await h.shot("approve-with-photo");
    await h.tap("Approve $10");
    await h.see("$10 split up for Maya.");
    assert.deepEqual(await h.holding(), { goals: 600, fun: 1500 + 200, give: 100, vault: (500 + 100) * 2 });
    await h.page.waitForFunction(() => !Object.keys(localStorage).some((k) => k.includes("/photo/")));
    await parentDone(h);
    did("showing the work with a photo");

    await h.tap("Maya");
    await h.see("$34 to go");
    await h.tap("Buy something");
    await h.type("What is it?", "Movie night");
    await h.type("How much?", "20");
    await h.tap("Check it");
    await h.see("Drum kit moves $3 farther away.");
    await h.shot("dip");
    await h.tap("Buy it with $3 from Drum kit");
    await h.see("Drum kit is $37 away now.");
    await h.tap("Win it back");
    await h.closed();
    await h.see("Out in the world");
    await h.tap("Switch person");
    await asParent(h, "Maya");
    assert.deepEqual(await h.holding(), { goals: 300, fun: 0, give: 100, vault: 1200 });
    did("dipping into the goal");
  }),

  story("the board plays what happened, and can be turned off", { moving: true }, async (h, did) => {
    await h.tap("Look around with a sample family");
    await h.tap("Jules");
    await h.page.locator("canvas").waitFor();
    await h.page.getByRole("status").filter({ hasText: /closer!/ }).waitFor({ timeout: 30_000 });
    did("watching the first trip");
    await h.tap("Turn sound off");
    await h.page.getByRole("button", { name: "Turn sound on" }).waitFor();
    await h.pick("Regular");
    await h.see("Saving for");
    assert.equal(await h.page.locator("canvas").count(), 0);
    await h.tap("Switch person");
    await h.tap("Rio"); // Teens start on Regular.
    await h.see("Saving for");
    assert.equal(await h.page.locator("canvas").count(), 0);
    await h.pick("Game");
    await h.page.locator("canvas").waitFor();
  }),

  story("a forgotten PIN takes a day to clear", { at: WEDNESDAY }, async (h, did) => {
    await setUp(h, did);
    await h.tap("Switch person");
    await h.tap("Grown-ups");
    await h.pin("0000");
    await h.see("That's not it. Try again.");
    await h.tap("Forgot PIN");
    await h.tap("Clear it in 24 hours");
    await h.closed();
    await h.later(23 * HOUR);
    await h.see("Someone asked to reset the grown-up PIN.");
    await h.tap("Grown-ups");
    await h.see("Enter your PIN");
    did("still locked after 23 hours");
    await h.later(2 * HOUR);
    await h.tap("Grown-ups");
    await h.see("Your kids");
  }),

  story("the sample family, on a computer", { width: 1280, height: 860 }, async (h, did) => {
    await h.tap("Look around with a sample family");
    for (const kid of ["Ada", "Jules", "Rio"]) {
      await h.tap(kid);
      await h.see("What money is for");
      for (const [tab, words] of [["Goals", "Your dreams"], ["Earn", "Out in the world"], ["Look back", "What you've learned"], ["Vault", /Vault/]]) {
        await h.tab(tab);
        await h.see(words);
      }
      did(`touring ${kid}'s screens`);
      await h.tap("Switch person");
    }
    await h.tap("Set up our own family");
    await h.see("Kids who think before they spend.");
  }),

  story("no signal at the checkout", { url: shop.url }, async (h, did) => {
    await h.tap("Look around with a sample family");
    await h.tap("Jules");
    await h.see("Quick spend check");
    // Not waitForFunction: it takes an async check's promise for a yes.
    await h.page.evaluate(async () => {
      const kept = async () => (await (await caches.open("smartspenders")).keys()).some((r) => r.url.includes("/Board-"));
      for (let i = 0; !(navigator.serviceWorker.controller && (await kept())); i++) {
        if (i > 80) throw new Error("the board was never kept");
        await new Promise((r) => setTimeout(r, 100));
      }
    });
    did("keeping a copy");
    shop.close();
    await h.page.reload();
    await h.page.locator("canvas").waitFor();
    await h.tap("Cool hoodie, $60");
    await h.see(/Summer skate camp moves .* farther away/);
  }),

  story("small phone, nothing hangs off the side", { width: 320, height: 568 }, async (h, did) => {
    const fits = async (where) => {
      const over = await h.page.evaluate(() =>
        [...document.querySelectorAll("#root *")].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (r.right > innerWidth + 1 || r.left < -1);
        }).map((e) => e.textContent.slice(0, 60)));
      assert.deepEqual(over, [], `${where} is wider than the screen`);
    };
    await fits("Welcome");
    await h.tap("Look around with a sample family");
    await fits("Who's here");
    for (const kid of ["Ada", "Jules", "Rio"]) {
      await h.tap(kid);
      for (const tab of ["Home", "Goals", "Earn", "Look back", "Vault"]) {
        await h.tab(tab);
        await fits(`${kid}'s ${tab}`);
        did(`checking ${kid}'s ${tab}`);
      }
      await h.tap("Switch person");
    }
    await h.tap("Grown-ups");
    await fits("The family screen");
    for (const kid of ["Ada", "Jules", "Rio"]) {
      await h.tap(`Open ${kid}`);
      for (const tab of ["Right now", "Chores", "Look back", "Money setup"]) {
        await h.pick(tab);
        await fits(`the grown-up's ${tab} for ${kid}`);
      }
      await h.tap("Back to family");
    }
  }),
]);

function sum(parts) {
  return parts.goals + parts.fun + parts.give + parts.vault;
}

site.close();
shop.close();
if (problems.length) {
  console.error(`\n${[...new Set(problems)].join("\n")}`);
  process.exit(1);
}
