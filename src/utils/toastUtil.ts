import Toast from "react-native-toast-message";

export function showToast({
  type = "info",
  text1,
  text2,
  position = "top",
  visibilityTime = 3000,
}: {
  type?: "success" | "error" | "info";
  text1: string;
  text2?: string;
  position?: "top" | "bottom";
  visibilityTime?: number;
}) {
  Toast.show({
    type,
    text1,
    text2,
    position,
    visibilityTime,
    autoHide: true,
    topOffset: 60,
    bottomOffset: 40,
  });
}
