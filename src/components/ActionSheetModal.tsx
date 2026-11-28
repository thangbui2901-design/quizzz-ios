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
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppColors, MODAL_SUPPORTED_ORIENTATIONS, TYPO, hexToRgba, softShadow } from '../theme/theme';
import { HoverPillButton } from './LuxuryPrimitives';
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
 * Cross-platform iPadOS-style Frosted Action Sheet Modal (works reliably on Web, iPad & iPhone).
 */
export function ActionSheetModal({
  visible,
  title,
  subtitle,
  items,
  colors,
  onClose,
}: ActionSheetModalProps) {
  const scaleAnim = useRef(new Animated.Value(0.94)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      scaleAnim.setValue(0.94);
      opacityAnim.setValue(0);
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          speed: 24,
          bounciness: 5,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 160,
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
          backdropFilter: 'blur(10px) saturate(135%)',
          WebkitBackdropFilter: 'blur(10px) saturate(135%)',
        } as unknown as ViewStyle)
      : undefined;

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
            backgroundColor:
              Platform.OS === 'web'
                ? hexToRgba(colors.bg, colors.isDark ? 0.38 : 0.26)
                : hexToRgba(colors.bg, colors.isDark ? 0.24 : 0.16),
          },
          webBlur,
        ]}
      >
        {Platform.OS !== 'web' && (
          <BlurView intensity={24} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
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
            softShadow(colors.isDark, 'lg'),
          ]}
        >
          <View style={styles.header}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[TYPO.title3, { color: colors.text }]} numberOfLines={2}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={{ fontSize: 12.5, color: colors.textMuted }} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <HoverPillButton
              colors={colors}
              variant="subtle"
              onPress={onClose}
              contentStyle={{ width: 32, height: 32 }}
            >
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </HoverPillButton>
          </View>

          <View style={[styles.groupBox, { backgroundColor: colors.cardAlt }]}>
            {items.map((item, idx) => (
              <React.Fragment key={item.id}>
                {idx > 0 && <View style={[styles.divider, { backgroundColor: colors.separator }]} />}
                <Pressable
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
                          : hexToRgba(colors.primary, colors.isDark ? 0.12 : 0.08),
                      },
                      state.pressed && { opacity: 0.75 },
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
                          : hexToRgba(colors.primary, colors.isDark ? 0.16 : 0.12),
                      },
                    ]}
                  >
                    <Ionicons
                      name={item.icon}
                      size={16}
                      color={item.destructive ? colors.danger : colors.primary}
                    />
                  </View>
                  <Text
                    style={{
                      fontSize: 14.5,
                      fontWeight: '500',
                      color: item.destructive ? colors.danger : colors.text,
                      flex: 1,
                    }}
                  >
                    {item.label}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={15}
                    color={item.destructive ? colors.danger : colors.textMuted}
                  />
                </Pressable>
              </React.Fragment>
            ))}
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
    maxWidth: 360,
    borderRadius: 24,
    padding: 20,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  groupBox: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  iconPill: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 58,
  },
});
