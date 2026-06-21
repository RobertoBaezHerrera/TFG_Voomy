import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../types/navigation";
import { colors, radii, shadows, spacing, typography } from "../theme";
import { useAppContext } from "../store/useAppContext";
import { useAuthContext } from "../store/useAuthContext";
import { universities, University, Campus } from "../data/universities";
import { alert } from "../utils/alert";
import { useTranslation } from "react-i18next";
import Button from "../components/ui/Button";
import { updateCurrentUserUniversitySelection } from "../services/supabase/profiles";

type Props = NativeStackScreenProps<RootStackParamList, "UniversitySetup">;

export default function UniversitySetupScreen({ navigation, route }: Props) {
  const { setUserUniversity, currentUser } = useAppContext();
  const { authUser, session, refreshProfile } = useAuthContext();
  const isEditing = route.params?.isEditing === true;
  const { t } = useTranslation();
  const scrollViewRef = useRef<ScrollView>(null);
  const [saving, setSaving] = useState(false);

  // States variables
  const [selectedUniversity, setSelectedUniversity] =
    useState<University | null>(
      isEditing && currentUser?.universityId
        ? (universities.find((u) => u.id === currentUser.universityId) ?? null)
        : null,
    );
  const [selectedCampus, setSelectedCampus] = useState<Campus | null>(
    isEditing && currentUser?.campusId && selectedUniversity
      ? (selectedUniversity.campuses.find(
          (c) => c.id === currentUser.campusId,
        ) ?? null)
      : null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  // End of state variables

  // Scroll to bottom when a campus is selected so the confirm button is visible
  useEffect(() => {
    if (selectedCampus) {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }
  }, [selectedCampus]);

  const filteredUniversities = universities.filter((u) =>
    u.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const canConfirm = selectedUniversity !== null && selectedCampus !== null;

  // Handler for selecting a university in the list, not assign to user
  const handleSelectUniversity = (uni: University) => {
    if (selectedUniversity?.id === uni.id) return;
    setSelectedUniversity(uni);
    setSelectedCampus(null);
  };

  // Assign the selected university and campus to the user and navigate to the main screen
  const handleConfirm = async () => {
    if (!selectedUniversity || !selectedCampus) return;

    setSaving(true);
    try {
      if (session && authUser) {
        await updateCurrentUserUniversitySelection(
          selectedUniversity.id,
          selectedCampus.id,
        );
        await refreshProfile();
      } else {
        setUserUniversity(
          selectedUniversity.id,
          selectedUniversity.name,
          selectedCampus.id,
          selectedCampus.name,
        );
      }

      alert.toast.successSafeBottom(
        t("universitySetup.successToast", {
          university: selectedUniversity.name,
          campus: selectedCampus.name,
        }),
      );

      if (isEditing) {
        navigation.goBack();
      } else {
        navigation.reset({ index: 0, routes: [{ name: "MainTabs" }] });
      }
    } catch (error) {
      alert.error(
        t("common.error"),
        error instanceof Error
          ? error.message
          : t("auth.errors.profileUpdateFailed"),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView ref={scrollViewRef} contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerIconCircle}>
            <Ionicons name="school" size={28} color={colors.primary} />
          </View>
          <Text style={styles.title}>
            {isEditing
              ? t("universitySetup.changeTitle")
              : t("universitySetup.selectTitle")}
          </Text>
          <Text style={styles.subtitle}>
            {isEditing
              ? t("universitySetup.changeSubtitle")
              : t("universitySetup.selectSubtitle")}
          </Text>
        </View>

        {/* Search */}
        <View style={styles.searchWrapper}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder={t("universitySetup.searchPlaceholder")}
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* University list */}
        <Text style={styles.sectionLabel}>
          {t("universitySetup.universityLabel")}
        </Text>
        {filteredUniversities.map((uni) => {
          const isSelected = selectedUniversity?.id === uni.id;
          return (
            <Pressable
              key={uni.id}
              style={({ pressed }) => [
                styles.card,
                isSelected && styles.cardSelected,
                pressed && styles.cardPressed,
              ]}
              onPress={() => {
                handleSelectUniversity(uni);
                scrollViewRef.current?.scrollTo({
                  y: universities.indexOf(uni) * 80,
                  animated: true,
                });
              }}
              accessibilityRole="button"
            >
              <Text
                style={[styles.cardText, isSelected && styles.cardTextSelected]}
              >
                {uni.name}
              </Text>
              {isSelected && (
                <Ionicons
                  name="checkmark-circle"
                  size={22}
                  color={colors.primary}
                />
              )}
            </Pressable>
          );
        })}

        {filteredUniversities.length === 0 && (
          <Text style={styles.emptyText}>
            {t("universitySetup.emptySearch")}
          </Text>
        )}

        {/* Campus list */}
        {selectedUniversity && (
          <>
            <Text style={[styles.sectionLabel, styles.sectionLabelSpacing]}>
              {t("universitySetup.campusLabel")}
            </Text>
            {selectedUniversity.campuses.map((campus) => {
              const isSelected = selectedCampus?.id === campus.id;
              return (
                <Pressable
                  key={campus.id}
                  style={({ pressed }) => [
                    styles.card,
                    isSelected && styles.cardSelected,
                    pressed && styles.cardPressed,
                  ]}
                  onPress={() => setSelectedCampus(campus)}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.cardText,
                      isSelected && styles.cardTextSelected,
                    ]}
                  >
                    {campus.name}
                  </Text>
                  {isSelected && (
                    <Ionicons
                      name="checkmark-circle"
                      size={22}
                      color={colors.primary}
                    />
                  )}
                </Pressable>
              );
            })}
          </>
        )}

        {/* Confirm button */}
        <View style={styles.actionsWrapper}>
          <Button
            label={t("universitySetup.submit")}
            onPress={handleConfirm}
            variant="primary"
            size="lg"
            disabled={!canConfirm || saving}
          />

          {/* Back button (editing mode) */}
          {isEditing && (
            <Button
              label={t("universitySetup.backNoChanges")}
              onPress={() => navigation.goBack()}
              variant="ghost"
              size="md"
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.screen,
    paddingBottom: spacing.xxl,
  },
  header: {
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  headerIconCircle: {
    width: 64,
    height: 64,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  title: {
    ...typography.headlineMd,
    color: colors.text,
    textAlign: "center",
  },
  subtitle: {
    ...typography.bodyLg,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: spacing.xs,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 48,
    marginBottom: spacing.md,
  },
  searchInput: {
    flex: 1,
    ...typography.bodyLg,
    color: colors.text,
    outlineStyle: "none" as unknown as undefined,
  },
  sectionLabel: {
    ...typography.labelMd,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    textTransform: "uppercase",
  },
  sectionLabelSpacing: {
    marginTop: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    marginBottom: spacing.sm,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 56,
    ...shadows.e1,
  },
  cardSelected: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: colors.primarySoft,
  },
  cardPressed: {
    opacity: 0.75,
  },
  cardText: {
    ...typography.bodyLg,
    color: colors.text,
    flex: 1,
  },
  cardTextSelected: {
    color: colors.primaryDark,
    fontWeight: "600",
  },
  emptyText: {
    ...typography.bodyMd,
    color: colors.textMuted,
    textAlign: "center",
    paddingVertical: spacing.lg,
  },
  actionsWrapper: {
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
});
