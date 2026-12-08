import { StyleSheet, View } from 'react-native';
import Svg, { Path, Text as SvgText } from 'react-native-svg';

import { DIGIT_GLYPHS } from '@/components/outlinedDigits';
import { colors, fonts } from '@/constants/theme';

const EM = 1000;
const NUMERAL_SIZE = 72;
const NUMERAL_STROKE = 200;

type OutlinedTextProps = {
  value: string;
  fontFamily?: string;
  fontSize?: number;
  lineHeight?: number;
  letterSpacing?: number;
};

/** White rounded stroke behind the fill so the edge follows the glyph. */
export function OutlinedText({
  value,
  fontFamily = fonts.displayBold,
  fontSize = 32,
  lineHeight = 40,
  letterSpacing = -0.5,
}: OutlinedTextProps) {
  const stroke = Math.max(4, fontSize * 0.18);
  const pad = stroke;
  const width = fontSize * value.length * 0.85 + pad * 2;
  const height = lineHeight + pad;
  const y = fontSize * 0.82 + pad * 0.35;

  return (
    <View
      style={{ width, height, overflow: 'visible' }}
      accessibilityRole="text"
      accessibilityLabel={value}
    >
      <Svg width={width} height={height}>
        <SvgText
          x={pad}
          y={y}
          fontFamily={fontFamily}
          fontSize={fontSize}
          letterSpacing={letterSpacing}
          stroke="#FFFFFF"
          strokeWidth={stroke}
          strokeLinejoin="round"
          strokeLinecap="round"
          fill="none"
        >
          {value}
        </SvgText>
        <SvgText
          x={pad}
          y={y}
          fontFamily={fontFamily}
          fontSize={fontSize}
          letterSpacing={letterSpacing}
          fill={colors.foreground}
        >
          {value}
        </SvgText>
      </Svg>
    </View>
  );
}

function OutlinedDigit({
  value,
  size,
}: {
  value: string;
  size: number;
}) {
  const glyph = DIGIT_GLYPHS[value];
  if (!glyph) return null;

  const scale = size / EM;
  const pad = (NUMERAL_STROKE / 2) * scale + 4;
  const width = (glyph.xMax - glyph.xMin) * scale + pad * 2;
  const height = (glyph.yMax - glyph.yMin) * scale + pad * 2;
  const tx = pad / scale - glyph.xMin;
  const ty = pad / scale + glyph.yMax;
  const stroke = NUMERAL_STROKE;

  return (
    <Svg
      width={width}
      height={height}
      viewBox={`0 0 ${width / scale} ${height / scale}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path
        d={glyph.d}
        transform={`translate(${tx} ${ty}) scale(1 -1)`}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={stroke}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <Path
        d={glyph.d}
        transform={`translate(${tx} ${ty}) scale(1 -1)`}
        fill={colors.foreground}
      />
    </Svg>
  );
}

export function OutlinedNumeral({ value }: { value: string }) {
  return (
    <View style={styles.row} accessibilityRole="text" accessibilityLabel={value}>
      {value.split('').map((digit, index) => (
        <OutlinedDigit key={`${digit}-${index}`} value={digit} size={NUMERAL_SIZE} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    overflow: 'visible',
  },
});
