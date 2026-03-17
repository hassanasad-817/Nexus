import React from "react";
import { View } from "react-native";
import { VictoryChart, VictoryLine } from "victory-native";

type Props = {
  data: number[];
  color: string;
  width: number;
  height: number;
};

export default function SparkLine({ data, color, width, height }: Props) {
  const safe = data.length ? data : [0, 0];
  const points = safe.map((y, i) => ({ x: i + 1, y }));

  return (
    <View style={{ width, height }}>
      <VictoryChart
        padding={{ top: 0, bottom: 0, left: 0, right: 0 }}
        height={height}
        width={width}
      >
        <VictoryLine
          data={points}
          style={{
            data: { stroke: color, strokeWidth: 2 },
          }}
        />
      </VictoryChart>
    </View>
  );
}

