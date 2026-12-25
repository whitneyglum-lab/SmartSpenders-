# SmartSpenders

A family money app for ages 5 to 18. Kids save for real dreams, earn by being useful, and look back at what was worth it. Grown-ups hold the real money and cheer from the side.

> "Money is not just for buying things. Money is a tool to create freedom, experiences, opportunities, security, and joy."

The full vision is in [PRODUCT_VISION.md](./PRODUCT_VISION.md).

## What it does

One app, one shared device, everyone in the family. Kids tap their name; grown-ups use a PIN.

**For kids**

- **Setup:** pick a look, a first goal, someone to help, and a big dream.
- **Home:** Spend, Give and Vault, plus the dream that's closest.
- **Spend check:** type in something tempting and see how many days it pushes a goal back. Then skip it, sleep on it, or buy it on purpose.
- **Goals:** a tree, rocket or coin jar that grows. Move money in, take it back, celebrate at the end.
- **Earn:** opportunities from home, ideas for the wider world, and "pitch your own".
- **Look back:** a few days after buying something, how does it feel now? Patterns show up over time.
- **Vault:** the future number, not today's, with a chart to travel through the years.

**For grown-ups**

- One list of everything waiting: finished work, pitches, matches, bonuses, gifts to send.
- Post opportunities, add money, send a cheer, fix a balance.
- Per kid: weekly money, how it splits, your match, halfway bonus, Vault growth.
- Things to talk about, drawn from what each kid actually did.
- Backup and restore.

It looks and talks differently at 5–8, 9–12 and 13–18, and moves up on its own as they grow.

## Running it

```bash
npm install
npm run web        # in a browser
npm run ios        # iPhone simulator, on a Mac
npm run android    # Android emulator or phone
```

To try it on your own phone, install Expo Go, run `npm start`, and scan the code.

## Checking it

```bash
npm run typecheck
npm test                              # the money rules
npm run build:web && npm run e2e      # two weeks in the life of a family, in a real browser
```

The last one needs [Playwright](https://playwright.dev): `npm install --no-save playwright && npx playwright install chromium`. All of it runs on every push (`.github/workflows/check.yml`).

## Putting it online

`.github/workflows/deploy.yml` publishes `main` to GitHub Pages. Turn that on once, under **Settings → Pages → Source → GitHub Actions**. From there it can be added to a phone's home screen, where it opens full screen and works without a connection.

## How it's put together

```
App.tsx          fonts, then who's using it
src/
  domain/        every money rule, as plain functions with tests. No screens, no storage.
  state/         the family in memory, saved to the device after every change
  theme/         three age groups, seven color sets, contrast checked by tests
  ui/            buttons, sheets, jars, charts
  content/       ideas, prices and copy for each age group. Start here to change words.
  entry/         welcome, family setup, "who's here?"
  kid/           the kid's side
  parent/        the grown-up's side
scripts/         end-to-end test, icon drawing, local server
```

Two things worth knowing before changing money code:

- **Balances are never stored.** Each kid has a list of entries, and a balance is their sum. Nothing can drift out of step.
- **Rules are functions from a kid to a new kid.** They throw a `RuleError` with a kid-friendly sentence when the answer is no, and the app shows that sentence.

## Choices made on purpose

- **"Opportunities," not "chores."**
- **No shaming.** Nothing scolds a purchase. Goal delays show up before buying, or when a kid says it wasn't worth it.
- **Streaks count weeks, not days,** and just start fresh when missed.
- **Grown-ups get visibility, not control.** No spending locks. The app suggests questions to ask, not verdicts to give.
- **A forgotten PIN takes 24 hours to clear,** with a notice on the family screen, so it can't be done quietly. The PIN keeps curious kids out; it isn't bank security.

## What it doesn't do yet

- **Share between devices.** Everything stays on the one device, so there's no account. A parent's phone and a kid's phone won't see each other. That needs a server.
- **Move real money.** The app keeps track and a grown-up holds the cash. Cards and bank links are Phase 2 in the vision.
- **Send notifications.** Paydays, look-backs and approvals appear when the app is opened.
