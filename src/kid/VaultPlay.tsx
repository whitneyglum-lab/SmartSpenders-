import React, { useState } from "react";
import { View } from "react-native";
import { growthGuess } from "../domain/growth";
import { fmt } from "../domain/money";
import { vaultChallenges, type Challenge } from "../domain/selectors";
import { useKid } from "../state/AppState";
import { byTier, useTheme } from "../theme/ThemeContext";
import { Button } from "../ui/Button";
import { Card, Divider, Line, Pill } from "../ui/Card";
import { buzz } from "../ui/haptics";
import { PickCard } from "../ui/Field";
import { ProgressBar } from "../ui/ProgressBar";
import { Txt } from "../ui/Txt";

/** Small steps that show how long-term saving works. They tick themselves off. */
export function Challenges() {
  const { kid, now } = useKid();
  const all = vaultChallenges(kid, now);
  const open = all.filter((c) => !c.done);
  const done = all.filter((c) => c.done);
  return (
    <Card style={{ gap: 14 }}>
      <Txt size="heading">Money challenges</Txt>
      {open.map((c, i) => (
        <View key={c.id} style={{ gap: 10 }}>
          {i > 0 && <Divider />}
          <Line emoji={c.emoji} title={c.title} detail={c.detail} right={c.need > 1 ? <Pill label={amount(c)} /> : undefined} />
          {c.need > 1 && <ProgressBar value={c.have / c.need} label={`${c.title}, ${amount(c)}`} />}
        </View>
      ))}
      {done.length > 0 && <Divider />}
      {done.map((c) => (
        <Line key={c.id} emoji={c.emoji} title={c.title} right={<Pill label="Done" tone="positive" />} />
      ))}
    </Card>
  );
}
const amount = (c: Challenge) => (c.money ? `${fmt(c.have)} of ${fmt(c.need)}` : `${c.have} of ${c.need}`);

const ROUNDS = {
  littles: [{ weekly: 100, years: 10 }, { weekly: 200, years: 10 }, { weekly: 100, years: 20 }],
  tweens: [{ weekly: 500, years: 10 }, { weekly: 500, years: 30 }, { weekly: 1000, years: 40 }],
  teens: [{ weekly: 1000, years: 10 }, { weekly: 1000, years: 30 }, { weekly: 2500, years: 40 }],
};

/** Guess what steady saving turns into. The surprise is the lesson. */
export function GuessGame() {
  const t = useTheme();
  const { kid } = useKid();
  const [round, setRound] = useState(0);
  const [guess, setGuess] = useState<number | null>(null);
  if (kid.vaultRate === 0) return null; // Nothing grows, so there's nothing to guess.
  const rounds = byTier(t, ROUNDS);
  const { weekly, years } = rounds[round % rounds.length];
  const { putIn, answer, choices } = growthGuess({ weekly, years, rate: kid.vaultRate });
  const mixed = [0, 1, 2].map((i) => choices[(i + round) % 3]);
  const right = guess === answer;
  return (
    <Card style={{ gap: 12 }}>
      <Txt size="heading">Guess what it becomes</Txt>
      <Txt>
        You save {fmt(weekly)} every week for {years} years, and it grows {kid.vaultRate}% a year. How much is there at the end?
      </Txt>
      {guess === null ? (
        <View style={{ gap: 8 }}>
          {mixed.map((c) => (
            <PickCard
              key={c}
              title={`$${Math.round(c / 100).toLocaleString("en-US")}`}
              on={false}
              onPress={() => {
                setGuess(c);
                buzz(c === answer ? "yes" : "no");
              }}
            />
          ))}
        </View>
      ) : (
        <>
          <View style={{ gap: 4, padding: 16, borderRadius: t.radius, backgroundColor: right ? t.positiveSoft : t.accentSoft }}>
            <Txt size="heading">
              {right ? "You got it!" : guess < answer ? "More than that!" : "Not quite that much."} {`$${Math.round(answer / 100).toLocaleString("en-US")}`}
            </Txt>
            <Txt>
              You put in {`$${Math.round(putIn / 100).toLocaleString("en-US")}`}. Growth added {`$${Math.round((answer - putIn) / 100).toLocaleString("en-US")}`} while you did nothing.
            </Txt>
          </View>
          <Button
            kind="secondary"
            label="Another one"
            onPress={() => {
              setGuess(null);
              setRound(round + 1);
            }}
          />
        </>
      )}
    </Card>
  );
}
