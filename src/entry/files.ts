import { Platform, Share } from "react-native";

/** Browsers can save a file. Phones use the share sheet instead. */
export async function shareBackup(text: string): Promise<void> {
  if (Platform.OS !== "web") {
    await Share.share({ message: text, title: "SmartSpenders backup" });
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `smartspenders-${new Date().toLocaleDateString("en-CA")}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Web only: asks for a file and reads it. Null if none was chosen. */
export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = async () => resolve((await input.files?.[0]?.text()) ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}
