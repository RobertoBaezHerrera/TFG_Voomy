import { Ionicons } from "@expo/vector-icons";
import dayjs from "dayjs";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { colors, radii, shadows, spacing, typography } from "../theme";
import type { TripRatingRole } from "../types/rating";
import Avatar from "./ui/Avatar";
import Button from "./ui/Button";

interface Props {
  visible: boolean;
  tripId: string;
  occurrenceDate?: string | null;
  rateeId: string;
  rateeName: string;
  rateeRole: TripRatingRole;
  origin: string;
  destination: string;
  endTime: string;
  onSubmit: (score: number) => void;
  onDismiss: () => void;
  submitting?: boolean;
}

export default function RatingModal({
  visible,
  tripId,
  occurrenceDate,
  rateeId,
  rateeName,
  rateeRole,
  origin,
  destination,
  endTime,
  onSubmit,
  onDismiss,
  submitting = false,
}: Props) {
  const { t, i18n } = useTranslation();
  const [selectedScore, setSelectedScore] = useState(0);
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    if (!visible) return;

    setSelectedScore(0);
    fade.setValue(0);
    scale.setValue(0.9);

    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fade, scale, visible]);

  const titleKey =
    rateeRole === "driver" ? "rating.titleDriver" : "rating.titlePassenger";
  const isRecurringOccurrence = !!occurrenceDate;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
    >
      <Animated.View style={[styles.backdrop, { opacity: fade }]}>
        <Pressable style={StyleSheet.absoluteFill} />
        <Animated.View style={[styles.card, { transform: [{ scale }] }]}>
          <Avatar name={rateeName} size={64} />
          <Text style={styles.title}>{t(titleKey, { name: rateeName })}</Text>
          <Text style={styles.subtitle}>
            {t("rating.routeLabel", {
              origin,
              destination,
            })}
          </Text>
          <Text style={styles.date}>
            {dayjs(endTime).locale(i18n.language).format("DD MMM YYYY - HH:mm")}
          </Text>
          {isRecurringOccurrence ? (
            <View style={styles.occurrenceChip}>
              <Ionicons
                name="repeat-outline"
                size={14}
                color={colors.primaryDark}
              />
              <Text style={styles.occurrenceText}>
                {t("rating.recurringOccurrence", {
                  date: dayjs(occurrenceDate)
                    .locale(i18n.language)
                    .format("DD MMM YYYY"),
                })}
              </Text>
            </View>
          ) : null}

          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((score) => (
              <Pressable
                key={score}
                style={({ pressed }) => [
                  styles.starButton,
                  pressed && styles.starButtonPressed,
                ]}
                onPress={() => setSelectedScore(score)}
                accessibilityRole="button"
                accessibilityLabel={t("rating.scoreA11y", { score })}
                accessibilityHint={`${tripId}:${rateeId}`}
              >
                <Ionicons
                  name={score <= selectedScore ? "star" : "star-outline"}
                  size={36}
                  color={colors.accent}
                />
              </Pressable>
            ))}
          </View>

          {selectedScore === 0 && (
            <Text style={styles.hint}>{t("rating.starsHint")}</Text>
          )}

          <View style={styles.actions}>
            <Button
              label={t("rating.skip")}
              onPress={onDismiss}
              variant="ghost"
              size="md"
              fullWidth={false}
              disabled={submitting}
              style={styles.actionButton}
            />
            <Button
              label={t("rating.submit")}
              onPress={() => onSubmit(selectedScore)}
              variant="primary"
              size="md"
              disabled={selectedScore === 0 || submitting}
              loading={submitting}
              fullWidth={false}
              style={styles.actionButton}
            />
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
    paddingHorizontal: spacing.lg,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    ...shadows.e3,
  },
  title: {
    ...typography.headlineSm,
    color: colors.text,
    marginTop: spacing.md,
    textAlign: "center",
  },
  subtitle: {
    ...typography.bodyMd,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: "center",
  },
  date: {
    ...typography.bodySm,
    color: colors.textMuted,
    marginTop: 2,
    textAlign: "center",
  },
  occurrenceChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
  },
  occurrenceText: {
    ...typography.labelSm,
    color: colors.primaryDark,
    fontWeight: "700",
  },
  starsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.xs,
    marginTop: spacing.lg,
  },
  starButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.full,
  },
  starButtonPressed: {
    backgroundColor: colors.accentLight,
  },
  hint: {
    ...typography.bodySm,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.lg,
    width: "100%",
  },
  actionButton: {
    flex: 1,
  },
});
