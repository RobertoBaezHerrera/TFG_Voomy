import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import Ionicons from "@expo/vector-icons/Ionicons";

import OnboardingScreen from "../screens/OnboardingScreen";
import LoginScreen from "../screens/LoginScreen";
import GuestEntryScreen from "../screens/GuestEntryScreen";
import RegisterScreen from "../screens/RegisterScreen";
import HomeScreen from "../screens/HomeScreen";
import CreateTripScreen from "../screens/CreateTripScreen";
import ActivityScreen from "../screens/ActivityScreen";
import ProfileScreen from "../screens/ProfileScreen";
import TripDetailsScreen from "../screens/TripDetailsScreen";
import UniversitySetupScreen from "../screens/UniversitySetupScreen";
import EditProfileScreen from "../screens/EditProfileScreen";
import type { RootStackParamList, MainTabParamList } from "../types/navigation";
import { colors, shadows, typography } from "../theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useAppContext } from "../store/useAppContext";
import { useAuthContext } from "../store/useAuthContext";
import {
  useIncomingRequests,
  useSeatRequestsRealtime,
} from "../hooks/useRequests";
import { useTripsRealtime } from "../hooks/useTrips";
import { useRatingsRealtime } from "../hooks/useRatings";

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function MainTabs() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = Platform.OS === "android" ? 64 + insets.bottom : 64;
  const { t } = useTranslation();
  const { requests, currentUser, isGuest } = useAppContext();
  const { session, profile } = useAuthContext();

  // Para mostrar notificaciones de nuevas decisiones como pasajero, guardamos
  // en estado local las IDs de las solicitudes que han recibido una decision en
  // esta sesion. Se resetea al entrar a Activity para no contar decisiones ya
  // vistas.
  const [passengerDecisionRequestIds, setPassengerDecisionRequestIds] = useState<Set<string>>(() => new Set());

  const handlePassengerDecision = useCallback((requestId: string) => {
    setPassengerDecisionRequestIds((prev) => {
      if (prev.has(requestId)) return prev;
      const next = new Set(prev);
      next.add(requestId);
      return next;
    });
  }, []);

  useSeatRequestsRealtime({ onPassengerDecision: handlePassengerDecision });
  useTripsRealtime();
  useRatingsRealtime();
  const incomingRequestsQuery = useIncomingRequests();
  const usesRealActivity = !!session && !!profile && !isGuest;

  // El badge combina solicitudes entrantes pendientes como conductor y
  // decisiones nuevas recibidas como pasajero en esta sesion.
  const incomingPendingCount = usesRealActivity
    ? incomingRequestsQuery.requests.filter((r) => r.status === "pending")
        .length
    : currentUser
      ? requests.filter(
          (r) => r.status === "pending" && r.driverId === currentUser.id,
        ).length
      : 0;
  const passengerDecisionCount = usesRealActivity
    ? passengerDecisionRequestIds.size
    : 0;
  const activityBadgeCount = incomingPendingCount + passengerDecisionCount;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
          paddingTop: 8,
          height: tabBarHeight,
          ...shadows.e1,
        },
        tabBarLabelStyle: {
          ...typography.labelSm,
          fontWeight: "600",
        },
        tabBarBadgeStyle: {
          backgroundColor: colors.accent,
          color: colors.textOnPrimary,
          fontSize: 11,
          fontWeight: "700",
        },
      }}
      initialRouteName="Home"
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: t("tabs.home"),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "home" : "home-outline"}
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="CreateTrip"
        component={CreateTripScreen}
        options={{
          tabBarLabel: t("tabs.create"),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "add-circle" : "add-circle-outline"}
              size={size + 2}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Activity"
        component={ActivityScreen}
        listeners={{
          focus: () => setPassengerDecisionRequestIds(new Set()),
        }}
        options={{
          tabBarLabel: t("tabs.activity"),
          tabBarBadge: activityBadgeCount > 0 ? activityBadgeCount : undefined,
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "car-sport" : "car-sport-outline"}
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: t("tabs.profile"),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "person" : "person-outline"}
              size={size}
              color={color}
            />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

function LoadingScreen() {
  const { t } = useTranslation();
  const waveAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const waveLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(waveAnim, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(waveAnim, {
          toValue: 0,
          duration: 700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    waveLoop.start();

    return () => {
      waveLoop.stop();
    };
  }, [waveAnim]);

  const translateY = waveAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });
  const scaleX = waveAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.04],
  });

  return (
    <View style={styles.loadingContainer}>
      <Animated.Image
        source={require("../../assets/logo/voomy_logo_negro.png")}
        style={[
          styles.logo,
          {
            transform: [{ translateY }, { scaleX }],
          },
        ]}
      />
      <Text style={styles.loadingText}>{t("auth.loading")}</Text>
    </View>
  );
}

function PrivateStack({
  initialRouteName,
}: {
  initialRouteName: "MainTabs" | "UniversitySetup";
}) {
  return (
    <Stack.Navigator
      key={`private-${initialRouteName}`}
      initialRouteName={initialRouteName}
      screenOptions={{ headerShown: false }}
    >
      {/* En el flujo privado todas las rutas existen siempre.
          Asi UniversitySetup puede hacer reset a MainTabs sin depender
          de si el usuario venia de registro, login, guest o edicion. */}
      <Stack.Screen name="MainTabs" component={MainTabs} />
      <Stack.Screen name="UniversitySetup" component={UniversitySetupScreen} />
      <Stack.Screen name="TripDetails" component={TripDetailsScreen} />
      <Stack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{ presentation: "modal" }}
      />
      {/* Login/Register tambien viven aqui para que un guest pueda convertir
          su sesion local en una cuenta real desde Profile. GuestEntry se queda
          solo en PublicStack para no conservar esa pantalla al entrar como guest. */}
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
    </Stack.Navigator>
  );
}

function PublicStack() {
  return (
    <Stack.Navigator key="public" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="GuestEntry" component={GuestEntryScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
    </Stack.Navigator>
  );
}

function LoadingStack() {
  return (
    <Stack.Navigator key="loading" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Loading" component={LoadingScreen} />
    </Stack.Navigator>
  );
}

export default function AppNavigator() {
  const { initializing, session, profile, needsUniversitySetup } =
    useAuthContext();
  const { isGuest } = useAppContext();

  // Mientras AuthContext recupera sesion/perfil, mostramos solo loading para
  // evitar montar un flujo equivocado y redirigir de forma prematura.
  const shouldShowPublicFlow = !session && !isGuest;

  // Usuarios reales necesitan setup hasta tener profile completo.
  // Guest entra directo a MainTabs y no toca Supabase.
  const shouldShowUniversitySetup =
    !!session && (!profile || needsUniversitySetup);

  const privateInitialRoute = shouldShowUniversitySetup
    ? "UniversitySetup"
    : "MainTabs";
  const navigationKey = initializing
    ? "loading"
    : shouldShowPublicFlow
      ? "public"
      : `private-${privateInitialRoute}`;

  return (
    <NavigationContainer key={navigationKey}>
      {initializing ? (
        <LoadingStack />
      ) : shouldShowPublicFlow ? (
        <PublicStack />
      ) : (
        <PrivateStack
          // Fuerza remontaje cuando el usuario pasa de setup a app completa.
          key={privateInitialRoute}
          initialRouteName={privateInitialRoute}
        />
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: colors.background,
  },
  logo: {
    width: 120,
    height: 120,
    resizeMode: "contain",
  },
  loadingText: {
    ...typography.bodyMd,
    color: colors.textSecondary,
  },
});
