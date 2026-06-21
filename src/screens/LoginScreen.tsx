import { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  Animated,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../types/navigation";
import { colors, radii, spacing, typography } from "../theme";
import { useAuthContext } from "../store/useAuthContext";
import { useAppContext } from "../store/useAppContext";
import { OAuthCancelledError } from "../services/supabase/auth";
import { useTranslation } from "react-i18next";
import i18n from "../i18n";
import { alert } from "../utils/alert";
import Button from "../components/ui/Button";

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

export default function LoginScreen({ navigation }: Props) {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const { authLoading, signIn, signInWithGoogle } = useAuthContext();
  const { isGuest } = useAppContext();
  const { t } = useTranslation();

  const isEmpty = !email.trim() || !password.trim();
  const hasErrors = !!emailError || !!passwordError;
  const disabled = authLoading || isEmpty || hasErrors;

  // Fade-in suave al cargar la pantalla.
  const fadeAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 380,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim]);

  const handleSubmit = async () => {
    if (isEmpty) {
      alert.error(t("common.error"), t("login.validation.fieldsRequired"));
      return;
    } else if (hasErrors) {
      alert.error(t("common.error"), t("login.validation.formErrors"));
      return;
    }

    try {
      await signIn(email, password);
    } catch (error) {
      alert.toast.error(
        error instanceof Error ? error.message : t("auth.errors.signInFailed"),
      );
    }
  };

  const handleGoogleLogin = async () => {
    if (authLoading) return;

    try {
      await signInWithGoogle();
    } catch (error) {
      if (error instanceof OAuthCancelledError) {
        alert.toast.info(t("auth.oauth.cancelled"));
        return;
      }

      alert.toast.error(
        error instanceof Error ? error.message : t("auth.oauth.failed"),
      );
    }
  };

  const animatedStyle = {
    opacity: fadeAnim,
    transform: [
      {
        translateY: fadeAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [12, 0],
        }),
      },
    ],
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.inner}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={animatedStyle}>
          {/* Brand + bienvenida */}
          <View style={styles.header}>
            <Text style={styles.brand}>{t("common.brand")}</Text>
            <Text style={styles.headline}>{t("login.title")}</Text>
            <Text style={styles.subtitle}>{t("authMethod.subtitle")}</Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            <Text style={styles.label}>{t("login.emailLabel")}</Text>
            <View
              style={[
                styles.inputWrapper,
                emailError && styles.inputWrapperError,
              ]}
            >
              <Ionicons
                name="mail-outline"
                size={20}
                color={colors.textMuted}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder={t("login.emailPlaceholder")}
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  const e = validateEmail(text);
                  setEmailError(e || "");
                }}
              />
            </View>
            {emailError ? (
              <View style={styles.errorRow}>
                <Ionicons
                  name="alert-circle"
                  size={14}
                  color={colors.errorText}
                />
                <Text style={styles.inputErrorText}>{emailError}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>{t("login.passwordLabel")}</Text>
            <View
              style={[
                styles.inputWrapper,
                passwordError && styles.inputWrapperError,
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={20}
                color={colors.textMuted}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder={t("login.passwordPlaceholder")}
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  const e = validatePassword(text);
                  setPasswordError(e || "");
                }}
              />
            </View>
            {passwordError ? (
              <View style={styles.errorRow}>
                <Ionicons
                  name="alert-circle"
                  size={14}
                  color={colors.errorText}
                />
                <Text style={styles.inputErrorText}>{passwordError}</Text>
              </View>
            ) : null}
          </View>

          {/* CTA primario */}
          <Button
            label={authLoading ? t("login.submitting") : t("login.submit")}
            onPress={handleSubmit}
            variant="primary"
            size="lg"
            disabled={disabled}
            loading={authLoading}
            style={styles.submitButton}
          />

          {/* Link a Register */}
          <Pressable
            style={({ pressed }) => [
              styles.linkRow,
              pressed && styles.linkRowPressed,
            ]}
            onPress={() => navigation.navigate("Register", {})}
            accessibilityRole="button"
          >
            <Text style={styles.linkRowText}>
              {t("login.noAccount")}{" "}
              <Text style={styles.linkText}>{t("login.register")}</Text>
            </Text>
          </Pressable>

          {/* Separator */}
          <View style={styles.separator}>
            <View style={styles.separatorLine} />
            <Text style={styles.separatorText}>
              {t("login.orContinueWith")}
            </Text>
            <View style={styles.separatorLine} />
          </View>

          {/* Acciones alternativas */}
          <View style={styles.altActions}>
            <Pressable
              style={({ pressed }) => [
                styles.altButton,
                pressed && styles.altButtonPressed,
              ]}
              onPress={handleGoogleLogin}
              accessibilityRole="button"
              accessibilityState={{ disabled: authLoading }}
              disabled={authLoading}
            >
              <Image
                source={require("../../assets/icono_google.png")}
                style={styles.googleIcon}
              />
              <Text style={styles.altButtonText}>
                {t("googleLogin.submit")}
              </Text>
            </Pressable>

            {!isGuest && (
              <Pressable
                style={({ pressed }) => [
                  styles.altButton,
                  styles.altButtonGuest,
                  pressed && styles.altButtonPressed,
                ]}
                onPress={() => navigation.navigate("GuestEntry")}
                accessibilityRole="button"
              >
                <Ionicons
                  name="person-outline"
                  size={20}
                  color={colors.textSecondary}
                />
                <Text style={styles.altButtonText}>
                  {t("authMethod.guestTitle")}
                </Text>
              </Pressable>
            )}
          </View>

          {/* Back hacia onboarding */}
          <Button
            label={t("common.back")}
            onPress={() => navigation.goBack()}
            variant="ghost"
            size="md"
            style={styles.backButton}
          />
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  inner: {
    flexGrow: 1,
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.xl,
    justifyContent: "center",
  },
  header: {
    alignItems: "flex-start",
    marginBottom: spacing.xl,
  },
  brand: {
    ...typography.display,
    color: colors.primary,
    letterSpacing: -1,
    marginBottom: spacing.md,
  },
  headline: {
    ...typography.headlineMd,
    color: colors.text,
  },
  subtitle: {
    ...typography.bodyMd,
    color: colors.textSecondary,
    marginTop: 4,
  },
  form: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  label: {
    ...typography.labelMd,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textTransform: "uppercase",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: "transparent",
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    minHeight: 52,
  },
  inputWrapperError: {
    borderColor: colors.error,
    borderWidth: 2,
    backgroundColor: colors.surface,
  },
  inputIcon: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    ...typography.bodyLg,
    color: colors.text,
    outlineStyle: "none" as unknown as undefined,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  inputErrorText: {
    ...typography.bodySm,
    color: colors.errorText,
  },
  submitButton: {
    marginTop: spacing.md,
  },
  linkRow: {
    alignItems: "center",
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
  },
  linkRowPressed: {
    opacity: 0.65,
  },
  linkRowText: {
    ...typography.bodyMd,
    color: colors.textSecondary,
  },
  linkText: {
    color: colors.primary,
    fontWeight: "600",
  },
  separator: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginVertical: spacing.md,
  },
  separatorLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  separatorText: {
    ...typography.labelSm,
    color: colors.textMuted,
    textTransform: "uppercase",
  },
  altActions: {
    gap: spacing.sm,
  },
  altButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: 52,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
  },
  altButtonGuest: {
    backgroundColor: colors.surfaceAlt,
  },
  altButtonPressed: {
    opacity: 0.75,
    backgroundColor: colors.primarySoft,
  },
  altButtonText: {
    ...typography.button,
    color: colors.text,
  },
  googleIcon: {
    width: 20,
    height: 20,
  },
  backButton: {
    marginTop: spacing.lg,
  },
});

function validateEmail(email: string): string | null {
  if (!email.trim()) {
    return i18n.t("login.validation.emailEmpty");
  }
  if ((email.split("@").at(0)?.trim()?.length ?? 0) < 1) {
    return i18n.t("login.validation.emailBegin");
  }
  if (!email.includes("@") || !email.endsWith(".es")) {
    return i18n.t("login.validation.emailInvalid");
  }
  if (email.includes(" ")) {
    return i18n.t("login.validation.emailSpaces");
  }
  if (email.length > 254) {
    return i18n.t("login.validation.emailTooLong");
  }
  return null;
}

function validatePassword(password: string): string | null {
  if (!password.trim()) {
    return i18n.t("login.validation.passwordEmpty");
  }
  if (password.trim().length < 6) {
    return i18n.t("login.validation.passwordMinLength");
  }
  if (password.includes(" ")) {
    return i18n.t("login.validation.passwordSpaces");
  }
  if (password.length > 128) {
    return i18n.t("login.validation.passwordTooLong");
  }
  return null;
}
