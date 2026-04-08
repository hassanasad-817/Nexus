import { useEffect, useRef } from "react";
import { Animated } from "react-native";
import Svg, { Circle, Text as SvgText } from "react-native-svg";
import { useTheme } from "@/theme/ThemeContext";

type Props = {
  score: number;
  size?: number;
};

export default function LifeScoreRing({ score, size = 140 }: Props) {
  const { colors } = useTheme();
  const clamped = Math.max(0, Math.min(100, score));
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const animated = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animated, {
      toValue: clamped / 100,
      duration: 800,
      useNativeDriver: false,
    }).start();
  }, [animated, clamped]);

  const strokeColor =
    clamped >= 75
      ? colors.success
      : clamped >= 50
        ? colors.warning
        : colors.error;

  const animatedOffset = animated.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });

  const textValue = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(textValue, {
      toValue: clamped,
      duration: 800,
      useNativeDriver: false,
    }).start();
  }, [clamped, textValue]);

  const center = size / 2;

  return (
    <Svg width={size} height={size}>
      <Circle
        cx={center}
        cy={center}
        r={radius}
        stroke={colors.border}
        strokeWidth={strokeWidth}
        fill="none"
      />
      <AnimatedCircle
        cx={center}
        cy={center}
        r={radius}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${circumference}, ${circumference}`}
        strokeDashoffset={animatedOffset as unknown as number}
        rotation={-90}
        originX={center}
        originY={center}
      />
      <SvgText
        x={center}
        y={center}
        fill={colors.textPrimary}
        fontSize={28}
        fontWeight="700"
        textAnchor="middle"
        alignmentBaseline="central"
      >
        {Math.round((textValue as any)._value ?? clamped)}
      </SvgText>
      <SvgText
        x={center}
        y={center + 18}
        fill={colors.textSecondary}
        fontSize={12}
        textAnchor="middle"
      >
        /100
      </SvgText>
    </Svg>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
