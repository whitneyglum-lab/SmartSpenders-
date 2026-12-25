import React from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeContext";
import { Button, IconButton } from "./Button";
import { ToastHost } from "./ToastHost";
import { Txt } from "./Txt";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
};

/** Slides up from the bottom on phones, sits centered on wide screens. */
export function Sheet({ open, onClose, title, children }: Props) {
  const t = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= 700;
  return (
    <Modal visible={open} transparent animationType={wide ? "fade" : "slide"} onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: wide ? "center" : "flex-end", alignItems: "center" }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(10,12,18,0.6)" }]} tabIndex={-1} />
        <View
          accessibilityViewIsModal
          style={{
            width: "100%",
            maxWidth: 520,
            maxHeight: height * 0.92,
            backgroundColor: t.background,
            borderWidth: 1,
            borderBottomWidth: wide ? 1 : 0,
            borderColor: t.border,
            borderTopLeftRadius: t.radius + 6,
            borderTopRightRadius: t.radius + 6,
            borderBottomLeftRadius: wide ? t.radius + 6 : 0,
            borderBottomRightRadius: wide ? t.radius + 6 : 0,
            overflow: "hidden",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 22, paddingRight: 12, paddingTop: 14, paddingBottom: 6, gap: 8 }}>
            <Txt size="heading" accessibilityRole="header" style={{ flex: 1, fontSize: 20, lineHeight: 26 }}>
              {title}
            </Txt>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 6, paddingBottom: 24 + insets.bottom, gap: 16 }}>
            {children}
          </ScrollView>
        </View>
        {/* A sheet covers the screen's own messages, so it shows them itself. */}
        <ToastHost />
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Confirm({ open, onClose, title, body, yes, onYes }: { open: boolean; onClose: () => void; title: string; body: string; yes: string; onYes: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <Txt>{body}</Txt>
      <View style={{ gap: 10 }}>
        <Button
          kind="danger"
          label={yes}
          onPress={() => {
            onClose();
            onYes();
          }}
        />
        <Button kind="secondary" label="Keep things as they are" onPress={onClose} />
      </View>
    </Sheet>
  );
}
