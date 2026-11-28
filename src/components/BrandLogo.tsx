import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle, Path } from 'react-native-svg';

interface BrandLogoProps {
  size?: number;
  style?: StyleProp<ViewStyle>;
  withShadow?: boolean;
}

/**
 * Ultra-lightweight Retina-sharp SVG Quizzz Brand Mark (0 KB image asset decode!).
 * Matches `AnimatedQuizzzLogo` & App Icon geometry pixel-for-pixel.
 */
export const BrandLogo = React.memo(function BrandLogo({
  size = 44,
  style,
  withShadow = true,
}: BrandLogoProps) {
  const radius = Math.round(size * 0.26);

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: '#5420EB',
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
            <LinearGradient id="brandBg" x1="85%" y1="0%" x2="15%" y2="100%">
              <Stop offset="0%" stopColor="#8035FF" />
              <Stop offset="55%" stopColor="#5C1EEB" />
              <Stop offset="100%" stopColor="#4310CC" />
            </LinearGradient>
            <LinearGradient id="brandCheck" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#FFE94E" />
              <Stop offset="55%" stopColor="#FFC71C" />
              <Stop offset="100%" stopColor="#FF9500" />
            </LinearGradient>
          </Defs>

          <Rect x="0" y="0" width="200" height="200" fill="url(#brandBg)" />
          <Path d="M 0 0 L 76 0 C 70 46, 26 42, 0 88 Z" fill="#A563FF" opacity="0.46" />
          <Path d="M 200 96 C 166 108, 152 146, 160 200 L 200 200 Z" fill="#8B48FF" opacity="0.42" />
          <Path d="M 106 200 C 128 176, 168 172, 192 200 Z" fill="#7A38FF" opacity="0.52" />

          {/* White Q Ring + Tail */}
          <Circle cx="96" cy="96" r="44" stroke="rgba(35, 8, 118, 0.22)" strokeWidth="23" fill="none" />
          <Circle cx="96" cy="93" r="44" stroke="#FFFFFF" strokeWidth="23" fill="none" />
          <Path d="M 118 119 L 143 140" stroke="#4814D3" strokeWidth="29" strokeLinecap="round" opacity="0.5" />
          <Path d="M 118 119 L 143 140" stroke="#FFFFFF" strokeWidth="22" strokeLinecap="round" />

          {/* Golden Checkmark */}
          <Path
            d="M 78 96 L 94 111 L 119 84"
            stroke="rgba(35, 8, 118, 0.22)"
            strokeWidth="16"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <Path
            d="M 78 93 L 94 108 L 119 81"
            stroke="url(#brandCheck)"
            strokeWidth="15.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />

          {/* 3 Golden Spark Rays */}
          <Path d="M 145 50 L 151 31 C 153 26, 162 28, 160 34 L 151 52 C 149 55, 144 53, 145 50 Z" fill="#FFD538" />
          <Path d="M 157 62 L 173 47 C 177 43, 184 50, 179 55 L 162 67 C 158 69, 154 65, 157 62 Z" fill="#FFC722" />
          <Path d="M 161 76 L 177 73 C 182 73, 182 82, 177 82 L 161 80 C 158 80, 158 76, 161 76 Z" fill="#FFB314" />
        </Svg>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  shadow: {
    shadowColor: '#5420EB',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 16,
    elevation: 6,
  },
});
