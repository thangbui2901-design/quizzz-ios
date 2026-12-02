import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle, Path } from 'react-native-svg';

interface BrandLogoProps {
  size?: number;
  style?: StyleProp<ViewStyle>;
  withShadow?: boolean;
  variant?: 'default' | 'warm';
}

/**
 * Retina-sharp 0 KB SVG Quizzz Brand Mark matching the new Warm Cream + Royal Purple + Amber logo:
 * - Soft cream squircle canvas (#FCF8F0) with warm peach & pastel lilac corner accents
 * - Dimensional purple Q ring (#7732C6) with deep-indigo inner crescent & rounded pill tail (#481B8C)
 * - Golden-amber checkmark (#FFAE24) and twin energetic sparks at top-right
 */
export const BrandLogo = React.memo(function BrandLogo({
  size = 44,
  style,
  withShadow = true,
  variant = 'default',
}: BrandLogoProps) {
  const radius = Math.round(size * 0.27);
  const gradId = variant === 'warm' ? 'qRingWarm' : 'qRingDef';

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: '#FCF8F0',
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: 'rgba(72, 27, 140, 0.14)',
        },
        withShadow && styles.shadow,
        style,
      ]}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          overflow: 'hidden',
        }}
      >
        <Svg width={size} height={size} viewBox="0 0 200 200">
          <Defs>
            <LinearGradient id={gradId} x1="15%" y1="5%" x2="85%" y2="95%">
              <Stop offset="0%" stopColor="#893CE0" />
              <Stop offset="60%" stopColor="#722BC0" />
              <Stop offset="100%" stopColor="#581EA2" />
            </LinearGradient>
          </Defs>

          {/* Warm Cream Canvas + Organic Peach & Lilac Corner Waves */}
          <Rect x="0" y="0" width="200" height="200" fill="#FCF8F0" />
          <Path d="M 0 0 L 88 0 C 82 48, 36 44, 0 96 Z" fill="#FDE2BE" />
          <Path d="M 200 104 C 166 116, 152 152, 114 200 L 200 200 Z" fill="#E5D4F8" />

          {/* Dimensional Purple Q Ring */}
          <Circle cx="97" cy="100" r="48" stroke={`url(#${gradId})`} strokeWidth="26" fill="none" />
          {/* Deep Royal-Indigo Inner Shadow Crescent (bottom-left sweep) */}
          <Path
            d="M 94 52 C 58 55, 42 84, 52 119 C 61 146, 94 156, 120 143 C 92 146, 70 130, 68 103 C 66 76, 79 59, 98 54 Z"
            fill="#481B8C"
          />

          {/* Chunky Rounded Q Tail Pill */}
          <Path
            d="M 118 118 L 143 139"
            stroke="#481B8C"
            strokeWidth="26"
            strokeLinecap="round"
          />

          {/* Golden-Amber Rounded Checkmark inside Q */}
          <Path
            d="M 81 101 L 94 114 L 116 90"
            stroke="#FFAE24"
            strokeWidth="15.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />

          {/* Twin Golden-Amber Spark Droplets (top-right) */}
          <Path
            d="M 142 56 L 148 34 C 150 28, 160 30, 158 37 L 149 58 C 147 61, 141 59, 142 56 Z"
            fill="#FFAE24"
          />
          <Path
            d="M 156 67 L 173 53 C 178 49, 185 57, 179 62 L 161 73 C 157 75, 153 70, 156 67 Z"
            fill="#FFAE24"
          />
        </Svg>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  shadow: {
    shadowColor: '#481B8C',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 6,
  },
});
