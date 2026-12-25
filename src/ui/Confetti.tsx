import React, { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { useReducedMotion } from "./useReducedMotion";

/** One burst when it appears. Remount (change `key`) to play it again. */
export function Confetti({ count = 44 }: { count?: number }) {
  const t = useTheme();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  const fall = useRef(new Animated.Value(0)).current;
  const bits = useMemo(() => {
    const colors = [t.accent, t.gradient[1], "#F2B632", "#F0544F", "#4FB064", "#5AB6F0"];
    return Array.from({ length: count }, (_, i) => ({
      x: Math.random(),
      drift: (Math.random() - 0.5) * 120,
      delay: Math.random() * 0.3,
      spin: `${Math.round(Math.random() * 900 - 450)}deg`,
      w: 7 + Math.random() * 6,
      color: colors[i % colors.length],
      round: i % 3 === 0,
    }));
  }, [count, t]);

  useEffect(() => {
    if (!still) Animated.timing(fall, { toValue: 1, duration: 2600, easing: Easing.linear, useNativeDriver: Platform.OS !== "web" }).start();
  }, [fall, still]);

  if (still) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      {bits.map((b, i) => {
        const range = [b.delay, 1];
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              top: -20,
              left: b.x * width,
              width: b.w,
              height: b.round ? b.w : b.w * 1.7,
              borderRadius: b.round ? b.w : 2,
              backgroundColor: b.color,
              opacity: fall.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: fall.interpolate({ inputRange: range, outputRange: [0, height + 40], extrapolate: "clamp" }) },
                { translateX: fall.interpolate({ inputRange: range, outputRange: [0, b.drift], extrapolate: "clamp" }) },
                { rotate: fall.interpolate({ inputRange: range, outputRange: ["0deg", b.spin], extrapolate: "clamp" }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}
