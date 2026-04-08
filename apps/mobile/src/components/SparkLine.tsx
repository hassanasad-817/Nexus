import { View } from "react-native";
import { CartesianChart, Line } from "victory-native";

type Props = {
  data: number[];
  color: string;
  width: number;
  height: number;
};

export default function SparkLine({ data, color, width, height }: Props) {
  const safe = data.length ? data : [0, 0];
  const chartData = safe.map((y, i) => ({ x: i + 1, y }));

  return (
    <View style={{ width, height }}>
      <CartesianChart
        data={chartData}
        xKey="x"
        yKeys={["y"]}
        padding={{ top: 4, bottom: 4, left: 4, right: 4 }}
      >
        {({ points }) => (
          <Line points={points.y} color={color} strokeWidth={2} />
        )}
      </CartesianChart>
    </View>
  );
}

