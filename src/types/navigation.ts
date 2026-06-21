import type { NavigatorScreenParams } from "@react-navigation/native";

export type MainTabParamList = {
  Home: undefined;
  CreateTrip: undefined;
  Activity: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Loading: undefined;
  Onboarding: undefined;
  Login: undefined;
  GuestEntry: undefined;
  Register: { email?: string };
  MainTabs: NavigatorScreenParams<MainTabParamList>;
  UniversitySetup: { isEditing?: boolean } | undefined;
  TripDetails: { tripId: string };
  EditProfile: undefined;
};
