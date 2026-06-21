import { Platform, Alert } from "react-native";
import Toast from "react-native-toast-message";
import i18n from "../i18n";

// Solo importa Swal si estamos en web
let Swal: any;
if (typeof window !== "undefined" && Platform.OS === "web") {
  // Web-only lazy load; importing SweetAlert at module load can break native.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Swal = require("sweetalert2").default;
}

export type AlertType = "success" | "error" | "warning" | "info";

/**
 * Alerta simple cross-platform
 */
function showSimpleAlert(title: string, message: string, type: AlertType = "info") {
  if (Platform.OS === "web" && Swal) {
    Swal.fire(title, message, type);
  } else {
    Alert.alert(title, message);
  }
}

/**
 * Alerta con confirmación (Sí/No)
 */
function showConfirmAlert(
  title: string,
  message: string,
  onConfirm: () => void,
  onCancel?: () => void
) {
  if (Platform.OS === "web" && Swal) {
    Swal.fire({
      title,
      text: message,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: i18n.t('common.accept'),
      cancelButtonText: i18n.t('common.cancel'),
    }).then((result: any) => {
      if (result.isConfirmed) {
        onConfirm();
      } else if (onCancel && result.isDismissed) {
        onCancel();
      }
    });
  } else {
    Alert.alert(title, message, [
      { text: i18n.t('common.cancel'), style: "cancel", onPress: onCancel },
      { text: i18n.t('common.accept'), onPress: onConfirm },
    ]);
  }
}

/**
 * Sistema unificado de alertas y notificaciones
 */
export const alert = {
  // Alertas modales (bloquean UI)
  success: (title: string, message: string) =>
    showSimpleAlert(title, message, "success"),

  error: (title: string, message: string) =>
    showSimpleAlert(title, message, "error"),

  warning: (title: string, message: string) =>
    showSimpleAlert(title, message, "warning"),

  info: (title: string, message: string) =>
    showSimpleAlert(title, message, "info"),

  confirm: (title: string, message: string, onConfirm: () => void, onCancel?: () => void) =>
    showConfirmAlert(title, message, onConfirm, onCancel),

  // Toasts (no bloquean UI, se ocultan automáticamente)
  toast: {
    success: (message: string, duration?: number) => {
      Toast.show({
        type: "success",
        text1: message,
        visibilityTime: duration || 3000,
        position: "top",
      });
    },

    successSafeBottom: (message: string, duration?: number) => {
      Toast.show({
        type: "success",
        text1: message,
        visibilityTime: duration || 3000,
        position: "bottom",
        bottomOffset: 100,
      });
    },


    error: (message: string, duration?: number) => {
      Toast.show({
        type: "error",
        text1: message,
        visibilityTime: duration || 3000,
        position: "top",
      });
    },

    warning: (message: string, duration?: number) => {
      Toast.show({
        type: "info",
        text1: message,
        visibilityTime: duration || 3000,
        position: "top",
      });
    },

    info: (message: string, duration?: number) => {
      Toast.show({
        type: "info",
        text1: message,
        visibilityTime: duration || 3000,
        position: "top",
      });
    },
  },
};
