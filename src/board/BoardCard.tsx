import React, { lazy, Suspense, useMemo, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { boardTrip, farm, seeBoard } from "../domain/board";
import type { TierId } from "../domain/selectors";
import type { Goal, Kid } from "../domain/types";
import { keepForOffline } from "../entry/offline";
import { useKid } from "../state/AppState";
import { byTier, useTheme } from "../theme/ThemeContext";
import { useReducedMotion } from "../ui/useReducedMotion";
import type { Door, World } from "./scene";

// Only downloaded by kids who play on the board.
const Board = lazy(() =>
  import("./Board.dom").then((m) => {
    setTimeout(keepForOffline, 1000);
    return m;
  })
);

const WORLDS: Record<TierId, { world: World; sky: string }> = {
  littles: { world: "island", sky: "#8DDBFF" },
  tweens: { world: "space", sky: "#2E1D66" },
  teens: { world: "city", sky: "#1F2050" },
};

const setQuiet = (kid: Kid, a: { quiet: boolean }): Kid => ({ ...kid, quiet: a.quiet });

/** The goal as a board game. Shows `fallback` on devices that can't draw it. */
export function BoardCard({ goal, hold, onDoor, fallback }: { goal: Goal; hold: boolean; onDoor: (door: Door) => void; fallback: React.ReactNode }) {
  const t = useTheme();
  const { kid, now, act } = useKid();
  const { height } = useWindowDimensions();
  const calm = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const { world, sky } = byTier(t, WORLDS);
  const trip = boardTrip(kid, goal, now);
  const planted = useMemo(() => farm(kid), [kid]);
  if (failed) return fallback;
  return (
    <View style={{ height: Math.max(300, Math.min(460, height * 0.48)), borderRadius: t.radius, overflow: "hidden", backgroundColor: sky }}>
      <Catch onError={() => setFailed(true)}>
        <Suspense fallback={null}>
          <Board
            key={[goal.id, goal.target, goal.emoji, goal.title, world, calm].join()}
            dom={{ scrollEnabled: false, mediaPlaybackRequiresUserAction: false, allowsInlineMediaPlayback: true, style: { flex: 1 } }}
            world={world}
            title={goal.title}
            emoji={goal.emoji}
            walksBack={t.tier === "littles"}
            trip={trip}
            farm={planted}
            quiet={!!kid.quiet}
            calm={calm}
            hold={hold}
            onDoor={async (door) => onDoor(door)}
            onSeen={async () => void act(seeBoard, {})}
            onFail={async () => setFailed(true)}
            onQuiet={async (quiet) => void act(setQuiet, { quiet })}
          />
        </Suspense>
      </Catch>
    </View>
  );
}

/** Covers the one thing Suspense can't: the board's code not arriving, like on a first visit with no signal. */
class Catch extends React.Component<{ onError: () => void; children: React.ReactNode }> {
  state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });
  componentDidCatch = () => this.props.onError();
  render = () => (this.state.broken ? null : this.props.children);
}
