# SmartSpenders

A family money app for kids of any age, up to 18. Kids save for real dreams, earn by being useful, and look back at what was worth it. Grown-ups hold the real money and cheer from the side.

> "Money is not just for buying things. Money is a tool to create freedom, experiences, opportunities, security, and joy."

The full vision is in [PRODUCT_VISION.md](./PRODUCT_VISION.md).

## What it does

One app for everyone in the family. Kids tap their name; grown-ups use a PIN. Start on one shared device, or make a family account so the kids have theirs and you approve from your phone.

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

**On more than one device**

- A grown-up makes a family account with an email and password. It's optional: without one, everything stays on the device.
- Kids never log in. A grown-up gets an 8-letter code on their phone and types it into the kid's tablet once.
- A kid's own device shows only that kid, and can't approve anything. The server checks, so changing the app doesn't get around it.
- A second grown-up joins with a code too, under their own name.
- Everything still works without a signal. What was done waits on the device, sends itself later, and only counts once.
- Lost a tablet? Remove it in Settings, and it forgets the family the next time it's online.

It looks and talks differently up to 8, at 9–12 and at 13–18, and moves up on its own as they grow.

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
export EXPO_PUBLIC_FAMILY_URL=https://family.test/functions/v1/family
npm run build:web && npm run e2e      # families living with it, in real browsers
```

That address is made up: the tests answer it with the real server code and an in-memory database. The last one needs [Playwright](https://playwright.dev): `npm install --no-save playwright && npx playwright install chromium`. All of it runs on every push (`.github/workflows/check.yml`).

## Putting it online

`.github/workflows/deploy.yml` publishes `main` to GitHub Pages. Turn that on once, under **Settings → Pages → Source → GitHub Actions**. From there it can be added to a phone's home screen, where it opens full screen and works without a connection.

## The family server

Accounts run on [Supabase](https://supabase.com): one function and five tables, in the project named SmartSpenders. The app finds it through `FAMILY_URL` in `src/state/AppState.tsx`. Build with `EXPO_PUBLIC_FAMILY_URL=` (set to nothing) for an app without accounts.

After changing anything in `server/` or in the money rules in `src/domain/`, send it the new version:

```bash
npx supabase login && npx supabase link --project-ref kurijqemcpchdlysnoly   # once
npx supabase db push                                                          # only if the tables changed
npm run build:server && npx supabase functions deploy family --use-api
```

Commit the built `supabase/functions/family/server.js` along with it. Then check the live one. This makes a family, uses it from three devices, and deletes it again:

```bash
FAMILY_URL=https://kurijqemcpchdlysnoly.supabase.co/functions/v1/family npx vitest run live
```

Good to know:

- **It stops at 50 families.** Set `MOST_FAMILIES` on the function to change that.
- **The free plan goes to sleep** when hardly anyone uses the app for a week. Supabase emails a warning first, and one click in its dashboard wakes it up with everything still there.
- **Forgotten passwords** can't be emailed yet. Set a new one in the Supabase dashboard, under Authentication.
- **Before inviting other people's families,** have a lawyer look at the privacy rules for children's apps. In the US that's COPPA.

## How it's put together

```
App.tsx          fonts, then who's using it
src/
  domain/        every money rule, as plain functions with tests. No screens, no storage.
  state/         the family in memory, saved to the device after every change, and kept in step with the server
  account/       making an account, signing in, codes and devices
  theme/         three age groups, seven color sets, contrast checked by tests
  ui/            buttons, sheets, jars, charts
  content/       ideas, prices and copy for each age group. Start here to change words.
  entry/         welcome, family setup, "who's here?"
  board/         the game board: 3D, sound and all. Loaded only when someone plays.
  kid/           the kid's side
  parent/        the grown-up's side
server/          the family server. Runs the same rules from src/domain
supabase/        its tables, settings and the function that starts it
scripts/         end-to-end test, icon drawing, local server
```

Three things worth knowing before changing money code:

- **Balances are never stored.** Each kid has a list of entries, and a balance is their sum. Nothing can drift out of step.
- **Rules are functions from a kid to a new kid.** They throw a `RuleError` with a kid-friendly sentence when the answer is no, and the app shows that sentence.
- **New rules go in the list in `src/domain/actions.ts`,** under who may use them. Devices send each other the rule's name and what went into it, and the server plays it again on its own copy. Its answer is the one that counts.

## Choices made on purpose

- **Chores on the grown-up's side, challenges on the kid's.** Same job, but one of those words is more fun to say yes to.
- **The game never invents money.** Every step on the board is a real dollar, and there are no points or coins to confuse with it.
- **No shaming.** Nothing scolds a purchase. A goal moves only when its own money is spent, it moves in dollars, and the app says so before they buy.
- **Streaks count weeks, not days,** and just start fresh when missed.
- **Grown-ups get visibility, not control.** No spending locks, except the Vault, which a grown-up opens with them. The app suggests questions to ask, not verdicts to give.
- **A forgotten PIN takes 24 hours to clear,** with a notice on the family screen, so it can't be done quietly. The PIN keeps curious kids out; it isn't bank security.

## What it doesn't do yet

- **Move real money.** The app keeps track and a grown-up holds the cash. Grandma can't send money to it herself; a grown-up wraps the gift for her. Cards and bank links are Phase 2 in the vision.
- **Send notifications.** Paydays, look-backs and approvals appear when the app is open. With an account, that takes about ten seconds.
- **Send email.** So an address isn't checked when someone signs up, and a forgotten password can't be reset by email.
