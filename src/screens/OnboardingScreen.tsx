import { useEffect, useRef } from "react";
import {
  Text,
  StyleSheet,
  Image,
  Animated,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../types/navigation";
import { colors, spacing, typography } from "../theme";
import { useTranslation } from "react-i18next";
import Button from "../components/ui/Button";

type Props = NativeStackScreenProps<RootStackParamList, "Onboarding">;

export default function OnboardingScreen({ navigation }: Props) {
  const { t } = useTranslation();

  // Animaciones staggered de entrada: logo → hero → texto → botón
  const logoAnim = useRef(new Animated.Value(0)).current;
  const heroAnim = useRef(new Animated.Value(0)).current;
  const textAnim = useRef(new Animated.Value(0)).current;
  const buttonAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(100, [
      Animated.timing(logoAnim, {
        toValue: 1,
        duration: 360,
        useNativeDriver: true,
      }),
      Animated.timing(heroAnim, {
        toValue: 1,
        duration: 480,
        useNativeDriver: true,
      }),
      Animated.timing(textAnim, {
        toValue: 1,
        duration: 380,
        useNativeDriver: true,
      }),
      Animated.timing(buttonAnim, {
        toValue: 1,
        duration: 360,
        useNativeDriver: true,
      }),
    ]).start();
  }, [logoAnim, heroAnim, textAnim, buttonAnim]);

  const logoStyle = {
    opacity: logoAnim,
    transform: [
      {
        translateY: logoAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [-8, 0],
        }),
      },
    ],
  };
  const heroStyle = {
    opacity: heroAnim,
    transform: [
      {
        scale: heroAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [0.92, 1],
        }),
      },
    ],
  };
  const textStyle = {
    opacity: textAnim,
    transform: [
      {
        translateY: textAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [10, 0],
        }),
      },
    ],
  };
  const buttonStyle = {
    opacity: buttonAnim,
    transform: [
      {
        translateY: buttonAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [10, 0],
        }),
      },
    ],
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Logo arriba */}
        <Animated.View style={[styles.logoWrapper, logoStyle]}>
          <Image
            source={require("../../assets/logo/voomy_logo_negro.png")}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel={t("common.brand")}
          />
        </Animated.View>

        {/* Hero en el centro con halo emerald-soft */}
        <Animated.View style={[styles.heroWrapper, heroStyle]}>
          {/* <View style={styles.heroGlow} /> */}
          <Image
            source={require("../../assets/voomy_inicio.png")}
            style={styles.hero}
            resizeMode="contain"
          />
        </Animated.View>

        {/* Bloque de texto: frase corta bold + descripción */}
        <Animated.View style={[styles.textBlock, textStyle]}>
          <Text style={styles.headline}>{t("onboarding.heroHeadline")}</Text>
          <Text style={styles.description}>
            {t("onboarding.heroDescription")}
          </Text>
        </Animated.View>
      </ScrollView>

      {/* Botón Siguiente fijado al final */}
      <Animated.View style={[styles.buttonWrapper, buttonStyle]}>
        <Button
          label={t("common.next")}
          icon="arrow-forward"
          iconPosition="right"
          onPress={() => navigation.navigate("Login")}
          variant="primary"
          size="lg"
        />
      </Animated.View>
    </SafeAreaView>
  );
}

const HERO_SIZE = 440;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.lg,
    alignItems: "center",
  },
  logoWrapper: {
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  logo: {
    width: 180,
    height: 56,
  },
  heroWrapper: {
    width: HERO_SIZE,
    height: HERO_SIZE,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: spacing.lg,
    position: "relative",
  },
  heroGlow: {
    position: "absolute",
    width: HERO_SIZE * 0.9,
    height: HERO_SIZE * 0.9,
    borderRadius: HERO_SIZE,
    backgroundColor: colors.primarySoft,
    opacity: 0.75,
  },
  hero: {
    width: HERO_SIZE,
    height: HERO_SIZE,
    borderColor: colors.primary,
    borderRadius: 150,
    overflow: "hidden",
  },
  textBlock: {
    alignItems: "center",
    marginTop: spacing.md,
    maxWidth: 360,
  },
  headline: {
    ...typography.headlineMd,
    color: colors.text,
    textAlign: "center",
    fontWeight: "700",
  },
  description: {
    ...typography.bodyLg,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: spacing.sm,
    lineHeight: 24,
  },
  buttonWrapper: {
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.lg,
    paddingTop: spacing.sm,
  },
});
