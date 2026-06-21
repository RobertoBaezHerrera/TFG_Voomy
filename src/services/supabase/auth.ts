import { makeRedirectUri } from "expo-auth-session";
import * as QueryParams from "expo-auth-session/build/QueryParams";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { supabase } from "./client";

WebBrowser.maybeCompleteAuthSession();

export class OAuthCancelledError extends Error {
  constructor() {
    super("OAuth flow was cancelled");
    this.name = "OAuthCancelledError";
  }
}

export async function signInWithEmail(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function signInWithGoogle() {
  const redirectTo =
    Platform.OS === "web"
      ? makeRedirectUri({ path: "auth/callback" })
      : makeRedirectUri({
          native: "voomy://auth/callback",
          scheme: "voomy",
          path: "auth/callback",
        });
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error) {
    throw error;
  }

  if (!data.url) {
    throw new Error("Missing Google OAuth URL");
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

  if (result.type !== "success") {
    throw new OAuthCancelledError();
  }

  const { params, errorCode } = QueryParams.getQueryParams(result.url);

  if (errorCode) {
    throw new Error(errorCode);
  }

  const { access_token, refresh_token } = params;

  if (
    typeof access_token !== "string" ||
    typeof refresh_token !== "string"
  ) {
    throw new Error("Missing OAuth session tokens");
  }

  const { data: sessionData, error: sessionError } =
    await supabase.auth.setSession({
      access_token,
      refresh_token,
    });

  if (sessionError) {
    throw sessionError;
  }

  return sessionData;
}

export async function signUpWithEmail(params: {
  email: string;
  password: string;
  displayName: string;
}) {
  const { email, password, displayName } = params;

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        display_name: displayName.trim(),
      },
    },
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }
}
