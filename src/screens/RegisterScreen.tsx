import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../types/navigation";
import { colors, radii, spacing, typography } from "../theme";
import { useAuthContext } from "../store/useAuthContext";
import { useTranslation } from "react-i18next";
import { alert } from "../utils/alert";
import Button from "../components/ui/Button";

type Props = NativeStackScreenProps<RootStackParamList, "Register">;

export default function RegisterScreen({ navigation, route }: Props) {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState(route.params?.email ?? "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const { authLoading, signUp } = useAuthContext();
  const { t } = useTranslation();

  const onRegister = async () => {
    const name = displayName.trim();
    const e = email.trim();
    if (!name || !e || !password || !confirmPassword) {
      alert.error(t("common.error"), t("register.validation.allFieldsRequired"));
      return;
    }
    if (password.length < 6) {
      alert.error(t("common.error"), t("register.validation.passwordMinLength"));
      return;
    }
    if (password !== confirmPassword) {
      alert.error(t("common.error"), t("register.validation.passwordsMismatch"));
      return;
    }

    try {
      await signUp({ email: e, password, displayName: name });
    } catch (error) {
      alert.error(
        t("common.error"),
        error instanceof Error ? error.message : t("auth.errors.signUpFailed"),
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.inner}>
        <View style={styles.header}>
          <Text style={styles.title}>{t("register.title")}</Text>
          <Text style={styles.subtitle}>{t("register.subtitle")}</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>{t("register.displayNameLabel")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("register.displayNamePlaceholder")}
            placeholderTextColor={colors.textMuted}
            value={displayName}
            onChangeText={setDisplayName}
          />

          <Text style={styles.label}>{t("register.emailLabel")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("register.emailPlaceholder")}
            placeholderTextColor={colors.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>{t("register.passwordLabel")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("register.passwordPlaceholder")}
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <Text style={styles.label}>{t("register.confirmPasswordLabel")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("register.confirmPasswordPlaceholder")}
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            value={confirmPassword}
            onChangeText={setConfirmPassword}
          />
        </View>

        <View style={styles.actions}>
          <Button
            label={t("register.submit")}
            onPress={onRegister}
            variant="primary"
            size="lg"
            disabled={authLoading}
          />

          <Pressable
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.secondaryButtonPressed,
            ]}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryButtonText}>
              {t("register.hasAccount")}{" "}
              <Text style={styles.linkText}>{t("register.logIn")}</Text>
            </Text>
          </Pressable>
        </View>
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
    alignItems: "center",
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.headlineMd,
    color: colors.text,
  },
  subtitle: {
    ...typography.bodyLg,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: "center",
  },
  form: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  label: {
    ...typography.labelMd,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 52,
    ...typography.bodyLg,
    color: colors.text,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  secondaryButton: {
    alignItems: "center",
    paddingVertical: spacing.sm,
  },
  secondaryButtonPressed: {
    opacity: 0.7,
  },
  secondaryButtonText: {
    ...typography.bodyMd,
    color: colors.textSecondary,
  },
  linkText: {
    ...typography.bodyMd,
    color: colors.primary,
    fontWeight: "600",
  },
});
