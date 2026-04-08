import { memo, useEffect, useRef, useState, useMemo } from "react";
import { View, Text, Animated, StyleSheet } from "react-native";
import Svg, { Circle, Path, G, Text as SvgText } from "react-native-svg";
import { useTheme } from "@/theme/ThemeContext";

type Props = {
  steps: number;
  stepGoal: number;
  activeMinutes: number;
  workoutCount: number;
};

function useArcProgress(target: number, duration = 800) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: target,
      duration,
      useNativeDriver: false,
    }).start();
  }, [target]);
  return anim;
}

function describeArc(cx: number, cy: number, r: number, progress: number): string {
  const clampedProgress = Math.min(Math.max(progress, 0), 0.9999);
  const startAngle = -Math.PI / 2;
  const endAngle = startAngle + clampedProgress * 2 * Math.PI;
  const x1 = cx + r * Math.cos(startAngle);
  const y1 = cy + r * Math.sin(startAngle);
  const x2 = cx + r * Math.cos(endAngle);
  const y2 = cy + r * Math.sin(endAngle);
  const largeArc = clampedProgress > 0.5 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
}

function ActivityRingsInner({
  steps,
  stepGoal,
  activeMinutes,
  workoutCount,
}: Props) {
  const { colors } = useTheme();
  const cx = 100;
  const cy = 100;

  const stepsProgress = Math.min(stepGoal > 0 ? steps / stepGoal : 0, 1);
  const activeProgress = Math.min(activeMinutes / 30, 1);
  const workoutProgress = Math.min(workoutCount / 3, 1);

  const stepsAnim = useArcProgress(stepsProgress);
  const activeAnim = useArcProgress(activeProgress);
  const workoutAnim = useArcProgress(workoutProgress);

  const [stepsLive, setStepsLive] = useState(0);
  const [activeLive, setActiveLive] = useState(0);
  const [workoutLive, setWorkoutLive] = useState(0);

  useEffect(() => {
    const id = stepsAnim.addListener(({ value }) => setStepsLive(value));
    return () => stepsAnim.removeListener(id);
  }, [stepsAnim]);
  useEffect(() => {
    const id = activeAnim.addListener(({ value }) => setActiveLive(value));
    return () => activeAnim.removeListener(id);
  }, [activeAnim]);
  useEffect(() => {
    const id = workoutAnim.addListener(({ value }) => setWorkoutLive(value));
    return () => workoutAnim.removeListener(id);
  }, [workoutAnim]);

  const outerR = 80;
  const midR = 62;
  const innerR = 44;

  const statStyle = useMemo(
    () => [styles.stat, { color: colors.textPrimary }],
    [colors.textPrimary],
  );
  const subStyle = useMemo(
    () => [styles.sub, { color: colors.textSecondary }],
    [colors.textSecondary],
  );

  return (
    <View className="items-center">
      <Svg width={200} height={200}>
        <G>
          <Circle
            cx={cx}
            cy={cy}
            r={outerR}
            stroke={colors.border}
            strokeWidth={14}
            fill="none"
          />
          <Circle
            cx={cx}
            cy={cy}
            r={midR}
            stroke={colors.border}
            strokeWidth={14}
            fill="none"
          />
          <Circle
            cx={cx}
            cy={cy}
            r={innerR}
            stroke={colors.border}
            strokeWidth={14}
            fill="none"
          />

          <Path
            d={describeArc(cx, cy, outerR, stepsLive)}
            stroke={colors.success}
            strokeWidth={14}
            fill="none"
            strokeLinecap="round"
          />
          <Path
            d={describeArc(cx, cy, midR, activeLive)}
            stroke={colors.accent}
            strokeWidth={14}
            fill="none"
            strokeLinecap="round"
          />
          <Path
            d={describeArc(cx, cy, innerR, workoutLive)}
            stroke={colors.warning}
            strokeWidth={14}
            fill="none"
            strokeLinecap="round"
          />

          <SvgText
            x={cx}
            y={cy - 6}
            fontSize={14}
            fontWeight="600"
            fill={colors.textPrimary}
            textAnchor="middle"
          >
            {steps}
          </SvgText>
          <SvgText
            x={cx}
            y={cy + 8}
            fontSize={10}
            fill={colors.textSecondary}
            textAnchor="middle"
          >
            steps
          </SvgText>
        </G>
      </Svg>
      <View className="mt-2 w-full flex-row justify-between px-4">
        <View className="items-center">
          <Text style={statStyle}>{Math.round(activeMinutes)}</Text>
          <Text style={subStyle}>active min</Text>
        </View>
        <View className="items-center">
          <Text style={statStyle}>{workoutCount}</Text>
          <Text style={subStyle}>workouts</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stat: {
    fontSize: 12,
    fontWeight: "600",
  },
  sub: {
    fontSize: 11,
  },
});

const ActivityRings = memo(ActivityRingsInner);

export default ActivityRings;
