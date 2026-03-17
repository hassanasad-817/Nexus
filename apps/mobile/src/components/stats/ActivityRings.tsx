import React, { memo, useEffect, useRef, useState } from "react";
import { View, Text, Animated } from "react-native";
import Svg, { Circle, Path, G, Text as SvgText } from "react-native-svg";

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

  return (
    <View className="items-center">
      <Svg width={200} height={200}>
        <G>
          <Circle
            cx={cx}
            cy={cy}
            r={outerR}
            stroke="#E9ECEF"
            strokeWidth={14}
            fill="none"
          />
          <Circle
            cx={cx}
            cy={cy}
            r={midR}
            stroke="#E9ECEF"
            strokeWidth={14}
            fill="none"
          />
          <Circle
            cx={cx}
            cy={cy}
            r={innerR}
            stroke="#E9ECEF"
            strokeWidth={14}
            fill="none"
          />

          <Path
            d={describeArc(cx, cy, outerR, stepsLive)}
            stroke="#22c55e"
            strokeWidth={14}
            fill="none"
            strokeLinecap="round"
          />
          <Path
            d={describeArc(cx, cy, midR, activeLive)}
            stroke="#4a9eed"
            strokeWidth={14}
            fill="none"
            strokeLinecap="round"
          />
          <Path
            d={describeArc(cx, cy, innerR, workoutLive)}
            stroke="#f59e0b"
            strokeWidth={14}
            fill="none"
            strokeLinecap="round"
          />

          <SvgText
            x={cx}
            y={cy - 6}
            fontSize={14}
            fontWeight="600"
            fill="#0D1B2A"
            textAnchor="middle"
          >
            {steps}
          </SvgText>
          <SvgText
            x={cx}
            y={cy + 8}
            fontSize={10}
            fill="#6B7280"
            textAnchor="middle"
          >
            steps
          </SvgText>
        </G>
      </Svg>
      <View className="mt-2 flex-row justify-between px-4 w-full">
        <View className="items-center">
          <Text className="text-xs font-semibold text-[#0D1B2A]">
            {Math.round(activeMinutes)}
          </Text>
          <Text className="text-[11px] text-slate-500">active min</Text>
        </View>
        <View className="items-center">
          <Text className="text-xs font-semibold text-[#0D1B2A]">
            {workoutCount}
          </Text>
          <Text className="text-[11px] text-slate-500">workouts</Text>
        </View>
      </View>
    </View>
  );
}

const ActivityRings = memo(ActivityRingsInner);

export default ActivityRings;

