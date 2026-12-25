"use dom";
// A small web page of its own on phones (inside a WebView), and an ordinary part of the page on the web.
import type { DOMProps } from "expo/dom";
import React, { useEffect, useRef } from "react";
import type { Trip } from "../domain/board";
import { mountBoard, type Board as Mounted, type BoardOptions, type Door } from "./scene";

export type BoardProps = Omit<BoardOptions, "onDoor" | "from" | "each"> & {
  trip: Trip;
  /** Wait: something is covering the board, and the kid would miss the trip. */
  hold: boolean;
  onDoor: (door: Door) => Promise<void>;
  /** The kid has watched the piece get to where the money is. */
  onSeen: () => Promise<void>;
  onFail: () => Promise<void>;
  onQuiet: (quiet: boolean) => Promise<void>;
  dom?: DOMProps;
};

export default function Board(p: BoardProps) {
  const host = useRef<HTMLDivElement>(null);
  const board = useRef<Mounted | null>(null);
  const latest = useRef(p);
  latest.current = p;
  const { trip, hold, farm, quiet } = p;
  const { to, landed } = trip;

  useEffect(() => {
    const { trip: first, onFail } = latest.current;
    try {
      board.current = mountBoard(host.current!, { ...latest.current, each: first.each, from: first.from, onDoor: (d) => void latest.current.onDoor(d) });
    } catch {
      onFail();
    }
    return () => {
      board.current?.destroy();
      board.current = null;
    };
    // A different goal, price or look is a different board. The parent gives it a new key.
  }, []);

  useEffect(() => {
    if (hold) return;
    board.current?.travel(to, landed).then((moved) => {
      if (moved) latest.current.onSeen();
    });
  }, [hold, to.done, to.end, landed.spend, landed.give, landed.vault]);
  useEffect(() => board.current?.setFarm(farm), [farm.trees, farm.flowers]);
  useEffect(() => board.current?.setQuiet(quiet), [quiet]);

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", userSelect: "none", WebkitUserSelect: "none" }}>
      <div ref={host} role="group" aria-label={`Game board for ${p.title}`} style={{ position: "absolute", inset: 0 }} />
      <button
        type="button"
        aria-label={quiet ? "Turn sound on" : "Turn sound off"}
        onClick={() => p.onQuiet(!quiet)}
        style={{ position: "absolute", left: 10, top: 10, width: 44, height: 44, borderRadius: 22, border: 0, background: "#FFFFFF", color: "#10214D", boxShadow: "0 3px 0 #10214D2e", cursor: "pointer", display: "grid", placeItems: "center" }}
      >
        <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500Z" />
          {quiet ? <path d="m16 9.500 5 5m0-5-5 5" /> : <path d="M15.500 9a4.200 4.200 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11" />}
        </svg>
      </button>
    </div>
  );
}
