import React, {
  createContext,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Session, User as SupabaseUser } from "@supabase/supabase-js";
import { supabase } from "../services/supabase/client";
import {
  signInWithGoogle as signInWithGoogleProvider,
  signInWithEmail,
  signOut as signOutWithSupabase,
  signUpWithEmail,
} from "../services/supabase/auth";
import {
  getProfileById,
  verifyCurrentUserUniversityEmail,
} from "../services/supabase/profiles";
import type { Database } from "../types/supabase";
import type { User } from "../types/user";
import { useAppContext } from "./useAppContext";

/* Flujo típico
  App inicia → AuthProvider intenta recuperar sesión
  Si hay sesión → carga el perfil y lo pasa a AppContext
  Usuario hace login/signup → se obtiene sesión + perfil
  Si cierra sesión → limpia ambos contexts
  Si recarga página → vuelve a paso 1
En resumen: es el puente entre Supabase Auth y el estado de la app. */

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

// El AuthContextValue define el shape del contexto de autenticación, incluyendo el estado actual de la sesión, el usuario autenticado, el perfil del usuario, y funciones para iniciar sesión, registrarse, cerrar sesión y refrescar el perfil.
type AuthContextValue = {
  session: Session | null;
  authUser: SupabaseUser | null;
  profile: Profile | null;
  initializing: boolean;
  authLoading: boolean;
  isAuthenticated: boolean;
  needsUniversitySetup: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signUp: (params: {
    email: string;
    password: string;
    displayName: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const defaultAuthContext: AuthContextValue = {
  session: null,
  authUser: null,
  profile: null,
  initializing: true,
  authLoading: false,
  isAuthenticated: false,
  needsUniversitySetup: false,
  signIn: async () => {
    throw new Error("AuthContext: signIn must be used within AuthProvider");
  },
  signInWithGoogle: async () => {
    throw new Error(
      "AuthContext: signInWithGoogle must be used within AuthProvider",
    );
  },
  signUp: async () => {
    throw new Error("AuthContext: signUp must be used within AuthProvider");
  },
  signOut: async () => {
    throw new Error("AuthContext: signOut must be used within AuthProvider");
  },
  refreshProfile: async () => {
    throw new Error(
      "AuthContext: refreshProfile must be used within AuthProvider",
    );
  },
};

export const AuthContext = createContext<AuthContextValue>(defaultAuthContext);

// Convierte el formato de la BD de perfiles al formato de la app
function profileToUser(profile: Profile): User {
  return {
    id: profile.id,
    displayName: profile.display_name,
    email: profile.email,
    verified: profile.verified,
    bio: profile.bio ?? undefined,
    musicPreferences: profile.music_preferences ?? [],
    travelPreferences: profile.travel_preferences ?? [],
    universityId: profile.university_id ?? undefined,
    universityName: profile.university_name ?? undefined,
    campusId: profile.campus_id ?? undefined,
    campusName: profile.campus_name ?? undefined,
    tripsCompleted: profile.trips_completed,
    rating: profile.rating,
    vehicles: [],
  };
}

// Es el componente que envuelve toda la app
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const { login, logout } = useAppContext();
  const loginRef = useRef(login);
  const logoutRef = useRef(logout);

  const authUser = session?.user ?? null;

  useEffect(() => {
    loginRef.current = login;
    logoutRef.current = logout;
  }, [login, logout]);

  const loadProfile = useCallback(async (userId: string) => {
    let nextProfile: Profile | null = null;
    let lastError: unknown;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        nextProfile = await getProfileById(userId);
        break;
      } catch (error) {
        lastError = error;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }

    if (!nextProfile) {
      throw lastError;
    }

    setProfile(nextProfile);
    loginRef.current(profileToUser(nextProfile));
    return nextProfile;
  }, []);

  const loadProfileSafely = useCallback(
    async (userId: string) => {
      try {
        await loadProfile(userId);
      } catch {
        setProfile(null);
      }
    },
    [loadProfile],
  );

  const refreshProfile = useCallback(async () => {
    if (!authUser) {
      setProfile(null);
      return;
    }

    await loadProfile(authUser.id);
  }, [authUser, loadProfile]);

  const verifyAndLoadProfile = useCallback(
    async (userId: string) => {
      const verifiedProfile = await verifyCurrentUserUniversityEmail();

      if (verifiedProfile) {
        setProfile(verifiedProfile);
        loginRef.current(profileToUser(verifiedProfile));
        return verifiedProfile;
      }

      return loadProfile(userId);
    },
    [loadProfile],
  );

  useEffect(() => {
    let mounted = true;

    const bootstrapSession = async () => {
      const { data, error } = await supabase.auth.getSession();
      if (!mounted) return;

      if (error) {
        setSession(null);
        setProfile(null);
        logoutRef.current();
        setInitializing(false);
        return;
      }

      setSession(data.session);

      if (data.session?.user) {
        try {
          await loadProfile(data.session.user.id);
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
        logoutRef.current();
      }

      if (mounted) {
        setInitializing(false);
      }
    };

    bootstrapSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;

      if (!nextSession?.user) {
        setSession(null);
        setProfile(null);
        if (event === "SIGNED_OUT" || event === "INITIAL_SESSION") {
          logoutRef.current();
        }
        return;
      }

      setSession(nextSession);

      setTimeout(() => {
        if (!mounted) return;
        void loadProfileSafely(nextSession.user.id);
      }, 0);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile, loadProfileSafely]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setAuthLoading(true);
      try {
        const { session: nextSession } = await signInWithEmail(email, password);

        if (nextSession?.user) {
          setInitializing(true);
          await verifyAndLoadProfile(nextSession.user.id);
        }

        setSession(nextSession);
      } finally {
        setInitializing(false);
        setAuthLoading(false);
      }
    },
    [verifyAndLoadProfile],
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    try {
      const { session: nextSession } = await signInWithGoogleProvider();
      setSession(nextSession);

      if (nextSession?.user) {
        setInitializing(true);
        await verifyAndLoadProfile(nextSession.user.id);
      }
    } finally {
      setInitializing(false);
      setAuthLoading(false);
    }
  }, [verifyAndLoadProfile]);

  const signUp = useCallback(
    async (params: {
      email: string;
      password: string;
      displayName: string;
    }) => {
      setAuthLoading(true);
      try {
        const { session: nextSession } = await signUpWithEmail(params);

        if (nextSession?.user) {
          setInitializing(true);
          await verifyAndLoadProfile(nextSession.user.id);
        }

        setSession(nextSession);
      } finally {
        setInitializing(false);
        setAuthLoading(false);
      }
    },
    [verifyAndLoadProfile],
  );

  const signOut = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signOutWithSupabase();
      setSession(null);
      setProfile(null);
      logoutRef.current();
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      authUser,
      profile,
      initializing,
      authLoading,
      isAuthenticated: !!session,
      needsUniversitySetup:
        !!session &&
        !!profile &&
        (!profile.university_id || !profile.campus_id),
      signIn,
      signInWithGoogle,
      signUp,
      signOut,
      refreshProfile,
    }),
    [
      authUser,
      authLoading,
      initializing,
      profile,
      refreshProfile,
      session,
      signIn,
      signInWithGoogle,
      signOut,
      signUp,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
