# SmartSpenders

A family-centered financial literacy and money mindset platform for kids ages 5–18.

> "Money is not just for buying things. Money is a tool to create freedom, experiences, opportunities, security, and joy."

See [PRODUCT_VISION.md](./PRODUCT_VISION.md) for the full vision.

## What's in this prototype

An Expo (React Native) app that demonstrates the vision across all three age tiers. State is held in-memory with mock data — no backend yet.

Three tiers, switchable live at the top of the app:

- **Littles (5–8)** — warm/playful palette, big emoji, simple language
- **Tweens (9–12)** — bright/empowering, comparison and decision-making
- **Teens (13–18)** — sleek dark UI, finance-app feel, freedom-oriented goals

Five tabs:

- **Home** — balance, weekly earning, streak, parent match, closest dream, "what money is for"
- **Goals** — dream board with progress bars, category pills, weeks-to-go estimates
- **Earn** — opportunities (not chores) split into "from home" and "from the world"
- **Reflect** — purchase reflections (still-happy score, would-buy-again, goal-delay callout)
- **Parent** — match approval, conversation starters, pending approvals

## Running it

```bash
npm install
npm run web      # opens in browser, fastest to demo
npm run ios      # requires iOS simulator on macOS
npm run android  # requires Android emulator / device
```

Type-check:

```bash
npm run typecheck
```

## Project layout

```
App.tsx                       # shell: header, tier switcher, tab router
src/
  theme/
    tiers.ts                  # color + radius tokens per age tier
    ThemeContext.tsx          # provider + useTheme hook
  data/
    mockData.ts               # three profiles (Ada, Jules, Rio)
  components/
    Card.tsx                  # themed surface
    Pill.tsx                  # status / category chips
    ProgressBar.tsx           # gradient progress bar
    TierSwitcher.tsx          # top-of-app age switcher
    TabBar.tsx                # bottom nav
  screens/
    HomeScreen.tsx
    GoalsScreen.tsx
    EarnScreen.tsx
    ReflectScreen.tsx
    ParentScreen.tsx
```

## Intentional product choices

- **"Opportunities," not "chores."** Reframes work as value-creation. Codified in `EarnScreen` and `mockData.ts`.
- **Reflections are first-class.** A separate tab, not a buried setting. Surfaces goal-delay impact only when the user says the purchase faded — never as punishment.
- **Parent view is collaborative.** No spend-locking. Approvals, match, conversation starters.
- **The UI ages with the kid.** Same components, different theme tokens — palette, radius, weight, copy.

## Not in this prototype

- Auth / accounts / multiple kids per family
- Persistence (refresh resets state)
- Real money / card / bank integration
- Animations and haptics (the magical-feel layer)
- Goal creation flow (button is present, not wired)

These are the obvious next steps if you want to push further.
