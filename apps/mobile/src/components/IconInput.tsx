import React, { useState } from "react";
import { View, TextInput, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { KeyboardTypeOptions } from "react-native";

type Props = {
  icon: string;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  rightIcon?: string;
  onRightIconPress?: () => void;
  error?: string;
};

export default function IconInput({
  icon,
  placeholder,
  value,
  onChangeText,
  secureTextEntry,
  keyboardType = "default",
  autoCapitalize = "none",
  rightIcon,
  onRightIconPress,
  error,
}: Props) {
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? "#ef4444"
    : focused
    ? "#4a9eed"
    : "#D1D9E0";

  return (
    <View className="mb-3">
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          borderWidth: 1,
          borderColor,
          borderRadius: 12,
          backgroundColor: "#FFFFFF",
          paddingHorizontal: 12,
        }}
      >
        <Ionicons
          name={icon as any}
          size={18}
          color="#6B7E9A"
          style={{ marginRight: 8 }}
        />
        <TextInput
          style={{
            flex: 1,
            height: 48,
            fontSize: 16,
            color: "#0D1B2A",
          }}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {rightIcon && (
          <TouchableOpacity onPress={onRightIconPress}>
            <Ionicons
              name={rightIcon as any}
              size={18}
              color="#6B7E9A"
            />
          </TouchableOpacity>
        )}
      </View>
      {error && (
        <Text className="mt-1 text-xs text-[#ef4444]">
          {error}
        </Text>
      )}
    </View>
  );
}

