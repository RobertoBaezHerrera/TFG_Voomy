import { useState } from "react";
import dayjs from "dayjs";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../types/navigation";
import { colors, radii, shadows, spacing, typography } from "../theme";
import { useAppContext } from "../store/useAppContext";
import { useAuthContext } from "../store/useAuthContext";
import { useTranslation } from "react-i18next";
import { alert } from "../utils/alert";
import Avatar from "../components/ui/Avatar";
import Button from "../components/ui/Button";
import Chip from "../components/ui/Chip";
import VehicleFormInline from "../components/VehicleFormInline";
import { useVehicles } from "../hooks/useVehicles";

export default function ProfileScreen() {
  const { currentUser, isGuest, trips, requests } = useAppContext();
  const { profile, signOut } = useAuthContext();
  const navigation = useNavigation();
  const { t, i18n } = useTranslation();
  const {
    vehicles,
    loading: vehiclesLoading,
    error: vehiclesError,
    empty: vehiclesEmpty,
    createVehicle,
    deleteVehicle,
  } = useVehicles();
  const [showVehicleForm, setShowVehicleForm] = useState(false);
  const profileDisplayName = profile?.display_name ?? currentUser?.displayName;
  const profileEmail = profile?.email ?? currentUser?.email;
  const profileVerified = profile?.verified ?? currentUser?.verified ?? false;
  const profileUniversityName =
    profile?.university_name ?? currentUser?.universityName;
  const profileCampusName = profile?.campus_name ?? currentUser?.campusName;

  // Keep the local completed-trip count only as fallback/demo data.
  const computedTrips = currentUser
    ? (() => {
        const now = dayjs();
        const completedTripIds = new Set(
          trips
            .filter(
              (trip) =>
                trip.status !== "cancelled" &&
                !dayjs(trip.endTime).add(15, "minute").isAfter(now),
            )
            .map((trip) => trip.id),
        );

        const drivenCompleted = trips.filter(
          (trip) =>
            trip.driverId === currentUser.id && completedTripIds.has(trip.id),
        ).length;
        const passengerCompleted = requests.filter(
          (request) =>
            request.requesterId === currentUser.id &&
            request.status === "accepted" &&
            completedTripIds.has(request.tripId),
        ).length;

        return drivenCompleted + passengerCompleted;
      })()
    : 0;
  const tripsCompletedLabel =
    !isGuest && profile
      ? "-"
      : String(currentUser?.tripsCompleted ?? computedTrips);
  const rating = profile?.rating ?? currentUser?.rating ?? 5.0;

  const handleLogout = () => {
    alert.confirm(
      t("profile.logoutConfirmTitle"),
      t("profile.logoutConfirmMessage"),
      async () => {
        try {
          await signOut();
        } catch (error) {
          alert.error(
            t("common.error"),
            error instanceof Error
              ? error.message
              : t("auth.errors.signOutFailed"),
          );
        }
      },
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header card con avatar + stats grid */}
      <View style={styles.headerCard}>
        {/* Verified badge (esquina superior derecha) */}
        {!isGuest && profileVerified && (
          <View style={styles.verifiedCorner}>
            <Ionicons
              name="shield-checkmark"
              size={18}
              color={colors.textOnPrimary}
            />
          </View>
        )}

        <View style={styles.avatarRing}>
          {isGuest ? (
            <View style={styles.guestAvatar}>
              <Ionicons name="person" size={36} color={colors.textOnPrimary} />
            </View>
          ) : (
            <Avatar name={profileDisplayName ?? "?"} size={84} />
          )}
        </View>
        <Text style={styles.name}>
          {isGuest
            ? t("profile.guestLabel")
            : (profileDisplayName ?? t("profile.userFallback"))}
        </Text>
        <Text style={styles.email}>
          {isGuest ? "—" : (profileEmail ?? "—")}
        </Text>

        {!isGuest && (
          <View style={styles.badgeWrapper}>
            <Chip
              label={
                profileVerified ? t("profile.verified") : t("profile.pending")
              }
              tone={profileVerified ? "success" : "warning"}
              icon={profileVerified ? "checkmark-circle" : "time-outline"}
            />
          </View>
        )}

        {/* Stats grid */}
        {!isGuest && (
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{tripsCompletedLabel}</Text>
              <Text style={styles.statLabel}>{t("profile.statsTrips")}</Text>
            </View>
            <View style={styles.statCard}>
              <View style={styles.statRatingRow}>
                <Ionicons name="star" size={18} color={colors.accent} />
                <Text style={styles.statValue}>{rating.toFixed(1)}</Text>
              </View>
              <Text style={styles.statLabel}>{t("profile.statsRating")}</Text>
            </View>
          </View>
        )}
      </View>

      {/* Universidad info como row tipo settings */}
      {profileUniversityName && (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>
            {t("profile.universitySection")}
          </Text>
          <Pressable
            style={({ pressed }) => [
              styles.settingsRow,
              pressed && styles.settingsRowPressed,
            ]}
            onPress={() => {
              const parent =
                navigation.getParent<
                  NativeStackNavigationProp<RootStackParamList>
                >();
              if (parent) {
                parent.navigate("UniversitySetup", { isEditing: true });
              }
            }}
            accessibilityRole="button"
          >
            <View style={styles.settingsIcon}>
              <Ionicons name="school" size={20} color={colors.primary} />
            </View>
            <View style={styles.settingsTextBlock}>
              <Text style={styles.settingsTitle} numberOfLines={1}>
                {profileUniversityName}
              </Text>
              {profileCampusName && (
                <Text style={styles.settingsSubtitle}>{profileCampusName}</Text>
              )}
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textMuted}
            />
          </Pressable>
        </View>
      )}

      {/* Mis vehículos */}
      {!isGuest && (
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionLabel}>
              {t("profile.vehiclesSection")}
            </Text>
            {!showVehicleForm && (
              <Pressable
                style={({ pressed }) => [
                  styles.addIconButton,
                  pressed && { opacity: 0.7 },
                ]}
                onPress={() => setShowVehicleForm(true)}
                accessibilityRole="button"
                accessibilityLabel={t("createTrip.vehicleAddNew")}
              >
                <Ionicons name="add" size={20} color={colors.primary} />
              </Pressable>
            )}
          </View>

          {vehiclesLoading && (
            <View style={styles.vehicleEmptyCard}>
              <Text style={styles.vehicleEmptyText}>
                {t("profile.vehiclesLoading")}
              </Text>
            </View>
          )}

          {vehiclesError && !vehiclesLoading && (
            <View style={styles.vehicleEmptyCard}>
              <Text style={styles.vehicleEmptyText}>
                {t("profile.vehiclesLoadError")}
              </Text>
            </View>
          )}

          {vehiclesEmpty && !showVehicleForm && !vehiclesError && (
            <View style={styles.vehicleEmptyCard}>
              <Text style={styles.vehicleEmptyText}>
                {t("editProfile.vehiclesEmpty")}
              </Text>
            </View>
          )}

          {vehicles.map((v) => (
            <View key={v.id} style={styles.vehicleRow}>
              <View style={styles.vehicleRowIcon}>
                <Ionicons name="car-sport" size={20} color={colors.primary} />
              </View>
              <View style={styles.vehicleRowInfo}>
                <Text style={styles.vehicleRowModel}>{v.model}</Text>
                {(v.color || v.plate) && (
                  <Text style={styles.vehicleRowSub}>
                    {[v.color, v.plate].filter(Boolean).join(" · ")}
                    {v.isEcoFriendly
                      ? `  ·  ${t("tripDetails.ecoFriendly")}`
                      : ""}
                  </Text>
                )}
              </View>
              <Pressable
                style={({ pressed }) => [
                  styles.vehicleDeleteBtn,
                  pressed && { opacity: 0.6 },
                ]}
                onPress={() => {
                  alert.confirm(
                    t("editProfile.vehicleDeleteTitle"),
                    t("editProfile.vehicleDeleteMessage", { model: v.model }),
                    async () => {
                      try {
                        await deleteVehicle(v.id);
                        alert.toast.success(t("profile.vehicleDeleted"));
                      } catch (error) {
                        alert.toast.error(
                          error instanceof Error
                            ? error.message
                            : t("profile.vehicleDeleteError"),
                        );
                      }
                    },
                  );
                }}
                accessibilityRole="button"
                accessibilityLabel={t("editProfile.vehicleDeleteTitle")}
              >
                <Ionicons
                  name="trash-outline"
                  size={18}
                  color={colors.errorText}
                />
              </Pressable>
            </View>
          ))}

          {showVehicleForm && (
            <View style={styles.vehicleFormCard}>
              <VehicleFormInline
                onCancel={() => setShowVehicleForm(false)}
                onSave={async (vehicle) => {
                  try {
                    await createVehicle(vehicle);
                    setShowVehicleForm(false);
                    alert.toast.success(t("createTrip.vehicleSaved"));
                  } catch (error) {
                    alert.toast.error(
                      error instanceof Error
                        ? error.message
                        : t("profile.vehicleCreateError"),
                    );
                  }
                }}
              />
            </View>
          )}
        </View>
      )}

      {isGuest && (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>
            {t("profile.vehiclesSection")}
          </Text>
          <View style={styles.vehicleGuestCard}>
            <View style={styles.vehicleGuestIcon}>
              <Ionicons name="lock-closed" size={20} color={colors.primary} />
            </View>
            <View style={styles.vehicleGuestTextBlock}>
              <Text style={styles.vehicleGuestTitle}>
                {t("profile.vehiclesGuestTitle")}
              </Text>
              <Text style={styles.vehicleGuestMessage}>
                {t("profile.vehiclesGuestMessage")}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Guest Banner */}
      {isGuest && (
        <View style={styles.guestBanner}>
          <Ionicons
            name="information-circle-outline"
            size={20}
            color={colors.primaryDark}
          />
          <View style={styles.guestBannerText}>
            <Text style={styles.guestBannerTitle}>
              {t("profile.guestBanner")}
            </Text>
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.guestBannerButton,
              pressed && { opacity: 0.8 },
            ]}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate("Login");
              }
            }}
            accessibilityRole="button"
          >
            <Text style={styles.guestBannerButtonText}>
              {t("profile.logIn")}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Configuración */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>{t("profile.configSection")}</Text>

        {/* Language toggle */}
        <View style={styles.settingsBlock}>
          <View style={styles.languageHeader}>
            <View style={styles.settingsIcon}>
              <Ionicons name="language" size={20} color={colors.primary} />
            </View>
            <Text style={styles.settingsTitle}>{t("profile.language")}</Text>
          </View>
          <View style={styles.languageRow}>
            <Pressable
              style={({ pressed }) => [
                styles.languageButton,
                i18n.language === "es" && styles.languageButtonActive,
                pressed && { opacity: 0.7 },
              ]}
              onPress={() => i18n.changeLanguage("es")}
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.languageButtonText,
                  i18n.language === "es" && styles.languageButtonTextActive,
                ]}
              >
                🇪🇸 Español
              </Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.languageButton,
                i18n.language === "en" && styles.languageButtonActive,
                pressed && { opacity: 0.7 },
              ]}
              onPress={() => i18n.changeLanguage("en")}
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.languageButtonText,
                  i18n.language === "en" && styles.languageButtonTextActive,
                ]}
              >
                🇬🇧 English
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Edit profile */}
        {!isGuest && (
          <Pressable
            style={({ pressed }) => [
              styles.settingsRow,
              pressed && styles.settingsRowPressed,
            ]}
            onPress={() => {
              const parent =
                navigation.getParent<
                  NativeStackNavigationProp<RootStackParamList>
                >();
              if (parent) parent.navigate("EditProfile");
            }}
            accessibilityRole="button"
          >
            <View style={styles.settingsIcon}>
              <Ionicons name="create" size={20} color={colors.primary} />
            </View>
            <Text style={styles.settingsTitle}>{t("profile.editButton")}</Text>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textMuted}
            />
          </Pressable>
        )}
      </View>

      {/* Cuenta */}
      {!isGuest && (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>{t("profile.accountSection")}</Text>
          <Button
            label={t("profile.logout")}
            icon="log-out-outline"
            onPress={handleLogout}
            variant="destructive"
            size="lg"
          />
        </View>
      )}

      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingBottom: spacing.xl,
  },
  headerCard: {
    marginHorizontal: spacing.screen,
    marginTop: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    position: "relative",
    ...shadows.e1,
  },
  verifiedCorner: {
    position: "absolute",
    top: spacing.md,
    right: spacing.md,
    width: 32,
    height: 32,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.e1,
  },
  avatarRing: {
    padding: 4,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
  },
  guestAvatar: {
    width: 84,
    height: 84,
    borderRadius: radii.full,
    backgroundColor: colors.textSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    ...typography.headlineMd,
    color: colors.text,
    marginTop: spacing.md,
  },
  email: {
    ...typography.bodyMd,
    color: colors.textSecondary,
    marginTop: 2,
  },
  badgeWrapper: {
    marginTop: spacing.md,
  },
  statsGrid: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.lg,
    width: "100%",
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    gap: 4,
  },
  statValue: {
    ...typography.headlineMd,
    color: colors.text,
    fontSize: 26,
  },
  statRatingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  statLabel: {
    ...typography.labelSm,
    color: colors.textSecondary,
    textTransform: "uppercase",
    fontWeight: "700",
  },
  section: {
    marginHorizontal: spacing.screen,
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  sectionLabel: {
    ...typography.labelMd,
    color: colors.textSecondary,
    marginLeft: spacing.sm,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  settingsBlock: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
    ...shadows.e1,
  },
  languageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  settingsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    ...shadows.e1,
  },
  settingsRowPressed: {
    backgroundColor: colors.primarySoft,
  },
  settingsIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  settingsTextBlock: {
    flex: 1,
  },
  settingsTitle: {
    ...typography.bodyLg,
    color: colors.text,
    fontWeight: "600",
    flex: 1,
  },
  settingsSubtitle: {
    ...typography.bodySm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  guestBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    padding: spacing.md,
    marginHorizontal: spacing.screen,
    marginTop: spacing.lg,
    borderRadius: radii.xl,
  },
  guestBannerText: {
    flex: 1,
  },
  guestBannerTitle: {
    ...typography.bodyMd,
    color: colors.primaryDark,
  },
  guestBannerButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.full,
  },
  guestBannerButtonText: {
    ...typography.labelMd,
    color: colors.textOnPrimary,
  },
  languageRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  languageButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    backgroundColor: colors.surfaceAlt,
    minHeight: 44,
    justifyContent: "center",
  },
  languageButtonActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
    borderWidth: 2,
  },
  languageButtonText: {
    ...typography.bodyMd,
    color: colors.textSecondary,
    fontWeight: "600",
  },
  languageButtonTextActive: {
    color: colors.primaryDark,
  },
  bottomSpacer: {
    height: spacing.lg,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginLeft: spacing.sm,
    marginRight: spacing.xs,
  },
  addIconButton: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  vehicleEmptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    ...shadows.e1,
  },
  vehicleEmptyText: {
    ...typography.bodyMd,
    color: colors.textMuted,
    textAlign: "center",
  },
  vehicleGuestCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    ...shadows.e1,
  },
  vehicleGuestIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  vehicleGuestTextBlock: {
    flex: 1,
    gap: 2,
  },
  vehicleGuestTitle: {
    ...typography.bodyLg,
    color: colors.text,
    fontWeight: "700",
  },
  vehicleGuestMessage: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  vehicleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...shadows.e1,
  },
  vehicleRowIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  vehicleRowInfo: {
    flex: 1,
  },
  vehicleRowModel: {
    ...typography.bodyLg,
    color: colors.text,
    fontWeight: "600",
  },
  vehicleRowSub: {
    ...typography.bodySm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  vehicleDeleteBtn: {
    padding: spacing.sm,
  },
  vehicleFormCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    ...shadows.e1,
  },
});
