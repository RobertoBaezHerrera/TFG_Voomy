import React, { useState, useCallback, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import dayjs from "dayjs";
import { colors, radii, shadows, spacing, typography } from "../theme";
import TripCard from "../components/TripCard";
import SearchCard, { SearchCardParams } from "../components/SearchCard";
import EmptyState from "../components/EmptyState";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { MainTabParamList, RootStackParamList } from "../types/navigation";
import { useAppContext } from "../store/useAppContext";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import { isRecurringTrip } from "../utils/recurring";
import { useCampusTrips } from "../hooks/useTrips";
import { getNextRequestableTripOccurrence } from "../utils/tripAvailability";

const HERO_IMAGE = require("../../assets/banner_homescreen_no_logo.png");

type HomeScreenProps = BottomTabScreenProps<MainTabParamList, "Home">;
type RootStackNavigation = NativeStackNavigationProp<RootStackParamList>;

/* trips (todos)
      ↓ universidad
   universityTrips
      ↓ SearchCard (fecha + origen/destino)
   searched
      ↓ chips activos (AND)
   finalTrips
      ↓ ordenar por fecha
   → renderizado */

// Home screen component;  Param Rename: Navigation between tabs as tabNavigation, and stack navigation as navigation
function HomeScreen(_props: HomeScreenProps) {
  const { trips, currentUser, isGuest } = useAppContext();
  const campusTripsQuery = useCampusTrips();
  const navigation = useNavigation<RootStackNavigation>();
  const [activeFilters, setActiveFilters] = useState<string[]>(["All"]);
  const [searchParams, setSearchParams] = useState<SearchCardParams>({
    date: null,
    origin: "",
    destination: "",
  });
  const { t } = useTranslation();
  const scrollRef = useRef<ScrollView>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [now, setNow] = useState(() => dayjs());

  useEffect(() => {
    const intervalId = setInterval(() => setNow(dayjs()), 30000);
    return () => clearInterval(intervalId);
  }, []);

  // !! is only used to convert a value to boolean
  const hasUniversity = !!currentUser?.universityId;
  const hasCampus = !!currentUser?.campusId;
  const realTripsEnabled = !isGuest && campusTripsQuery.enabled;
  const sourceTrips = realTripsEnabled ? campusTripsQuery.trips : trips;

  const handleSearch = useCallback((params: SearchCardParams) => {
    setSearchParams(params);
  }, []);

  // Filter: solo viajes activos, no pasados y con plazas libres
  const upcomingTrips = sourceTrips.filter((trip) => {
    if (trip.status !== "active" || trip.seatsAvailable <= 0) return false;
    return !!getNextRequestableTripOccurrence(trip, now);
  });

  // Filter trips by user's university
  const universityTrips = hasUniversity
    ? upcomingTrips.filter((t) => t.universityId === currentUser?.universityId)
    : upcomingTrips;

  // Filter by SearchCard params (date + origin/destination text)
  const searched = universityTrips.filter((trip) => {
    if (searchParams.date) {
      const nextOccurrence = getNextRequestableTripOccurrence(trip, now);
      const tripDay = dayjs(
        nextOccurrence?.toDate() ?? trip.departureTime,
      ).format("YYYY-MM-DD");
      const searchDay = dayjs(searchParams.date).format("YYYY-MM-DD");
      if (tripDay !== searchDay) return false;
    }
    if (searchParams.origin) {
      if (
        !trip.origin.toLowerCase().includes(searchParams.origin.toLowerCase())
      )
        return false;
    }
    if (searchParams.destination) {
      if (
        !trip.destination
          .toLowerCase()
          .includes(searchParams.destination.toLowerCase())
      )
        return false;
    }
    return true;
  });

  // Apply chip filters
  const finalTrips = searched
    .filter((t) => {
      if (activeFilters.includes("All")) return true;
      if (activeFilters.includes("music") && !t.preferences.music) return false;
      if (activeFilters.includes("pets") && !t.preferences.pets) return false;
      if (activeFilters.includes("recurring") && !isRecurringTrip(t))
        return false;
      if (activeFilters.includes("smoking") && !t.preferences.smoking)
        return false;
      return true;
    })
    .sort((a, b) => {
      const aDate =
        getNextRequestableTripOccurrence(a, now)?.toDate() ??
        new Date(a.departureTime);
      const bDate =
        getNextRequestableTripOccurrence(b, now)?.toDate() ??
        new Date(b.departureTime);
      return aDate.getTime() - bDate.getTime();
    });

  // Split into campus trips (recommended) and other university trips
  const campusTrips = hasUniversity
    ? finalTrips.filter((t) => t.campusId === currentUser?.campusId)
    : [];
  const otherTrips = hasUniversity
    ? finalTrips.filter((t) => t.campusId !== currentUser?.campusId)
    : finalTrips;

  const filters: {
    id: string;
    name: string;
    icon: keyof typeof Ionicons.glyphMap;
  }[] = [
    { id: "All", name: t("home.filterAll"), icon: "apps-outline" },
    {
      id: "recurring",
      name: t("home.filterRecurring"),
      icon: "repeat-outline",
    },
    { id: "music", name: t("home.filterMusic"), icon: "musical-notes-outline" },
    { id: "pets", name: t("home.filterPets"), icon: "paw-outline" },
    { id: "smoking", name: t("home.filterSmoking"), icon: "flame-outline" },
  ];

  const toggleFilter = (id: string) => {
    setActiveFilters((prev) => {
      if (id === "All" || prev.includes("All")) return [id];
      const next = prev.includes(id)
        ? prev.filter((f) => f !== id)
        : [...prev, id];
      return next.length === 0 ? ["All"] : next;
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* Main content */}
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        scrollEventThrottle={16}
        onScroll={(e) => setShowScrollTop(e.nativeEvent.contentOffset.y > 200)}
      >
        {/* Hero gradient banner */}
        <View style={styles.heroContainer}>
          <LinearGradient
            colors={[colors.primaryDark, colors.primary, "#0EA371"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            {Platform.OS !== "web" && (
              <Image
                source={HERO_IMAGE}
                resizeMode="stretch"
                style={styles.heroImage}
                accessibilityIgnoresInvertColors
              />
            )}

            {/* University chip o banner DENTRO del hero */}
            {hasUniversity ? (
              <Pressable
                style={({ pressed }) => [
                  styles.universityChip,
                  pressed && { opacity: 0.85 },
                ]}
                onPress={() =>
                  navigation.navigate("UniversitySetup", { isEditing: true })
                }
                accessibilityRole="button"
              >
                <Ionicons
                  name="location"
                  size={14}
                  color={colors.textOnPrimary}
                />
                <Text style={styles.universityChipText} numberOfLines={1}>
                  {currentUser?.universityName} · {currentUser?.campusName}
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={14}
                  color={colors.textOnPrimary}
                />
              </Pressable>
            ) : (
              <Pressable
                style={({ pressed }) => [
                  styles.noUniversityBanner,
                  pressed && { opacity: 0.9 },
                ]}
                onPress={() =>
                  navigation.navigate("UniversitySetup", { isEditing: true })
                }
                accessibilityRole="button"
              >
                <Ionicons
                  name="warning-outline"
                  size={16}
                  color={colors.textOnPrimary}
                />
                <Text style={styles.noUniversityText} numberOfLines={1}>
                  {t("home.universityBanner")}
                </Text>
              </Pressable>
            )}

            <View style={styles.heroTextBlock}>
              <Text style={styles.heroTitle}>{t("home.heroTitle")}</Text>
              <Text style={styles.heroSubtitle}>
                {t("home.greeting", {
                  name: currentUser?.displayName ?? t("home.greetingDefault"),
                })}
              </Text>
            </View>
          </LinearGradient>
        </View>

        {/* Search card flotando sobre el hero */}
        <View style={styles.searchCardWrapper}>
          <SearchCard
            campusName={currentUser?.campusName ?? t("home.campusFallback")}
            onSearch={handleSearch}
            onChangeCampus={() =>
              navigation.navigate("UniversitySetup", { isEditing: true })
            }
          />
        </View>

        {/* Filter chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filtersContainer}
          contentContainerStyle={styles.filtersContent}
        >
          {filters.map((filter) => {
            const active = activeFilters.includes(filter.id);
            return (
              <Pressable
                key={filter.id}
                style={({ pressed }) => [
                  styles.chip,
                  active && styles.chipActive,
                  pressed && styles.chipPressed,
                ]}
                onPress={() => toggleFilter(filter.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Ionicons
                  name={filter.icon}
                  size={14}
                  color={active ? colors.textOnPrimary : colors.textSecondary}
                />
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {filter.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.tripsSection}>
          {!hasCampus ? (
            <EmptyState
              icon="🎓"
              title={t("home.emptyState.noCampus.title")}
              description={t("home.emptyState.noCampus.description")}
              ctaLabel={t("home.emptyState.noCampus.cta")}
              onPressCta={() =>
                navigation.navigate("UniversitySetup", { isEditing: true })
              }
            />
          ) : realTripsEnabled && campusTripsQuery.loading ? (
            <View style={styles.stateBlock}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.stateText}>{t("home.loadingTrips")}</Text>
            </View>
          ) : realTripsEnabled && campusTripsQuery.error ? (
            <EmptyState
              icon="!"
              title={t("home.emptyState.loadError.title")}
              description={t("home.emptyState.loadError.description")}
            />
          ) : campusTrips.length === 0 && otherTrips.length === 0 ? (
            <EmptyState
              icon="🚗"
              title={t("home.emptyState.noTrips.title")}
              description={t("home.emptyState.noTrips.description")}
            />
          ) : (
            <>
              {campusTrips.length > 0 && (
                <>
                  <Text style={styles.sectionTitle}>
                    {t("home.recommendedSection")}
                  </Text>
                  {campusTrips.map((trip) => (
                    <TripCard
                      key={trip.id}
                      trip={trip}
                      onPress={() =>
                        navigation.navigate("TripDetails", { tripId: trip.id })
                      }
                    />
                  ))}
                </>
              )}
              {otherTrips.length > 0 && (
                <>
                  <Text style={styles.sectionTitle}>
                    {t("home.otherSection")}
                  </Text>
                  {otherTrips.map((trip) => (
                    <TripCard
                      key={trip.id}
                      trip={trip}
                      onPress={() =>
                        navigation.navigate("TripDetails", { tripId: trip.id })
                      }
                    />
                  ))}
                </>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {/* Scroll-to-top button */}
      {showScrollTop && (
        <Pressable
          style={({ pressed }) => [
            styles.scrollTopBtn,
            pressed && styles.scrollTopBtnPressed,
          ]}
          onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
          accessibilityRole="button"
          accessibilityLabel="Scroll to top"
        >
          <Ionicons name="arrow-up" size={22} color={colors.textOnPrimary} />
        </Pressable>
      )}
    </SafeAreaView>
  );
}

export default HomeScreen;

const HERO_HEIGHT = 200;
const SEARCH_OFFSET = 56;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
  },
  heroContainer: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    marginBottom: 80,
  },
  hero: {
    height: HERO_HEIGHT,
    borderRadius: radii.xl,
    padding: spacing.lg,
    justifyContent: "space-between",
    overflow: "hidden",
    position: "relative",
    ...shadows.e2,
  },
  heroImage: {
    ...StyleSheet.absoluteFillObject,
    width: "120%",
    height: "130%",
    transform: [{ translateX: 8 }, { translateY: 8 }, { scale: 1.04 }],
    borderRadius: radii.xl,
    opacity: 0.15,
  },
  universityChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.25)",
  },
  universityChipText: {
    ...typography.labelMd,
    color: colors.textOnPrimary,
    maxWidth: 220,
  },
  noUniversityBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    maxWidth: "100%",
  },
  noUniversityText: {
    ...typography.labelMd,
    color: colors.textOnPrimary,
    flexShrink: 1,
  },
  heroTextBlock: {
    gap: 4,
  },
  heroTitle: {
    ...typography.headlineLg,
    color: colors.textOnPrimary,
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    ...typography.bodyLg,
    color: "rgba(255, 255, 255, 0.85)",
  },
  searchCardWrapper: {
    marginTop: -SEARCH_OFFSET,
    marginBottom: spacing.sm,
  },
  filtersContainer: {
    marginTop: spacing.xs,
  },
  filtersContent: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.screen,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipPressed: {
    opacity: 0.75,
  },
  chipText: {
    ...typography.labelMd,
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.textOnPrimary,
  },
  tripsSection: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
  },
  sectionTitle: {
    ...typography.labelMd,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    textTransform: "uppercase",
  },
  stateBlock: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  stateText: {
    ...typography.bodyMd,
    color: colors.textSecondary,
    textAlign: "center",
  },
  scrollTopBtn: {
    position: "absolute",
    right: spacing.lg,
    bottom: spacing.lg,
    width: 48,
    height: 48,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    ...shadows.e2,
  },
  scrollTopBtnPressed: {
    opacity: 0.85,
  },
});
