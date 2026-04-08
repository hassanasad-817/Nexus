import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Modal,
  Pressable,
  FlatList,
  ScrollView,
  Animated as RNAnimated,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown, FadeOutUp } from "react-native-reanimated";
import { useAuthStore } from "@/store/auth.store";
import { useChatStore } from "@/store/chat.store";
import { sendMessage } from "@/api/agent.api";
import { getQueueStatus } from "@/sync/queue";
import { useTheme } from "@/theme/ThemeContext";

const SUGGESTIONS = [
  "What did I spend today?",
  "Am I on track with my goals?",
  "How did I sleep last night?",
  "Show my step count",
  "Set up morning briefing",
  "What can you do for me?",
];

type ChatItem =
  | { kind: "message"; id: string; role: "user" | "assistant"; content: string }
  | { kind: "tool"; id: string; label: string };

interface MessageBubbleProps {
  id: string;
  role: "user" | "assistant";
  content: string;
  onLongPress: () => void;
}

function MessageBubbleInner({
  id,
  role,
  content,
  onLongPress,
}: MessageBubbleProps) {
  const { colors } = useTheme();
  const isUser = role === "user";
  return (
    <Pressable
      onLongPress={onLongPress}
      className={`mb-2 flex-row px-4 ${
        isUser ? "justify-end" : "justify-start"
      }`}
    >
      <View
        style={{
          maxWidth: "80%",
          borderRadius: 16,
          paddingHorizontal: 12,
          paddingVertical: 8,
          backgroundColor: isUser ? colors.accent : colors.surfaceSecondary,
        }}
      >
        <Text
          style={{
            fontSize: 14,
            color: isUser ? colors.textInverse : colors.textPrimary,
          }}
        >
          {content}
          {id === "streaming" && (
            <Text style={{ color: colors.textSecondary }}> ▌</Text>
          )}
        </Text>
      </View>
    </Pressable>
  );
}

// Note: the streaming message always re-renders because its `content`
// changes on every delta, so the comparator returns false and bypasses memoization.
const MessageBubble = memo(
  MessageBubbleInner,
  (prev, next) =>
    prev.id === next.id &&
    prev.content === next.content &&
    prev.role === next.role,
);

export default function ChatScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ message?: string; mode?: string }>();
  const router = useRouter();
  const { accessToken } = useAuthStore();
  const {
    messages,
    isLoading,
    isStreaming,
    currentStreamText,
    toolsInProgress,
    addMessage,
    startStreaming,
    appendStreamDelta,
    finishStreaming,
    setToolInProgress,
    clearToolInProgress,
    loadHistory,
  } = useChatStore();
  const [input, setInput] = useState("");
  const [syncStatus, setSyncStatus] = useState<"ok" | "pending" | "error">(
    "ok",
  );
  const [showTimestamp, setShowTimestamp] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [showAutomationBanner, setShowAutomationBanner] = useState(
    params?.mode === "create_automation",
  );
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const fadeOpacity = useRef(new RNAnimated.Value(1)).current;
  const abortRef = useRef<() => void>();

  const quickActions = useMemo(
    () => [
      {
        icon: "heart-outline" as const,
        color: colors.health,
        label: "Check my health",
        message: "How have I been doing health-wise this week?",
      },
      {
        icon: "flash-outline" as const,
        color: colors.warning,
        label: "Create a reminder",
        message: "Help me set up a reminder",
      },
      {
        icon: "newspaper-outline" as const,
        color: colors.error,
        label: "Today's news",
        message: "What's happening in the news today?",
      },
      {
        icon: "wallet-outline" as const,
        color: colors.finance,
        label: "Review spending",
        message: "How much have I spent this week?",
      },
      {
        icon: "compass-outline" as const,
        color: colors.news,
        label: "Show templates",
        navigate: "/(app)/discover" as const,
      },
      {
        icon: "moon-outline" as const,
        color: colors.accent,
        label: "Sleep tracking",
        message:
          "Help me set up sleep tracking and a bedtime reminder",
      },
    ],
    [colors],
  );

  useEffect(() => {
    loadHistory(false);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setSuggestionIndex((i) => (i + 1) % SUGGESTIONS.length);
    }, 8000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fadeOpacity.setValue(0);
    RNAnimated.timing(fadeOpacity, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [suggestionIndex, fadeOpacity]);

  useEffect(() => {
    const initialMessage = params?.message;
    if (initialMessage && typeof initialMessage === "string") {
      const decoded = decodeURIComponent(initialMessage);
      setInput(decoded);
      const timer = setTimeout(() => {
        if (decoded.trim()) {
          void onSend(decoded);
        }
      }, 400);
      return () => clearTimeout(timer);
    }
    return;
  }, []);

  useEffect(() => {
    const status = getQueueStatus();
    if (status.failed > 0) setSyncStatus("error");
    else if (status.pending > 0) setSyncStatus("pending");
    else setSyncStatus("ok");
  }, [messages.length]);

  const data: ChatItem[] = useMemo(() => {
    const base: ChatItem[] = messages.map((m, idx) => ({
      kind: "message",
      id: `m-${idx}`,
      role: m.role,
      content: m.content,
    }));
    toolsInProgress.forEach((label, idx) => {
      base.push({ kind: "tool", id: `t-${label}-${idx}`, label });
    });
    if (isStreaming && currentStreamText) {
      base.push({
        kind: "message",
        id: "streaming",
        role: "assistant",
        content: currentStreamText,
      });
    }
    return base;
  }, [messages, toolsInProgress, isStreaming, currentStreamText]);

  const handleEvent = useCallback(
    (event: { type: string; data: any }) => {
      if (event.type === "text") {
        const delta = event.data?.delta ?? "";
        appendStreamDelta(delta);
      } else if (event.type === "tool_start") {
        const label =
          event.data?.tool === "create_automation"
            ? "Creating automation…"
            : "Running tool…";
        setToolInProgress(label);
      } else if (event.type === "tool_done") {
        clearToolInProgress("Creating automation…");
        clearToolInProgress("Running tool…");
      } else if (event.type === "done") {
        finishStreaming();
      }
    },
    [appendStreamDelta, setToolInProgress, clearToolInProgress, finishStreaming],
  );

  const onSend = useCallback(
    async (text?: string) => {
      const content = (text ?? input).trim();
      if (!content || isStreaming) return;
      setInput("");
      Keyboard.dismiss();
      addMessage({ role: "user", content });
      startStreaming();
      if (abortRef.current) abortRef.current();
      const cleanup = await sendMessage(content, accessToken, handleEvent);
      abortRef.current = cleanup;
    },
    [input, isStreaming, addMessage, startStreaming, accessToken, handleEvent],
  );

  const runQuickMessage = useCallback(
    (message: string) => {
      setInput(message);
      setTimeout(() => {
        void onSend(message);
      }, 100);
    },
    [onSend],
  );

  const onEndReachedTop = useCallback(() => {
    if (!isLoading) loadHistory(true);
  }, [isLoading, loadHistory]);

  const renderItem = useCallback(
    ({ item }: { item: ChatItem }) => {
      if (item.kind === "tool") {
        return (
          <Animated.View
            entering={FadeInDown.springify()}
            exiting={FadeOutUp}
            style={{
              marginBottom: 8,
              alignSelf: "center",
              borderRadius: 9999,
              backgroundColor: colors.accentLight,
              paddingHorizontal: 12,
              paddingVertical: 6,
            }}
          >
            <Text style={{ fontSize: 12, color: colors.primaryLight }}>
              {item.label}
            </Text>
          </Animated.View>
        );
      }
      return (
        <MessageBubble
          id={item.id}
          role={item.role}
          content={item.content}
          onLongPress={() =>
            setShowTimestamp(
              new Date().toLocaleTimeString(undefined, {
                hour: "2-digit",
                minute: "2-digit",
              }),
            )
          }
        />
      );
    },
    [colors],
  );

  const syncColor =
    syncStatus === "ok"
      ? colors.success
      : syncStatus === "pending"
      ? colors.warning
      : colors.error;

  const disabledSend = !input.trim() || isStreaming;

  const offset = Platform.OS === "ios" ? 60 : 0;

  const automationMode = params?.mode === "create_automation";

  const showWelcome = messages.length === 0 && !isLoading;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={offset}
    >
      <View
        style={{
          paddingTop: 40,
          paddingBottom: 8,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          backgroundColor: colors.background,
        }}
      >
        <Text style={{ fontSize: 16, fontWeight: "600", color: colors.textPrimary }}>
          Nexus
        </Text>
        <View className="absolute right-4 flex-row items-center">
          <View
            className="mr-1 h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: syncColor }}
          />
          <Text style={{ fontSize: 10, color: colors.textSecondary }}>Sync</Text>
        </View>
      </View>

      {showWelcome ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            paddingHorizontal: 24,
            paddingVertical: 24,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="items-center">
            <Ionicons
              name="hardware-chip-outline"
              size={64}
              color={colors.accent}
            />
            <Text
              style={{
                marginTop: 16,
                fontSize: 24,
                fontWeight: "700",
                color: colors.textPrimary,
              }}
            >
              What can I help with?
            </Text>
            <Text
              style={{
                marginTop: 8,
                fontSize: 15,
                color: colors.textSecondary,
                textAlign: "center",
              }}
            >
              I can set reminders, track your health, summarise news, and
              manage your automations.
            </Text>
          </View>

          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              marginTop: 24,
            }}
          >
            {quickActions.map((action) => (
              <TouchableOpacity
                key={action.label}
                activeOpacity={0.85}
                onPress={() => {
                  if ("navigate" in action && action.navigate) {
                    router.push(action.navigate);
                  } else if ("message" in action && action.message) {
                    runQuickMessage(action.message);
                  }
                }}
                style={{
                  width: "47%",
                  margin: "1.5%",
                  backgroundColor: colors.surfaceSecondary,
                  borderRadius: 14,
                  padding: 16,
                }}
              >
                <Ionicons
                  name={action.icon as React.ComponentProps<
                    typeof Ionicons
                  >["name"]}
                  size={24}
                  color={action.color}
                />
                <Text
                  style={{
                    marginTop: 8,
                    fontSize: 14,
                    fontWeight: "700",
                    color: colors.textPrimary,
                  }}
                >
                  {action.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ marginTop: 24 }}>
            <Text style={{ fontSize: 13, color: colors.textSecondary }}>
              Try asking:
            </Text>
            <RNAnimated.View style={{ opacity: fadeOpacity, marginTop: 8 }}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() =>
                  runQuickMessage(SUGGESTIONS[suggestionIndex])
                }
                style={{
                  alignSelf: "flex-start",
                  backgroundColor: colors.accentLight,
                  borderRadius: 20,
                  paddingVertical: 10,
                  paddingHorizontal: 16,
                }}
              >
                <Text style={{ fontSize: 14, color: colors.primaryLight }}>
                  {SUGGESTIONS[suggestionIndex]}
                </Text>
              </TouchableOpacity>
            </RNAnimated.View>
          </View>
        </ScrollView>
      ) : (
        <FlatList
          data={[...data].reverse()}
          inverted
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          style={{ flex: 1 }}
          onEndReached={onEndReachedTop}
          onEndReachedThreshold={0.1}
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 8 }}
        />
      )}

      <View
        style={{
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.background,
          paddingHorizontal: 12,
          paddingBottom: 16,
          paddingTop: 8,
        }}
      >
        {showAutomationBanner && (
          <View className="mb-2 flex-row items-center justify-between rounded-2xl bg-amber-500/10 px-3 py-1.5">
            <Text className="text-[11px] font-semibold text-amber-300">
              Automation mode — describe what you want to automate
            </Text>
            <TouchableOpacity
              onPress={() => setShowAutomationBanner(false)}
            >
              <Ionicons name="close" size={14} color={colors.warning} />
            </TouchableOpacity>
          </View>
        )}

        {isRecording ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              borderRadius: 16,
              backgroundColor: colors.surfaceSecondary,
              paddingHorizontal: 12,
              paddingVertical: 12,
            }}
          >
            <View className="flex-row space-x-1">
              {Array.from({ length: 10 }).map((_, i) => (
                <Animated.View
                  key={i}
                  entering={FadeInDown.springify()}
                  className="h-6 w-1 rounded-full bg-sky-400"
                />
              ))}
            </View>
            <View className="flex-row space-x-3">
              <TouchableOpacity
                onPress={() => setIsRecording(false)}
                className="rounded-full bg-slate-700 px-3 py-1.5"
              >
                <Text className="text-xs text-slate-100">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setIsRecording(false)}
                className="rounded-full bg-sky-500 px-3 py-1.5"
              >
                <Text className="text-xs font-semibold text-slate-900">
                  Use audio
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View className="flex-row items-end space-x-2">
            <TouchableOpacity
              style={{
                marginBottom: 4,
                height: 40,
                width: 40,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 9999,
                backgroundColor: colors.surfaceSecondary,
              }}
              onPress={() => setIsRecording(true)}
            >
              <Ionicons
                name={isRecording ? "mic" : "mic-outline"}
                size={24}
                color={isRecording ? colors.error : colors.textSecondary}
              />
            </TouchableOpacity>
            <View
              style={{
                flex: 1,
                borderRadius: 16,
                backgroundColor: colors.surfaceSecondary,
                paddingHorizontal: 12,
                paddingVertical: 8,
              }}
            >
              <TextInput
                style={{ maxHeight: 128, fontSize: 14, color: colors.textPrimary }}
                placeholder={
                  automationMode
                    ? "Describe an automation to create..."
                    : "Ask anything about today…"
                }
                placeholderTextColor={colors.textTertiary}
                multiline
                value={input}
                onChangeText={setInput}
                editable={!isStreaming}
              />
            </View>
            <TouchableOpacity
              disabled={disabledSend}
              onPress={() => onSend()}
              style={{
                marginBottom: 4,
                height: 40,
                width: 40,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 9999,
                backgroundColor: disabledSend ? colors.surfaceTertiary : colors.accent,
              }}
            >
              <Ionicons
                name="send"
                size={24}
                color={disabledSend ? colors.textTertiary : colors.textInverse}
              />
            </TouchableOpacity>
          </View>
        )}
      </View>

      <Modal
        visible={!!showTimestamp}
        transparent
        animationType="fade"
        onRequestClose={() => setShowTimestamp(null)}
      >
        <Pressable
          className="flex-1 items-center justify-center bg-black/40"
          onPress={() => setShowTimestamp(null)}
        >
          <View
            style={{
              borderRadius: 16,
              backgroundColor: colors.surfaceSecondary,
              paddingHorizontal: 16,
              paddingVertical: 12,
            }}
          >
            <Text style={{ fontSize: 12, color: colors.textPrimary }}>
              {showTimestamp ?? ""}
            </Text>
          </View>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

