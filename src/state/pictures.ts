import AsyncStorage from "@react-native-async-storage/async-storage";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as Picker from "expo-image-picker";
import { createPhotos } from "./photos";

export const photos = createPhotos(AsyncStorage);

/** Big enough to see a tidy room, small enough that a week of them fits on any device. */
const WIDTH = 640;

/** Opens the camera or the photo library. Gives back a small JPEG as a data: address, or null if they changed their mind. */
export async function takePicture(from: "camera" | "library"): Promise<string | null> {
  const options: Picker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.7, exif: false };
  if (from === "camera" && !(await Picker.requestCameraPermissionsAsync()).granted) {
    throw new Error("The camera is turned off for SmartSpenders. A grown-up can turn it on in Settings, or you can choose a photo.");
  }
  const picked = from === "camera" ? await Picker.launchCameraAsync(options) : await Picker.launchImageLibraryAsync(options);
  if (picked.canceled) return null;
  const { uri, width } = picked.assets[0];
  const context = ImageManipulator.manipulate(uri);
  // Saving a fresh copy also drops where and when the picture was taken.
  const image = await (width > WIDTH ? context.resize({ width: WIDTH }) : context).renderAsync();
  const { base64 } = await image.saveAsync({ base64: true, compress: 0.6, format: SaveFormat.JPEG });
  return base64 ? `data:image/jpeg;base64,${base64}` : null;
}
