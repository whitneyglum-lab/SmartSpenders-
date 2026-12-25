import React from "react";
import { View } from "react-native";
import { fmt } from "../domain/money";
import { ago } from "../domain/time";
import type { LedgerEntry, LedgerKind } from "../domain/types";
import { Card, Divider, Line } from "./Card";
import { Txt } from "./Txt";

const WHAT: Record<LedgerKind, string> = {
  payday: "Split up your way",
  earned: "Earned",
  gift: "Added by a grown-up",
  opened: "A gift you opened",
  interest: "Grew by itself",
  purchase: "Bought",
  refund: "Back where it came from",
  boost: "Saved toward this goal",
  autosave: "Rolled on to this goal",
  takeback: "Moved back to Fun",
  match: "Match from a grown-up",
  bonus: "Halfway bonus",
  goal_reached: "Goal reached",
  goal_closed: "Let this goal go",
  give: "Given",
  vault_add: "Moved from Fun",
  vault_release: "Moved to Fun",
  vault_match: "Matched your saving",
  correction: "Balance corrected",
};

export function EntryList({ entries, now }: { entries: LedgerEntry[]; now: number }) {
  if (entries.length === 0) {
    return (
      <Card>
        <Txt tone="muted">Nothing here yet. The first payday or challenge starts the story.</Txt>
      </Card>
    );
  }
  return (
    <Card style={{ gap: 12 }}>
      {entries.map((e, i) => {
        const net = e.spend + e.give + e.vault + e.goal;
        // A move between jars nets to zero, so show how much moved instead.
        const moved = Math.abs(e.goal) || Math.abs(e.vault);
        return (
          <View key={e.id} style={{ gap: 12 }}>
            {i > 0 && <Divider />}
            <Line
              emoji={e.emoji}
              title={e.label}
              detail={`${WHAT[e.kind]} · ${ago(e.at, now)}`}
              right={
                <Txt bold tone={net > 0 ? "positive" : "text"}>
                  {net === 0 ? fmt(moved) : `${net > 0 ? "+" : ""}${fmt(net)}`}
                </Txt>
              }
            />
          </View>
        );
      })}
    </Card>
  );
}
