import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/constants/theme';

const DIRECTIONS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

const RINGS = [3, 6];

type OutlinedNumeralProps = {
  value: string;
};

/**
 * Black serif numeral with a hard white edge.
 * React Native Text has one blur shadow and no text-stroke, so the edge is
 * extra copies of the same glyph shifted on two rings. That paints the same
 * on iOS and web.
 */
export function OutlinedNumeral({ value }: OutlinedNumeralProps) {
  const copies = RINGS.flatMap((radius) =>
    DIRECTIONS.map(([x, y]) => ({
      key: `${radius}:${x}:${y}`,
      x: x * radius,
      y: y * radius,
    }))
  );

  return (
    <View style={styles.wrap} accessibilityRole="text" accessibilityLabel={value}>
      {copies.map((copy) => (
        <Text
          key={copy.key}
          accessible={false}
          importantForAccessibility="no"
          style={[
            styles.numeral,
            styles.stroke,
            { transform: [{ translateX: copy.x }, { translateY: copy.y }] },
          ]}
        >
          {value}
        </Text>
      ))}
      <Text accessible={false} style={[styles.numeral, styles.fill]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'visible',
  },
  numeral: {
    fontFamily: fonts.displayBold,
    fontSize: 96,
    lineHeight: 112,
    letterSpacing: -1,
    color: colors.foreground,
    textAlign: 'center',
  },
  stroke: {
    position: 'absolute',
    left: 0,
    top: 0,
    color: '#FFFFFF',
  },
  fill: {
    zIndex: 1,
  },
});
