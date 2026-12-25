import React from "react";
import { View } from "react-native";
import { fmt } from "../domain/money";
import { ago } from "../domain/time";
import type { LedgerEntry, LedgerKind } from "../domain/types";
import { Card, Divider, Line } from "./Card";
import { Txt } from "./Txt";

const WHAT: Record<LedgerKind, string> = {
  payday: "Split across three jars",
  earned: "Earned",
  gift: "Added by a grown-up",
  interest: "Grew by itself",
  purchase: "Bought",
  refund: "Back in Spend",
  boost: "Saved toward this goal",
  autosave: "Weekly plan",
  takeback: "Moved back to Spend",
  match: "Match from a grown-up",
  bonus: "Halfway bonus",
  goal_reached: "Goal reached",
  goal_closed: "Let this goal go",
  give: "Given",
  vault_add: "Moved from Spend",
  vault_release: "Moved to Spend",
  correction: "Balance corrected",
};

export function EntryList({ entries, now }: { entries: LedgerEntry[]; now: number }) {
  if (entries.length === 0) {
    return (
      <Card>
        <Txt tone="muted">Nothing here yet. The first payday or opportunity starts the story.</Txt>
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
