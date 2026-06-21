import { useState } from "react";
import { StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { colors, radii, spacing, typography } from "../theme";
import { alert } from "../utils/alert";
import Button from "./ui/Button";
import type { TripVehicle } from "../types/trip";

interface Props {
  // Si onCancel se proporciona, se muestra un botón "Cancelar" junto al de guardar.
  onCancel?: () => void;
  onSave: (vehicle: Omit<TripVehicle, never>) => void;
}

// Formulario reusable para crear un vehículo nuevo. Se usa en CreateTrip y Profile.
// No persiste estado entre montajes — el caller decide si guarda en perfil o no.
export default function VehicleFormInline({ onCancel, onSave }: Props) {
  const { t } = useTranslation();
  const [model, setModel] = useState("");
  const [color, setColor] = useState("");
  const [plate, setPlate] = useState("");
  const [eco, setEco] = useState(false);

  const handleSave = () => {
    const trimmedModel = model.trim();
    if (!trimmedModel) {
      alert.toast.error(t("createTrip.vehicleModelRequired"));
      return;
    }
    onSave({
      model: trimmedModel,
      color: color.trim() || undefined,
      plate: plate.trim() || undefined,
      isEcoFriendly: eco,
    });
  };

  return (
    <View style={styles.form}>
      <Text style={styles.label}>{t("createTrip.vehicleModelLabel")}</Text>
      <TextInput
        style={styles.input}
        placeholder={t("createTrip.vehicleModelPlaceholder")}
        placeholderTextColor={colors.textMuted}
        value={model}
        onChangeText={setModel}
      />

      <Text style={styles.label}>{t("createTrip.vehicleColorLabel")}</Text>
      <TextInput
        style={styles.input}
        placeholder={t("createTrip.vehicleColorPlaceholder")}
        placeholderTextColor={colors.textMuted}
        value={color}
        onChangeText={setColor}
      />

      <Text style={styles.label}>{t("createTrip.vehiclePlateLabel")}</Text>
      <TextInput
        style={styles.input}
        placeholder={t("createTrip.vehiclePlatePlaceholder")}
        placeholderTextColor={colors.textMuted}
        value={plate}
        onChangeText={setPlate}
        autoCapitalize="characters"
      />

      <View style={styles.ecoRow}>
        <Text style={[styles.label, styles.ecoLabel]}>
          {t("createTrip.vehicleEcoLabel")}
        </Text>
        <Switch
          value={eco}
          onValueChange={setEco}
          trackColor={{ false: colors.border, true: colors.primarySoft }}
          thumbColor={eco ? colors.primary : colors.surface}
        />
      </View>

      <View style={styles.actions}>
        {onCancel ? (
          <Button
            label={t("createTrip.vehicleCancelForm")}
            onPress={onCancel}
            variant="ghost"
            size="md"
            fullWidth={false}
            style={styles.actionBtn}
          />
        ) : null}
        <Button
          label={t("createTrip.vehicleSaveButton")}
          icon="checkmark"
          onPress={handleSave}
          variant="primary"
          size="md"
          fullWidth={false}
          style={styles.actionBtn}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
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
  ecoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
  },
  ecoLabel: {
    flex: 1,
    marginRight: spacing.md,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "flex-end",
    marginTop: spacing.sm,
  },
  actionBtn: {
    paddingHorizontal: spacing.md,
  },
});
