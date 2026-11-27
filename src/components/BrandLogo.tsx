import React from 'react';
import { View, Image, StyleSheet, StyleProp, ViewStyle } from 'react-native';

const LOGO_SOURCE = require('../../assets/logo.jpg');

interface BrandLogoProps {
  size?: number;
  style?: StyleProp<ViewStyle>;
  withShadow?: boolean;
}

/**
 * Renders the Quizzz logo inside a clean iOS squircle mask,
 * slightly scaling the source JPG (1.08x) so the black outer corners
 * are completely clipped out on light & dark minimalist surfaces.
 */
export function BrandLogo({ size = 44, style, withShadow = true }: BrandLogoProps) {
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
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Image
          source={LOGO_SOURCE}
          resizeMode="cover"
          style={{
            width: size * 1.09,
            height: size * 1.09,
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    shadowColor: '#5420EB',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 16,
    elevation: 6,
  },
});
