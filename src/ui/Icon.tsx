import React from "react";
import Svg, { Path } from "react-native-svg";

const PATHS = {
  home: "M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5.5h4V20",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM12 12h.01",
  bolt: "M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z",
  mirror: "M12 15.5a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM12 15.5V21M8.5 21h7M9.5 9.5a2.5 2.5 0 0 1 2.5-2.5",
  lock: "M6 11h12v9.5H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11M12 14.8v2",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  close: "m6 6 12 12M18 6 6 18",
  back: "m14.5 5-7 7 7 7",
  next: "m9.5 5 7 7-7 7",
  check: "m5 12.5 4.5 4.5L19 7.5",
  erase: "M9 6h11v12H9l-5.5-6L9 6ZM12 9.5l5 5M17 9.5l-5 5",
  pencil: "M5 19l.8-3.8L16 5l3 3L8.8 18.2 5 19Z",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 24, color, strokeWidth = 2 }: { name: IconName; size?: number; color: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={PATHS[name]} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
