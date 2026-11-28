import React from 'react';
import { View, Platform, StyleSheet, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppColors } from '../theme/theme';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(99, 102, 241, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Whisper-subtle atmospheric top sheen — adds refined warmth & depth
 * without making the background look foggy or overly glassy.
 */
export const AmbientBackdrop = React.memo(function AmbientBackdrop({ colors }: { colors: AppColors }) {
  const webWash: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          background: colors.isDark
            ? `radial-gradient(760px circle at 20% 0%, ${hexToRgba(colors.primary, 0.08)}, transparent 65%), radial-gradient(640px circle at 85% 4%, ${hexToRgba(colors.info, 0.05)}, transparent 60%)`
            : `radial-gradient(760px circle at 20% 0%, ${hexToRgba(colors.primary, 0.06)}, transparent 65%)`,
        } as unknown as ViewStyle)
      : undefined;

  if (Platform.OS === 'web') {
    return <View pointerEvents="none" style={[styles.fill, webWash]} />;
  }

  return (
    <View pointerEvents="none" style={styles.fill}>
      <LinearGradient
        colors={[
          hexToRgba(colors.primary, colors.isDark ? 0.07 : 0.05),
          'rgba(0,0,0,0)',
        ]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 0.45 }}
        style={styles.topWash}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  topWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 260,
  },
});
