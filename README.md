# SmartSpenders

A family money app for ages 5 to 18. Kids save for real dreams, earn by being useful, and look back at what was worth it. Grown-ups hold the real money and cheer from the side.

> "Money is not just for buying things. Money is a tool to create freedom, experiences, opportunities, security, and joy."

The full vision is in [PRODUCT_VISION.md](./PRODUCT_VISION.md).

## What it does

One app, one shared device, everyone in the family. Kids tap their name; grown-ups use a PIN.

**The money rules**

- **Money a kid earns** splits four ways: Goal, Fun, Give and Vault. The family picks the percentages. "Goal getter" is 60/20/10/10.
- **Fun money is free to spend.** The goal stays right where it is.
- **Spending more than Fun has** takes the rest from the goal, and the goal gets that many dollars farther away. The app says so before they buy.
- **Gifts are for enjoying.** They all go to Fun, unless the kid chooses to save or give some.

**For kids**

- **Setup:** pick a look, a first goal, someone to help, and a big dream.
- **Home, as a game:** a board where the piece stands on the dollars saved. It walks forward when money comes in, and back when a purchase dips into the goal. Under 13s start here.
- **Home, regular:** the same money as plain numbers. Teens start here. Anyone can switch at any time.
- **Gifts:** Grandma's $25 arrives wrapped, with a note to open.
- **Spend check:** type in something tempting and see whether Fun covers it. Then skip it, sleep on it, or buy it.
- **Goals:** a tree, rocket or coin jar that grows, and "$17.60 to go".
- **Earn:** chores and challenges from home, ideas for the wider world, and "pitch your own". Send a photo to show it's done.
- **Look back:** a few days after buying something, how does it feel now? Patterns show up over time.
- **Vault:** long-term money for college or a car. What they put in, what was matched, what grew by itself, a chart to travel through the years, a guessing game and money challenges.

**For grown-ups**

- One list of everything waiting: finished chores with their photos, pitches, matches, bonuses.
- Post chores and choose which ones need a photo, wrap a gift, add money, send a cheer, fix a balance.
- Per kid: weekly money, how it splits, goal match, halfway bonus, Vault growth.
- **Long-term match:** "I'll add 50¢ for every $1 in the Vault, up to $200." It goes in by itself, so the kid sees it land.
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
npm run build:web && npm run e2e      # families living with it, in a real browser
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
  board/         the game board: 3D, sound and all. Loaded only when someone plays.
  kid/           the kid's side
  parent/        the grown-up's side
scripts/         end-to-end test, icon drawing, local server
```

Two things worth knowing before changing money code:

- **Balances are never stored.** Each kid has a list of entries, and a balance is their sum. Nothing can drift out of step.
- **Rules are functions from a kid to a new kid.** They throw a `RuleError` with a kid-friendly sentence when the answer is no, and the app shows that sentence.

## Choices made on purpose

- **Chores on the grown-up's side, challenges on the kid's.** Same job, but one of those words is more fun to say yes to.
- **The game never invents money.** Every step on the board is a real dollar, and there are no points or coins to confuse with it.
- **No shaming.** Nothing scolds a purchase. A goal moves only when its own money is spent, it moves in dollars, and the app says so before they buy.
- **Streaks count weeks, not days,** and just start fresh when missed.
- **Grown-ups get visibility, not control.** No spending locks, except the Vault, which a grown-up opens with them. The app suggests questions to ask, not verdicts to give.
- **A forgotten PIN takes 24 hours to clear,** with a notice on the family screen, so it can't be done quietly. The PIN keeps curious kids out; it isn't bank security.

## What it doesn't do yet

- **Share between devices.** Everything stays on the one device, so there's no account. A parent's phone and a kid's phone won't see each other, so chores get approved on the device they were sent from. That needs a server.
- **Move real money.** The app keeps track and a grown-up holds the cash. Grandma can't send money to it herself; a grown-up wraps the gift for her. Cards and bank links are Phase 2 in the vision.
- **Send notifications.** Paydays, look-backs and approvals appear when the app is opened.
