import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import Ionicons from './AppIcon';
import { AppColors, MODAL_SUPPORTED_ORIENTATIONS, hexToRgba, softShadow } from '../theme/theme';
import { haptics } from '../utils/haptics';

export interface ActionSheetItem {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  destructive?: boolean;
  onPress: () => void;
}

interface ActionSheetModalProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  items: ActionSheetItem[];
  colors: AppColors;
  onClose: () => void;
}

/**
 * Refined macOS / Linear-Grade Floating Popover Action Sheet:
 * - Zero nested boxes, zero clunky chevrons, zero borders
 * - Generous touch targets with silky hover fills & semantic destructive spacing
 */
export function ActionSheetModal({
  visible,
  title,
  subtitle,
  items,
  colors,
  onClose,
}: ActionSheetModalProps) {
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      scaleAnim.setValue(0.95);
      opacityAnim.setValue(0);
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          speed: 26,
          bounciness: 5,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 150,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  const webBlur: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(14px) saturate(140%)',
          WebkitBackdropFilter: 'blur(14px) saturate(140%)',
        } as unknown as ViewStyle)
      : undefined;

  const normalItems = items.filter(i => !i.destructive);
  const destructiveItems = items.filter(i => i.destructive);

  const renderRow = (item: ActionSheetItem) => (
    <Pressable
      key={item.id}
      onPress={() => {
        haptics.playSelect();
        onClose();
        setTimeout(() => item.onPress(), 60);
      }}
      style={state => {
        const hovered = Boolean((state as { hovered?: boolean }).hovered);
        return [
          styles.actionRow,
          hovered && {
            backgroundColor: item.destructive
              ? colors.dangerSoft
              : colors.isDark
              ? 'rgba(255,255,255,0.07)'
              : 'rgba(15,23,42,0.045)',
          },
          state.pressed && { opacity: 0.72, transform: [{ scale: 0.99 }] },
          Platform.OS === 'web'
            ? ({
                cursor: 'pointer',
                transition: 'background-color 140ms ease',
              } as unknown as ViewStyle)
            : undefined,
        ];
      }}
    >
      <View
        style={[
          styles.iconPill,
          {
            backgroundColor: item.destructive
              ? colors.dangerSoft
              : hexToRgba(colors.primary, colors.isDark ? 0.16 : 0.1),
          },
        ]}
      >
        <Ionicons
          name={item.icon}
          size={17}
          color={item.destructive ? colors.danger : colors.primary}
        />
      </View>
      <Text
        style={{
          fontSize: 15,
          fontWeight: item.destructive ? '600' : '500',
          color: item.destructive ? colors.danger : colors.text,
          flex: 1,
          letterSpacing: -0.15,
        }}
      >
        {item.label}
      </Text>
    </Pressable>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.overlay,
          {
            backgroundColor: colors.isDark
              ? 'rgba(0, 0, 0, 0.52)'
              : 'rgba(15, 23, 42, 0.24)',
          },
          webBlur,
        ]}
      >
        {Platform.OS !== 'web' && (
          <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
        )}
        <Pressable style={styles.absFill} onPress={onClose} />

        <Animated.View
          style={[
            styles.sheetCard,
            {
              backgroundColor: colors.card,
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
            Platform.OS === 'web'
              ? ({
                  boxShadow: colors.isDark
                    ? '0 24px 60px -12px rgba(0,0,0,0.78)'
                    : '0 24px 60px -16px rgba(15,23,42,0.18), 0 4px 12px rgba(15,23,42,0.05)',
                } as unknown as ViewStyle)
              : softShadow(colors.isDark, 'lg'),
          ]}
        >
          {/* Clean Header */}
          <View style={styles.header}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text
                style={{
                  fontSize: 17.5,
                  fontWeight: '700',
                  color: colors.text,
                  letterSpacing: -0.35,
                }}
                numberOfLines={2}
              >
                {title}
              </Text>
              {subtitle ? (
                <Text style={{ fontSize: 13, color: colors.textMuted }} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>

            <Pressable
              onPress={() => {
                haptics.playSelect();
                onClose();
              }}
              hitSlop={8}
              style={({ pressed }) => [
                styles.closeBtn,
                {
                  backgroundColor: colors.cardAlt,
                  opacity: pressed ? 0.65 : 1,
                },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Clean Borderless Menu Stack */}
          <View style={styles.menuList}>
            {normalItems.map(renderRow)}

            {normalItems.length > 0 && destructiveItems.length > 0 && (
              <View style={[styles.sectionGapDivider, { backgroundColor: colors.separator }]} />
            )}

            {destructiveItems.map(renderRow)}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  absFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sheetCard: {
    width: '100%',
    maxWidth: 350,
    borderRadius: 24,
    padding: 18,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 6,
    paddingTop: 2,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuList: {
    gap: 3,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingHorizontal: 10,
    paddingVertical: 11,
    borderRadius: 14,
  },
  iconPill: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionGapDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 6,
    marginHorizontal: 10,
  },
});
