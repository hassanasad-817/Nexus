import { useState, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from "react-native";
import { Link } from "expo-router";
import { useAuthStore } from "@/store/auth.store";
import { useTheme } from "@/theme/ThemeContext";
import type { ThemeColors } from "@/theme/colors";
import apiClient from "@/api/client";
import { createStorage } from "@/utils/storage";

const appStorage = createStorage("app");

/** Server returns active_domains (array of strings). Check if profile indicates completed onboarding. */
function profileIndicatesCompletedOnboarding(profile: unknown): boolean {
  if (!profile || typeof profile !== "object") return false;
  const p = profile as Record<string, unknown>;
  
  // Check for active_domains array — onboarding sets this
  const domains = p.active_domains;
  if (Array.isArray(domains) && domains.length > 0) {
    return true;
  }
  
  // Also check notification_prefs as a secondary indicator
  const prefs = p.notification_prefs;
  if (prefs && typeof prefs === "object" && prefs !== null) {
    return (
      "briefingTime" in prefs ||
      "style" in prefs ||
      "quietFrom" in prefs
    );
  }
  return false;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    flex: { flex: 1, backgroundColor: colors.background },
    container: {
      flex: 1,
      justifyContent: "center",
      paddingHorizontal: 24,
      paddingBottom: 48,
    },
    title: {
      fontSize: 32,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 8,
    },
    subtitle: {
      fontSize: 16,
      color: colors.textSecondary,
      marginBottom: 32,
    },
    input: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontSize: 16,
      color: colors.textPrimary,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    error: {
      color: colors.error,
      marginBottom: 12,
      fontSize: 14,
    },
    button: {
      backgroundColor: colors.accent,
      borderRadius: 12,
      paddingVertical: 16,
      alignItems: "center",
      marginTop: 8,
    },
    buttonDisabled: { opacity: 0.7 },
    buttonText: {
      color: colors.textInverse,
      fontSize: 16,
      fontWeight: "600",
    },
    footer: {
      flexDirection: "row",
      justifyContent: "center",
      marginTop: 24,
      alignItems: "center",
    },
    muted: { color: colors.textSecondary, fontSize: 15 },
    link: { color: colors.accent, fontSize: 15, fontWeight: "600" },
  });
}

export default function SignInScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { login, error, isLoading } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const busy = submitting || isLoading;

  async function handleSignIn() {
    setSubmitting(true);
    try {
      const ok = await login(email.trim(), password);
      if (!ok) return;

      // Existing accounts: mark onboarding complete when the profile shows domains or prefs
      // (new sign-ups still go through onboarding until notifications step sets the flag).
      try {
        const res = await apiClient.get<{ profile: unknown }>("/user/profile");
        const profile = res.data?.profile;
        if (profileIndicatesCompletedOnboarding(profile)) {
          appStorage.set("onboarding:complete", true);
        }
      } catch {
        // ignore profile fetch errors; guard will rely on stored flag / onboarding flow
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.container}>
        <Text style={styles.title}>Nexus</Text>
        <Text style={styles.subtitle}>Sign in to continue</Text>

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          editable={!busy}
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor={colors.textSecondary}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          editable={!busy}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={[styles.button, busy && styles.buttonDisabled]}
          onPress={() => void handleSignIn()}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator color={colors.textInverse} />
          ) : (
            <Text style={styles.buttonText}>Sign in</Text>
          )}
        </Pressable>

        <View style={styles.footer}>
          <Text style={styles.muted}>No account? </Text>
          <Link href="/register" asChild>
            <Pressable>
              <Text style={styles.link}>Create one</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
