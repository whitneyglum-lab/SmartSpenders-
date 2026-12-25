import React from "react";
import { ScrollView, View } from "react-native";
import { Txt } from "./Txt";

/** A scrolling screen, kept to a comfortable column on tablets and desktops. */
export function Page({ title, intro, action, children, width = 600 }: { title?: string; intro?: string; action?: React.ReactNode; children: React.ReactNode; width?: number }) {
  return (
    <ScrollView contentContainerStyle={{ alignItems: "center" }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={{ width: "100%", maxWidth: width, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 40, gap: 16 }}>
        {!!title && (
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Txt size="title">{title}</Txt>
              {!!intro && <Txt tone="muted">{intro}</Txt>}
            </View>
            {action}
          </View>
        )}
        {children}
      </View>
    </ScrollView>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Txt size="heading" accessibilityRole="header">
        {title}
      </Txt>
      {children}
    </View>
  );
}
