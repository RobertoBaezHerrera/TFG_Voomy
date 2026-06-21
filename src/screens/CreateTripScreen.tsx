import { useEffect, useMemo, useRef, useState } from "react";
import dayjs from "dayjs";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Switch,
  Pressable,
} from "react-native";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { CompositeScreenProps } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { MainTabParamList, RootStackParamList } from "../types/navigation";
import { colors, radii, shadows, spacing, typography } from "../theme";
import { useAppContext } from "../store/useAppContext";
import type { TripDirection, TripVehicle } from "../types/trip";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import DateOnlyField from "../components/DateOnlyField";
import TimeOnlyField from "../components/TimeOnlyField";
import CampusPicker, { CampusValue } from "../components/CampusPicker";
import { universities } from "../data/universities";
import { alert } from "../utils/alert";
import RequestWindowPicker, {
  type RequestWindowValue,
} from "../components/RequestWindowPicker";
import Button from "../components/ui/Button";
import VehicleFormInline from "../components/VehicleFormInline";
import RecurringWeekdaySelector from "../components/RecurringWeekdaySelector";
import type { Days } from "../types/recurring";
import {
  getRecurringDefaultDays,
  getRecurringDaysLabel,
  sortDays,
} from "../utils/recurring";
import { useVehicles } from "../hooks/useVehicles";
import { useCreateTrip } from "../hooks/useTrips";
import type { CreateTripInput } from "../services/supabase/trips";

const DEFAULT_SEATS = 3;
const MIN_SEATS = 1;
const MAX_SEATS = 6;
const DEFAULT_WINDOW: RequestWindowValue = 30;
const MIN_WINDOW = 5;
const MAX_WINDOW = 240;

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, "CreateTrip">,
  NativeStackScreenProps<RootStackParamList>
>;

type TripFormMode = TripDirection | "roundtrip";
type RouteFieldLabelKey =
  | "createTrip.originLabel"
  | "createTrip.destinationLabel"
  | "createTrip.fields.externalLocation"
  | "createTrip.fields.campusLabel";

export default function CreateTripScreen({ navigation }: Props) {
  const { currentUser, isGuest } = useAppContext();
  const { vehicles: savedVehicles, createVehicle } = useVehicles();
  const createTrip = useCreateTrip();
  const { t } = useTranslation();

  // Universidad/campus del usuario y catálogo de campus disponibles.
  const userUniversity = useMemo(
    () => universities.find((u) => u.id === currentUser?.universityId),
    [currentUser?.universityId],
  );
  const campusList = userUniversity?.campuses ?? [];

  // Estado del formulario
  const [mode, setMode] = useState<TripFormMode>("ida");
  const [campusSelection, setCampusSelection] = useState<CampusValue>(
    currentUser?.campusId ?? "custom",
  );
  const [campusCustom, setCampusCustom] = useState("");
  const [freeText, setFreeText] = useState(""); // origen libre (ida) o destino libre (vuelta)
  const [originShareLink, setOriginShareLink] = useState("");
  const [destinationShareLink, setDestinationShareLink] = useState("");
  const [tripDate, setTripDate] = useState<string | null>(null);
  const [departureTime, setDepartureTime] = useState<string | null>(null);
  const [arrivalTime, setArrivalTime] = useState<string | null>(null);
  const [returnDepartureTime, setReturnDepartureTime] = useState<string | null>(
    null,
  );
  const [returnArrivalTime, setReturnArrivalTime] = useState<string | null>(
    null,
  );
  const [seats, setSeats] = useState(DEFAULT_SEATS);
  const [price, setPrice] = useState("");
  const [requestWindow, setRequestWindow] =
    useState<RequestWindowValue>(DEFAULT_WINDOW);
  const [recurringDays, setRecurringDays] = useState<Days[]>([]);
  const [music, setMusic] = useState(false);
  const [smoking, setSmoking] = useState(false);
  const [pets, setPets] = useState(false);
  const [jamLink, setJamLink] = useState("");

  // Vehículo del viaje: o seleccionado de los guardados, o creado inline.
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(
    savedVehicles[0]?.id ?? null,
  );
  const [showVehicleForm, setShowVehicleForm] = useState(
    savedVehicles.length === 0,
  );
  const didSyncInitialCampus = useRef(false);

  useEffect(() => {
    if (didSyncInitialCampus.current || !currentUser?.campusId) return;

    setCampusSelection((current) =>
      current === "custom" ? currentUser.campusId! : current,
    );
    didSyncInitialCampus.current = true;
  }, [currentUser?.campusId]);

  useEffect(() => {
    if (isGuest) {
      setSelectedVehicleId(null);
      setShowVehicleForm(false);
      return;
    }

    if (savedVehicles.length === 0) {
      setSelectedVehicleId(null);
      setShowVehicleForm(true);
      return;
    }

    setSelectedVehicleId((current) =>
      current && savedVehicles.some((vehicle) => vehicle.id === current)
        ? current
        : savedVehicles[0].id,
    );
    setShowVehicleForm(false);
  }, [isGuest, savedVehicles]);

  // Navega al tab Profile para gestionar (editar / eliminar) vehículos.
  const goToProfileVehicles = () => {
    navigation.navigate("Profile");
  };

  const resolvedCampusName = (() => {
    if (campusSelection === "custom") return campusCustom.trim();
    const selectedCampusName = campusList.find(
      (c) => c.id === campusSelection,
    )?.name;
    if (selectedCampusName) return selectedCampusName;
    if (campusSelection === currentUser?.campusId) {
      return currentUser.campusName ?? "";
    }
    return "";
  })();

  const externalLocation = freeText.trim();
  const tripOrigin = mode === "ida" ? externalLocation : resolvedCampusName;
  const tripDestination =
    mode === "ida" ? resolvedCampusName : externalLocation;

  const toIsoDateTime = (date: string, time: string) =>
    dayjs(`${date}T${time}`).toISOString();

  const recurring = recurringDays.length > 0;

  const handleRecurringEnabledChange = (enabled: boolean) => {
    setRecurringDays(enabled ? getRecurringDefaultDays(tripDate) : []);
  };

  const handleRecurringDaysChange = (days: Days[]) => {
    setRecurringDays(sortDays(days));
  };

  const handlePublish = async () => {
    if (isGuest) {
      alert.error(
        t("createTrip.validation.restrictedTitle"),
        t("createTrip.validation.guestRestricted"),
      );
      return;
    }

    if (!externalLocation || !resolvedCampusName) {
      alert.error(
        t("createTrip.validation.missingFieldsTitle"),
        t("createTrip.validation.originDestinationRequired"),
      );
      return;
    }

    if (!tripDate) {
      alert.error(
        t("createTrip.validation.missingFieldsTitle"),
        t("createTrip.validation.dateRequired"),
      );
      return;
    }

    if (!departureTime) {
      alert.error(
        t("createTrip.validation.missingFieldsTitle"),
        t("createTrip.validation.departureRequired"),
      );
      return;
    }

    if (!arrivalTime) {
      alert.error(
        t("createTrip.validation.missingFieldsTitle"),
        t("createTrip.validation.endTimeRequired"),
      );
      return;
    }

    if (mode === "roundtrip" && !returnDepartureTime) {
      alert.error(
        t("createTrip.validation.missingFieldsTitle"),
        t("createTrip.validation.returnDateRequired"),
      );
      return;
    }

    if (mode === "roundtrip" && !returnArrivalTime) {
      alert.error(
        t("createTrip.validation.missingFieldsTitle"),
        t("createTrip.validation.returnEndTimeRequired"),
      );
      return;
    }

    const departureIso = toIsoDateTime(tripDate, departureTime);
    const endIso = toIsoDateTime(tripDate, arrivalTime);
    const returnDepartureIso =
      mode === "roundtrip" && returnDepartureTime
        ? toIsoDateTime(tripDate, returnDepartureTime)
        : null;
    const returnEndIso =
      mode === "roundtrip" && returnArrivalTime
        ? toIsoDateTime(tripDate, returnArrivalTime)
        : null;

    if (dayjs(departureIso).isBefore(dayjs().add(15, "minute"))) {
      alert.toast.error(t("createTrip.errors.dateTooSoon"));
      return;
    }

    if (!dayjs(endIso).isAfter(dayjs(departureIso))) {
      alert.toast.error(t("createTrip.validation.endBeforeStart"));
      return;
    }

    if (
      mode === "roundtrip" &&
      returnDepartureIso &&
      dayjs(returnDepartureIso).isBefore(dayjs().add(15, "minute"))
    ) {
      alert.toast.error(t("createTrip.errors.dateTooSoon"));
      return;
    }

    if (
      mode === "roundtrip" &&
      returnDepartureIso &&
      returnEndIso &&
      !dayjs(returnEndIso).isAfter(dayjs(returnDepartureIso))
    ) {
      alert.toast.error(t("createTrip.validation.returnEndBeforeStart"));
      return;
    }

    if (
      mode === "roundtrip" &&
      returnDepartureIso &&
      !dayjs(returnDepartureIso).isAfter(dayjs(endIso))
    ) {
      alert.toast.error(t("createTrip.validation.returnBeforeOutbound"));
      return;
    }

    if (requestWindow < MIN_WINDOW || requestWindow > MAX_WINDOW) {
      alert.toast.error(t("createTrip.validation.requestWindowRange"));
      return;
    }

    const numericPrice = parseFloat(price.replace(",", ".")) || 0;
    const campusIdToStore =
      campusSelection === "custom" ? currentUser?.campusId : campusSelection;

    // Snapshot del vehículo seleccionado (sin id, es la copia que viaja en Trip).
    const selectedSaved = savedVehicles.find((v) => v.id === selectedVehicleId);
    const tripVehicle: TripVehicle | undefined = selectedSaved
      ? {
          model: selectedSaved.model,
          color: selectedSaved.color,
          plate: selectedSaved.plate,
          isEcoFriendly: selectedSaved.isEcoFriendly,
        }
      : undefined;

    const buildTrip = ({
      direction,
      origin,
      destination,
      originLink,
      destinationLink,
      departureTime,
      endTime,
    }: {
      direction: TripDirection;
      origin: string;
      destination: string;
      originLink?: string;
      destinationLink?: string;
      departureTime: string;
      endTime: string;
    }): CreateTripInput => ({
      origin,
      destination,
      originShareLink: originLink?.trim() || undefined,
      destinationShareLink: destinationLink?.trim() || undefined,
      departureTime,
      endTime,
      direction,
      price: numericPrice,
      totalSeats: seats,
      requestWindowMinutes: requestWindow,
      preferences: { music, smoking, pets },
      jamLink: jamLink.trim() || undefined,
      recurring,
      recurringDays: recurring ? recurringDays : undefined,
      campusId: campusIdToStore,
      vehicle: tripVehicle,
    });

    try {
      if (mode === "roundtrip") {
        await createTrip.mutateAsync([
          buildTrip({
            direction: "ida",
            origin: externalLocation,
            destination: resolvedCampusName,
            originLink: originShareLink,
            destinationLink: destinationShareLink,
            departureTime: departureIso,
            endTime: endIso,
          }),
          buildTrip({
            direction: "vuelta",
            origin: resolvedCampusName,
            destination: externalLocation,
            originLink: destinationShareLink,
            destinationLink: originShareLink,
            departureTime: returnDepartureIso!,
            endTime: returnEndIso!,
          }),
        ]);
        alert.toast.success(t("createTrip.roundTripSuccessMessage"));
      } else {
        await createTrip.mutateAsync(
          buildTrip({
            direction: mode,
            origin: tripOrigin,
            destination: tripDestination,
            originLink: originShareLink,
            destinationLink: destinationShareLink,
            departureTime: departureIso,
            endTime: endIso,
          }),
        );
        alert.toast.success(t("createTrip.successMessage"));
      }
    } catch (error) {
      alert.toast.error(
        error instanceof Error
          ? error.message
          : t("createTrip.errors.publishFailed"),
      );
      return;
    }
    navigation.navigate("Home");

    // Reset form
    setMode("ida");
    setCampusSelection(currentUser?.campusId ?? "custom");
    setCampusCustom("");
    setFreeText("");
    setOriginShareLink("");
    setDestinationShareLink("");
    setTripDate(null);
    setDepartureTime(null);
    setArrivalTime(null);
    setReturnDepartureTime(null);
    setReturnArrivalTime(null);
    setSeats(DEFAULT_SEATS);
    setPrice("");
    setRequestWindow(DEFAULT_WINDOW);
    setRecurringDays([]);
    setMusic(false);
    setSmoking(false);
    setPets(false);
    setJamLink("");
  };

  // ----- Sub-renders -----
  const renderCampusBlock = (labelKey: RouteFieldLabelKey) => (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{t(labelKey)}</Text>
      <CampusPicker
        campuses={campusList}
        value={campusSelection}
        onChange={setCampusSelection}
      />
      {campusSelection === "custom" && (
        <TextInput
          style={[styles.input, styles.inputSpacingTop]}
          placeholder={t("createTrip.fields.originTextPlaceholder")}
          placeholderTextColor={colors.textMuted}
          value={campusCustom}
          onChangeText={setCampusCustom}
        />
      )}
    </View>
  );

  const renderFreeTextBlock = (labelKey: RouteFieldLabelKey) => (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{t(labelKey)}</Text>
      <TextInput
        style={styles.input}
        placeholder={t("createTrip.fields.originTextPlaceholder")}
        placeholderTextColor={colors.textMuted}
        value={freeText}
        onChangeText={setFreeText}
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.containerSafeArea} edges={["top"]}>
      <ScrollView
        style={styles.containerScroll}
        contentContainerStyle={styles.content}
      >
        {currentUser?.universityId && currentUser?.campusId ? (
          <>
            <View style={styles.header}>
              <Text style={styles.title}>{t("createTrip.title")}</Text>
              <Text style={styles.subtitle}>{t("createTrip.subtitle")}</Text>
            </View>

            <View style={styles.formSection}>
              {/* === Card: Ruta === */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {t("createTrip.directionLabel")}
                </Text>

                {/* Direction toggle */}
                <View style={styles.directionToggle}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.directionOption,
                      mode === "ida" && styles.directionOptionActive,
                      pressed && styles.directionOptionPressed,
                    ]}
                    onPress={() => setMode("ida")}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name="arrow-forward"
                      size={16}
                      color={
                        mode === "ida" ? colors.textOnPrimary : colors.text
                      }
                    />
                    <Text
                      style={[
                        styles.directionOptionText,
                        mode === "ida" && styles.directionOptionTextActive,
                      ]}
                    >
                      {t("createTrip.directionIda")}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.directionOption,
                      mode === "vuelta" && styles.directionOptionActive,
                      pressed && styles.directionOptionPressed,
                    ]}
                    onPress={() => setMode("vuelta")}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name="arrow-back"
                      size={16}
                      color={
                        mode === "vuelta" ? colors.textOnPrimary : colors.text
                      }
                    />
                    <Text
                      style={[
                        styles.directionOptionText,
                        mode === "vuelta" && styles.directionOptionTextActive,
                      ]}
                    >
                      {t("createTrip.directionVuelta")}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.directionOption,
                      mode === "roundtrip" && styles.directionOptionActive,
                      pressed && styles.directionOptionPressed,
                    ]}
                    onPress={() => setMode("roundtrip")}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name="swap-horizontal"
                      size={16}
                      color={
                        mode === "roundtrip"
                          ? colors.textOnPrimary
                          : colors.text
                      }
                    />
                    <Text
                      style={[
                        styles.directionOptionText,
                        mode === "roundtrip" &&
                          styles.directionOptionTextActive,
                      ]}
                    >
                      {t("createTrip.directionRoundTrip")}
                    </Text>
                  </Pressable>
                </View>

                {mode === "ida" ? (
                  <>
                    {renderFreeTextBlock("createTrip.originLabel")}
                    {renderCampusBlock("createTrip.destinationLabel")}
                  </>
                ) : mode === "vuelta" ? (
                  <>
                    {renderCampusBlock("createTrip.originLabel")}
                    {renderFreeTextBlock("createTrip.destinationLabel")}
                  </>
                ) : (
                  <>
                    <Text style={styles.sectionSubtitle}>
                      {t("createTrip.fields.routeBase")}
                    </Text>
                    {renderFreeTextBlock("createTrip.fields.externalLocation")}
                    {renderCampusBlock("createTrip.fields.campusLabel")}
                  </>
                )}

                {/* Share links opcionales */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>
                    {t("createTrip.originLabel")} ·{" "}
                    {t("createTrip.fields.shareLink")}
                  </Text>
                  <TextInput
                    style={styles.input}
                    placeholder={t("createTrip.fields.shareLinkPlaceholder")}
                    placeholderTextColor={colors.textMuted}
                    value={originShareLink}
                    onChangeText={setOriginShareLink}
                    autoCapitalize="none"
                    keyboardType="url"
                  />
                  <Text style={styles.hint}>
                    {t("createTrip.fields.shareLinkHelp")}
                  </Text>
                </View>

                <View style={styles.inputGroupLast}>
                  <Text style={styles.label}>
                    {t("createTrip.destinationLabel")} ·{" "}
                    {t("createTrip.fields.shareLink")}
                  </Text>
                  <TextInput
                    style={styles.input}
                    placeholder={t("createTrip.fields.shareLinkPlaceholder")}
                    placeholderTextColor={colors.textMuted}
                    value={destinationShareLink}
                    onChangeText={setDestinationShareLink}
                    autoCapitalize="none"
                    keyboardType="url"
                  />
                  <Text style={styles.hint}>
                    {t("createTrip.fields.shareLinkHelp")}
                  </Text>
                </View>
              </View>

              {/* === Card: Detalles del viaje === */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {t("createTrip.fields.dateTime")}
                </Text>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>{t("createTrip.dateLabel")}</Text>
                  <DateOnlyField
                    value={tripDate}
                    onChange={setTripDate}
                    placeholder={t("createTrip.datePlaceholder")}
                    minimumDate={new Date()}
                  />
                </View>

                {mode === "roundtrip" ? (
                  <>
                    <View style={styles.scheduleBlock}>
                      <Text style={styles.sectionSubtitle}>
                        {t("createTrip.fields.outboundSchedule")}
                      </Text>
                      <View style={styles.inputGroup}>
                        <Text style={styles.label}>
                          {t("createTrip.fields.outboundDeparture")}
                        </Text>
                        <TimeOnlyField
                          value={departureTime}
                          onChange={setDepartureTime}
                          placeholder={t(
                            "createTrip.fields.outboundDeparturePlaceholder",
                          )}
                        />
                      </View>

                      <View style={styles.inputGroupLast}>
                        <Text style={styles.label}>
                          {t("createTrip.fields.outboundArrival")}
                        </Text>
                        <TimeOnlyField
                          value={arrivalTime}
                          onChange={setArrivalTime}
                          placeholder={t(
                            "createTrip.fields.outboundArrivalPlaceholder",
                          )}
                        />
                      </View>
                    </View>

                    <View style={styles.scheduleBlock}>
                      <Text style={styles.sectionSubtitle}>
                        {t("createTrip.fields.returnSchedule")}
                      </Text>
                      <View style={styles.inputGroup}>
                        <Text style={styles.label}>
                          {t("createTrip.fields.returnDeparture")}
                        </Text>
                        <TimeOnlyField
                          value={returnDepartureTime}
                          onChange={setReturnDepartureTime}
                          placeholder={t(
                            "createTrip.fields.returnDeparturePlaceholder",
                          )}
                        />
                      </View>

                      <View style={styles.inputGroupLast}>
                        <Text style={styles.label}>
                          {t("createTrip.fields.returnArrival")}
                        </Text>
                        <TimeOnlyField
                          value={returnArrivalTime}
                          onChange={setReturnArrivalTime}
                          placeholder={t(
                            "createTrip.fields.returnArrivalPlaceholder",
                          )}
                        />
                      </View>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>
                        {t("createTrip.departureLabel")}
                      </Text>
                      <TimeOnlyField
                        value={departureTime}
                        onChange={setDepartureTime}
                        placeholder={t("createTrip.departurePlaceholder")}
                      />
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>
                        {t("createTrip.fields.endTimeLabel")}
                      </Text>
                      <TimeOnlyField
                        value={arrivalTime}
                        onChange={setArrivalTime}
                        placeholder={t("createTrip.fields.endTimePlaceholder")}
                      />
                    </View>
                  </>
                )}

                {/* Plazas */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>{t("createTrip.seatsLabel")}</Text>
                  <View style={styles.counterContainer}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.counterButton,
                        pressed && styles.counterButtonPressed,
                        seats <= MIN_SEATS && styles.counterButtonDisabled,
                      ]}
                      onPress={() => setSeats(seats - 1)}
                      disabled={seats <= MIN_SEATS}
                      accessibilityRole="button"
                      accessibilityLabel="Decrement seats"
                    >
                      <Ionicons
                        name="remove"
                        size={22}
                        color={
                          seats <= MIN_SEATS
                            ? colors.textMuted
                            : colors.textOnPrimary
                        }
                      />
                    </Pressable>
                    <Text style={styles.counterValue}>{seats}</Text>
                    <Pressable
                      style={({ pressed }) => [
                        styles.counterButton,
                        pressed && styles.counterButtonPressed,
                        seats >= MAX_SEATS && styles.counterButtonDisabled,
                      ]}
                      onPress={() => setSeats(seats + 1)}
                      disabled={seats >= MAX_SEATS}
                      accessibilityRole="button"
                      accessibilityLabel="Increment seats"
                    >
                      <Ionicons
                        name="add"
                        size={22}
                        color={
                          seats >= MAX_SEATS
                            ? colors.textMuted
                            : colors.textOnPrimary
                        }
                      />
                    </Pressable>
                  </View>
                </View>

                {/* Precio */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>{t("createTrip.priceLabel")}</Text>
                  <View style={styles.priceContainer}>
                    <TextInput
                      style={[styles.input, styles.priceInput]}
                      placeholder="0,00"
                      placeholderTextColor={colors.textMuted}
                      value={price}
                      onChangeText={(value) =>
                        !isNaN(Number(value)) && setPrice(value)
                      }
                      keyboardType="decimal-pad"
                    />
                    <Text style={styles.priceSuffix}>€</Text>
                  </View>
                  <Text style={styles.hint}>{t("createTrip.priceHint")}</Text>
                </View>

                {/* Ventana de solicitud */}
                <View style={styles.inputGroupLast}>
                  <Text style={styles.label}>
                    {t("createTrip.fields.requestWindow")}
                  </Text>
                  <RequestWindowPicker
                    value={requestWindow}
                    onChange={setRequestWindow}
                  />
                  <Text style={styles.hint}>
                    {t("createTrip.fields.requestWindowHelp")}
                  </Text>
                </View>
              </View>

              {/* === Card: Vehículo === */}
              {!isGuest ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>
                    {t("createTrip.vehicleSection")}
                  </Text>

                  {savedVehicles.length > 0 && (
                    <>
                      <Text style={styles.label}>
                        {t("createTrip.vehicleSavedLabel")}
                      </Text>
                      <View style={styles.vehicleList}>
                        {savedVehicles.map((v) => {
                          const active = v.id === selectedVehicleId;
                          return (
                            <Pressable
                              key={v.id}
                              style={({ pressed }) => [
                                styles.vehicleOption,
                                active && styles.vehicleOptionActive,
                                pressed && { opacity: 0.85 },
                              ]}
                              onPress={() => {
                                setSelectedVehicleId(v.id);
                                setShowVehicleForm(false);
                              }}
                              accessibilityRole="button"
                              accessibilityState={{ selected: active }}
                            >
                              <View
                                style={[
                                  styles.vehicleOptionIcon,
                                  active && styles.vehicleOptionIconActive,
                                ]}
                              >
                                <Ionicons
                                  name="car-sport"
                                  size={20}
                                  color={
                                    active
                                      ? colors.textOnPrimary
                                      : colors.primary
                                  }
                                />
                              </View>
                              <View style={styles.vehicleOptionInfo}>
                                <Text style={styles.vehicleOptionModel}>
                                  {v.model}
                                </Text>
                                {(v.color || v.plate) && (
                                  <Text style={styles.vehicleOptionSub}>
                                    {[v.color, v.plate]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </Text>
                                )}
                                {v.isEcoFriendly && (
                                  <View style={styles.vehicleEcoChipMini}>
                                    <Ionicons
                                      name="leaf-outline"
                                      size={10}
                                      color={colors.primaryDark}
                                    />
                                    <Text style={styles.vehicleEcoChipMiniText}>
                                      {t("tripDetails.ecoFriendly")}
                                    </Text>
                                  </View>
                                )}
                              </View>
                              <Pressable
                                style={({ pressed }) => [
                                  styles.vehicleEditBtn,
                                  pressed && { opacity: 0.65 },
                                ]}
                                onPress={goToProfileVehicles}
                                accessibilityRole="button"
                                accessibilityLabel={t(
                                  "createTrip.vehicleManage",
                                )}
                                hitSlop={8}
                              >
                                <Ionicons
                                  name="create-outline"
                                  size={18}
                                  color={colors.primary}
                                />
                              </Pressable>
                              {active && (
                                <Ionicons
                                  name="checkmark-circle"
                                  size={20}
                                  color={colors.primary}
                                />
                              )}
                            </Pressable>
                          );
                        })}
                      </View>
                      <Pressable
                        style={({ pressed }) => [
                          styles.linkInline,
                          pressed && { opacity: 0.65 },
                        ]}
                        onPress={() => {
                          setSelectedVehicleId(null);
                          setShowVehicleForm(true);
                        }}
                        accessibilityRole="button"
                      >
                        <Ionicons
                          name="add-circle-outline"
                          size={16}
                          color={colors.primary}
                        />
                        <Text style={styles.linkInlineText}>
                          {t("createTrip.vehicleAddAnother")}
                        </Text>
                      </Pressable>
                    </>
                  )}

                  {savedVehicles.length === 0 && !showVehicleForm && (
                    <Text style={styles.hint}>
                      {t("createTrip.vehicleEmptyHint")}
                    </Text>
                  )}

                  {showVehicleForm && (
                    <View style={styles.vehicleForm}>
                      <VehicleFormInline
                        onCancel={
                          savedVehicles.length > 0
                            ? () => {
                                setShowVehicleForm(false);
                                setSelectedVehicleId(savedVehicles[0].id);
                              }
                            : undefined
                        }
                        onSave={async (vehicle) => {
                          try {
                            const saved = await createVehicle(vehicle);
                            setSelectedVehicleId(saved.id);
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
              ) : (
                <View style={styles.vehicleGuestCard}>
                  <View style={styles.vehicleGuestIcon}>
                    <Ionicons
                      name="lock-closed"
                      size={20}
                      color={colors.primary}
                    />
                  </View>
                  <View style={styles.vehicleGuestTextBlock}>
                    <Text style={styles.vehicleGuestTitle}>
                      {t("createTrip.vehicleGuestTitle")}
                    </Text>
                    <Text style={styles.vehicleGuestMessage}>
                      {t("createTrip.vehicleGuestMessage")}
                    </Text>
                  </View>
                </View>
              )}

              {/* === Card: Viaje recurrente === */}
              <View style={styles.card}>
                <View style={styles.recurringHeader}>
                  <View style={styles.switchLabel}>
                    <Text style={styles.cardTitleNoMargin}>
                      {t("recurring.title")}
                    </Text>
                    <Text style={styles.hint}>
                      {recurring
                        ? t("recurring.selectedDays", {
                            days: getRecurringDaysLabel(t, recurringDays),
                          })
                        : t("recurring.createHint")}
                    </Text>
                  </View>
                  <Switch
                    value={recurring}
                    onValueChange={handleRecurringEnabledChange}
                    trackColor={{
                      false: colors.border,
                      true: colors.primarySoft,
                    }}
                    thumbColor={recurring ? colors.primary : colors.surface}
                  />
                </View>
                <RecurringWeekdaySelector
                  value={recurringDays}
                  onChange={handleRecurringDaysChange}
                />
              </View>

              {/* === Card: Preferencias === */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {t("createTrip.preferencesTitle")}
                </Text>

                <View style={styles.switchRow}>
                  <View style={styles.switchLabel}>
                    <Text style={styles.label}>{t("createTrip.music")}</Text>
                    <Text style={styles.hint}>{t("createTrip.musicHint")}</Text>
                  </View>
                  <Switch
                    value={music}
                    onValueChange={setMusic}
                    trackColor={{
                      false: colors.border,
                      true: colors.primarySoft,
                    }}
                    thumbColor={music ? colors.primary : colors.surface}
                  />
                </View>

                <View style={styles.switchRow}>
                  <View style={styles.switchLabel}>
                    <Text style={styles.label}>{t("createTrip.smoking")}</Text>
                    <Text style={styles.hint}>
                      {t("createTrip.smokingHint")}
                    </Text>
                  </View>
                  <Switch
                    value={smoking}
                    onValueChange={setSmoking}
                    trackColor={{
                      false: colors.border,
                      true: colors.primarySoft,
                    }}
                    thumbColor={smoking ? colors.primary : colors.surface}
                  />
                </View>

                <View style={styles.switchRowLast}>
                  <View style={styles.switchLabel}>
                    <Text style={styles.label}>{t("createTrip.pets")}</Text>
                    <Text style={styles.hint}>{t("createTrip.petsHint")}</Text>
                  </View>
                  <Switch
                    value={pets}
                    onValueChange={setPets}
                    trackColor={{
                      false: colors.border,
                      true: colors.primarySoft,
                    }}
                    thumbColor={pets ? colors.primary : colors.surface}
                  />
                </View>

                <View style={styles.inputGroupLast}>
                  <Text style={styles.label}>
                    {t("createTrip.jamLinkLabel")}
                  </Text>
                  <TextInput
                    style={styles.input}
                    placeholder={t("createTrip.jamLinkPlaceholder")}
                    placeholderTextColor={colors.textMuted}
                    value={jamLink}
                    onChangeText={setJamLink}
                    keyboardType="url"
                    autoCapitalize="none"
                  />
                </View>
              </View>

              <Button
                label={
                  mode === "roundtrip"
                    ? t("createTrip.roundTripSubmit")
                    : t("createTrip.submit")
                }
                icon="checkmark-circle"
                onPress={handlePublish}
                variant="primary"
                size="lg"
                loading={createTrip.isPending}
                style={styles.publishButton}
              />
            </View>
          </>
        ) : (
          <View style={styles.noCampusContainer}>
            <View style={styles.noCampusIconCircle}>
              <Ionicons
                name="school-outline"
                size={32}
                color={colors.primary}
              />
            </View>
            <Text style={styles.noCampusTitle}>
              {t("createTrip.missingCampusTitle")}
            </Text>
            <Text style={styles.noCampusMessage}>
              {t("createTrip.missingCampusMessage")}
            </Text>
            <Button
              label={t("createTrip.missingCampusAction")}
              onPress={() => navigation.navigate("UniversitySetup")}
              variant="primary"
              size="lg"
              style={styles.noCampusButton}
              fullWidth={false}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  containerSafeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  containerScroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    paddingBottom: spacing.xxl,
  },
  header: {
    paddingTop: spacing.md,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    alignItems: "flex-start",
  },
  title: {
    ...typography.headlineMd,
    color: colors.text,
  },
  subtitle: {
    ...typography.bodyMd,
    color: colors.textSecondary,
    marginTop: 2,
  },
  formSection: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    ...shadows.e1,
  },
  cardTitle: {
    ...typography.labelMd,
    color: colors.textSecondary,
    textTransform: "uppercase",
    marginBottom: spacing.md,
  },
  cardTitleNoMargin: {
    ...typography.labelMd,
    color: colors.textSecondary,
    textTransform: "uppercase",
  },
  recurringHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  sectionSubtitle: {
    ...typography.labelMd,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  scheduleBlock: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  inputGroupLast: {
    marginBottom: 0,
  },
  inputSpacingTop: {
    marginTop: spacing.sm,
  },
  label: {
    ...typography.labelMd,
    color: colors.textSecondary,
    textTransform: "uppercase",
    marginBottom: spacing.xs,
  },
  hint: {
    ...typography.bodySm,
    color: colors.textMuted,
    marginTop: spacing.xs,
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
  counterContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.full,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
    alignSelf: "flex-start",
  },
  counterButton: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  counterButtonPressed: {
    backgroundColor: colors.primaryDark,
  },
  counterButtonDisabled: {
    backgroundColor: colors.border,
  },
  counterValue: {
    ...typography.headlineSm,
    color: colors.text,
    fontSize: 24,
    minWidth: 40,
    textAlign: "center",
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  switchRowLast: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
  },
  switchLabel: {
    flex: 1,
    marginRight: spacing.md,
  },
  publishButton: {
    marginTop: spacing.md,
    ...shadows.e2,
  },
  noCampusContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    gap: spacing.md,
  },
  noCampusIconCircle: {
    width: 80,
    height: 80,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  noCampusTitle: {
    ...typography.headlineMd,
    color: colors.text,
    textAlign: "center",
  },
  noCampusMessage: {
    ...typography.bodyLg,
    color: colors.textSecondary,
    textAlign: "center",
  },
  noCampusButton: {
    marginTop: spacing.md,
  },
  directionToggle: {
    flexDirection: "row",
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.full,
    padding: 4,
    marginBottom: spacing.md,
  },
  directionOption: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.sm + 2,
    gap: 6,
    borderRadius: radii.full,
  },
  directionOptionActive: {
    backgroundColor: colors.primary,
  },
  directionOptionPressed: {
    opacity: 0.85,
  },
  directionOptionText: {
    ...typography.labelMd,
    color: colors.text,
    flexShrink: 1,
    textAlign: "center",
  },
  directionOptionTextActive: {
    color: colors.textOnPrimary,
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  priceInput: {
    flex: 1,
  },
  priceSuffix: {
    ...typography.headlineMd,
    color: colors.textSecondary,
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
  vehicleList: {
    gap: spacing.sm,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  vehicleOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  vehicleOptionActive: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: colors.primarySoft,
  },
  vehicleOptionIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.lg,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  vehicleOptionIconActive: {
    backgroundColor: colors.primary,
  },
  vehicleOptionInfo: {
    flex: 1,
    gap: 2,
  },
  vehicleOptionModel: {
    ...typography.bodyLg,
    color: colors.text,
    fontWeight: "600",
  },
  vehicleOptionSub: {
    ...typography.bodyMd,
    color: colors.textSecondary,
  },
  vehicleEcoChipMini: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    alignSelf: "flex-start",
    backgroundColor: colors.surface,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.full,
    marginTop: 2,
  },
  vehicleEcoChipMiniText: {
    ...typography.labelSm,
    color: colors.primaryDark,
    fontWeight: "700",
  },
  linkInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingVertical: spacing.xs,
  },
  linkInlineText: {
    ...typography.labelMd,
    color: colors.primary,
  },
  vehicleForm: {
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  vehicleEditBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
});
