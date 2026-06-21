import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../types/navigation";
import { colors, radii, spacing, typography } from "../theme";
import { useAppContext } from "../store/useAppContext";
import { useTranslation } from "react-i18next";
import { alert } from "../utils/alert";
import Button from "../components/ui/Button";

export default function GuestEntryScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, "GuestEntry">) {
  const [name, setName] = useState("");
  const { loginAsGuest } = useAppContext();
  const { t } = useTranslation();

  const handleGuestEntry = () => {
    if (!name.trim()) {
      alert.error(t("common.error"), t("guestEntry.validation.nameRequired"));
      return;
    }
    loginAsGuest(name.trim());
    alert.info(t("guestEntry.confirmTitle"), t("guestEntry.confirmMessage"));
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.inner}>
        <View style={styles.header}>
          <Text style={styles.brand}>{t("common.brand")}</Text>
          <Text style={styles.subtitle}>{t("guestEntry.subtitle")}</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>{t("guestEntry.nameLabel")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("guestEntry.namePlaceholder")}
            placeholderTextColor={colors.textMuted}
            autoCapitalize="words"
            value={name}
            onChangeText={setName}
          />

          <View style={styles.warningBox}>
            <Ionicons
              name="alert-circle-outline"
              size={20}
              color={colors.errorText}
              style={styles.warningIcon}
            />
            <Text style={styles.warningText}>{t("guestEntry.warning")}</Text>
          </View>
        </View>

        <View style={styles.actions}>
          <Button
            label={t("guestEntry.submit")}
            onPress={handleGuestEntry}
            variant="primary"
            size="lg"
          />
          <Button
            label={t("common.back")}
            onPress={() => navigation.goBack()}
            variant="ghost"
            size="md"
          />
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
  brand: {
    ...typography.display,
    color: colors.primary,
    letterSpacing: -1,
  },
  subtitle: {
    ...typography.bodyLg,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: "center",
  },
  form: {
    gap: spacing.sm,
    marginBottom: spacing.xl,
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
  warningBox: {
    flexDirection: "row",
    gap: spacing.sm,
    backgroundColor: colors.errorLight,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  warningIcon: {
    marginTop: 1,
  },
  warningText: {
    flex: 1,
    ...typography.bodySm,
    color: colors.errorText,
  },
  actions: {
    gap: spacing.sm,
  },
});
