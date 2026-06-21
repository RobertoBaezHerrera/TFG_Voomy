import { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../types/navigation";
import { colors, radii, spacing, typography } from "../theme";
import { useAppContext } from "../store/useAppContext";
import { useAuthContext } from "../store/useAuthContext";
import { updateProfile as updateSupabaseProfile } from "../services/supabase/profiles";
import { useTranslation } from "react-i18next";
import { alert } from "../utils/alert";
import { MUSIC_PRESETS, TRAVEL_PRESETS } from "../constants/preferences";
import Button from "../components/ui/Button";

type Props = NativeStackScreenProps<RootStackParamList, "EditProfile">;

export default function EditProfileScreen({ navigation }: Props) {
  const { currentUser, isGuest, updateProfile } = useAppContext();
  const { profile, session, refreshProfile } = useAuthContext();
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);

  const initialProfile = useMemo(
    () => ({
      displayName: profile?.display_name ?? currentUser?.displayName ?? "",
      bio: profile?.bio ?? currentUser?.bio ?? "",
      musicPreferences:
        profile?.music_preferences ?? currentUser?.musicPreferences ?? [],
      travelPreferences:
        profile?.travel_preferences ?? currentUser?.travelPreferences ?? [],
    }),
    [currentUser, profile],
  );

  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [bio, setBio] = useState(initialProfile.bio);
  const [musicPrefs, setMusicPrefs] = useState<string[]>(
    initialProfile.musicPreferences,
  );
  const [travelPrefs, setTravelPrefs] = useState<string[]>(
    initialProfile.travelPreferences,
  );

  const toggle = (
    list: string[],
    setList: (l: string[]) => void,
    value: string,
  ) => {
    setList(
      list.includes(value) ? list.filter((v) => v !== value) : [...list, value],
    );
  };

  const handleSave = async () => {
    if (!displayName.trim()) {
      alert.toast.error(t("editProfile.validation.displayNameRequired"));
      return;
    }

    const localFields = {
      displayName: displayName.trim(),
      bio: bio.trim() || undefined,
      musicPreferences: musicPrefs,
      travelPreferences: travelPrefs,
    };

    if (isGuest || !session) {
      updateProfile(localFields);
      alert.toast.success(t("profile.editSaved"));
      navigation.goBack();
      return;
    }

    if (!profile) {
      alert.toast.error(t("auth.errors.profileUpdateFailed"));
      return;
    }

    setSaving(true);
    try {
      await updateSupabaseProfile(profile.id, {
        display_name: localFields.displayName,
        bio: bio.trim() || null,
        music_preferences: musicPrefs,
        travel_preferences: travelPrefs,
      });
      await refreshProfile();
      alert.toast.success(t("profile.editSaved"));
      navigation.goBack();
    } catch (error) {
      alert.toast.error(
        error instanceof Error
          ? error.message
          : t("auth.errors.profileUpdateFailed"),
      );
    } finally {
      setSaving(false);
    }
  };

  const renderChip = (
    active: boolean,
    label: string,
    onPress: () => void,
    key: string,
  ) => (
    <Pressable
      key={key}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && { opacity: 0.7 },
      ]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <Pressable
          style={({ pressed }) => [styles.topBtn, pressed && { opacity: 0.6 }]}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
        >
          <Text style={styles.topBtnText}>{t("editProfile.cancel")}</Text>
        </Pressable>
        <Text style={styles.title}>{t("editProfile.title")}</Text>
        <Pressable
          style={({ pressed }) => [styles.topBtn, pressed && { opacity: 0.6 }]}
          onPress={handleSave}
          accessibilityRole="button"
          disabled={saving}
        >
          <Text style={[styles.topBtnText, styles.saveText]}>
            {t("editProfile.save")}
          </Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.field}>
          <Text style={styles.label}>
            {t("editProfile.fields.displayName")}
          </Text>
          <TextInput
            style={styles.input}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder={t("editProfile.fields.displayNamePlaceholder")}
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>{t("editProfile.fields.bio")}</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            value={bio}
            onChangeText={setBio}
            placeholder={t("editProfile.fields.bioPlaceholder")}
            placeholderTextColor={colors.textMuted}
            multiline
            numberOfLines={3}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>{t("editProfile.fields.musicPrefs")}</Text>
          <View style={styles.chipsRow}>
            {MUSIC_PRESETS.map((id) =>
              renderChip(
                musicPrefs.includes(id),
                t(`preferences.music.${id}` as const),
                () => toggle(musicPrefs, setMusicPrefs, id),
                `music-${id}`,
              ),
            )}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>
            {t("editProfile.fields.travelPrefs")}
          </Text>
          <View style={styles.chipsRow}>
            {TRAVEL_PRESETS.map((id) =>
              renderChip(
                travelPrefs.includes(id),
                t(`preferences.travel.${id}` as const),
                () => toggle(travelPrefs, setTravelPrefs, id),
                `travel-${id}`,
              ),
            )}
          </View>
        </View>

        <Button
          label={t("editProfile.save")}
          onPress={handleSave}
          variant="primary"
          size="lg"
          loading={saving}
          style={styles.saveBtn}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  topBtn: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    minWidth: 64,
  },
  topBtnText: {
    ...typography.bodyMd,
    color: colors.textSecondary,
  },
  saveText: {
    color: colors.primary,
    fontWeight: "700",
    textAlign: "right",
  },
  title: {
    ...typography.headlineSm,
    color: colors.text,
  },
  content: {
    padding: spacing.screen,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  field: {
    gap: spacing.sm,
  },
  label: {
    ...typography.labelMd,
    color: colors.textSecondary,
    textTransform: "uppercase",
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
  multiline: {
    minHeight: 96,
    textAlignVertical: "top",
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    ...typography.labelMd,
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.textOnPrimary,
  },
  saveBtn: {
    marginTop: spacing.md,
  },
});
