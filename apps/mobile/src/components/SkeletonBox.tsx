import { useEffect, useRef } from "react";
import { Animated, ViewStyle, type StyleProp } from "react-native";

type Props = {
  width: number | string;
  height: number;
  borderRadius?: number;
  style?: ViewStyle;
};

export default function SkeletonBox({
  width,
  height,
  borderRadius = 12,
  style,
}: Props) {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.8,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.4,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [opacity]);

  return (
    <Animated.View
      style={
        [
          {
            width,
            height,
            borderRadius,
            backgroundColor: "#E9ECEF",
            opacity,
          },
          style,
        ] as StyleProp<ViewStyle>
      }
    />
  );
}

