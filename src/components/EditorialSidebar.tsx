import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Animated,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from './AppIcon';
import { BrandLogo } from './BrandLogo';
import { MainTab, Quiz, Subject } from '../types';
import { AppColors, hexToRgba, resolveSubjectIonicon, softShadow } from '../theme/theme';
import { DockTabItem } from './FloatingGlassDock';
import { getGlobalReduceMotion } from './AnimatedPrimitives';
import { haptics } from '../utils/haptics';

interface EditorialSidebarProps {
  tabs: DockTabItem[];
  activeTab: MainTab;
  subjects: Subject[];
  quizzes?: Quiz[];
  selectedSubjectId: string | null;
  revisionBadgeCount: number;
  colors: AppColors;
  onSelectTab: (tab: MainTab) => void;
  onSelectSubject: (subjectId: string) => void;
  onOpenSpotlight: () => void;
  onOpenQuickImport: () => void;
  onToggleThemeRipple: (origin?: { x?: number; y?: number }) => void;
}

/**
 * Refined macOS Sonoma / Arc / Linear-Grade Floating Pill Sidebar:
 * - Elevated tactile Search pill & floating active navigation cards
 * - Contextual colored subject icons + live quiz counts
 * - Soft gradient primary Import CTA at bottom
 */
export function EditorialSidebar({
  tabs,
  activeTab,
  subjects,
  quizzes = [],
  selectedSubjectId,
  revisionBadgeCount,
  colors,
  onSelectTab,
  onSelectSubject,
  onOpenSpotlight,
  onOpenQuickImport,
  onToggleThemeRipple,
}: EditorialSidebarProps) {
  const insets = useSafeAreaInsets();
  const [navLayouts, setNavLayouts] = useState<Record<string, { y: number; height: number }>>({});
  const navPillY = useRef(new Animated.Value(0)).current;
  const navPillOpacity = useRef(new Animated.Value(0)).current;
  const navInitialized = useRef(false);

  const activeMainTabId = selectedSubjectId !== null && activeTab === 'exam' ? null : activeTab;

  useEffect(() => {
    const rect = activeMainTabId ? navLayouts[activeMainTabId] : undefined;
    if (!rect) {
      Animated.timing(navPillOpacity, {
        toValue: 0,
        duration: getGlobalReduceMotion() ? 0 : 140,
        useNativeDriver: true,
      }).start();
      return;
    }
    if (!navInitialized.current || getGlobalReduceMotion()) {
      navInitialized.current = true;
      navPillY.setValue(rect.y);
      navPillOpacity.setValue(1);
      return;
    }
    Animated.parallel([
      Animated.spring(navPillY, {
        toValue: rect.y,
        speed: 28,
        bounciness: 5,
        useNativeDriver: true,
      }),
      Animated.timing(navPillOpacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start();
  }, [activeMainTabId, navLayouts]);

  const quizCountBySubject = useMemo(() => {
    const map: Record<string, number> = {};
    quizzes.forEach(q => {
      map[q.subjectId] = (map[q.subjectId] || 0) + 1;
    });
    return map;
  }, [quizzes]);

  const hoverBg = colors.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.045)';

  const activePillShadow: ViewStyle =
    Platform.OS === 'web'
      ? ({
          boxShadow: colors.isDark
            ? '0 4px 14px -4px rgba(0,0,0,0.6)'
            : '0 4px 14px -4px rgba(15,23,42,0.09), 0 1px 2px rgba(15,23,42,0.04)',
        } as unknown as ViewStyle)
      : softShadow(colors.isDark, 'sm');

  return (
    <View
      style={[
        styles.sidebar,
        {
          backgroundColor: colors.sidebarBg,
          paddingTop: Math.max(insets.top + 18, 22),
          paddingBottom: Math.max(insets.bottom + 16, 18),
        },
      ]}
    >
      {/* Brand Row + Smooth Theme Switcher */}
      <View style={styles.brandRow}>
        <Pressable
          onPress={() => {
            haptics.playSelect();
            onSelectTab('exam');
          }}
          style={[
            styles.brandLeft,
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
          ]}
        >
          <BrandLogo size={38} dockTarget />
          <View>
            <Text
              style={{
                fontSize: 18.5,
                fontWeight: '800',
                color: colors.text,
                letterSpacing: -0.5,
              }}
            >
              Quizzz
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={e => {
            const ne = e.nativeEvent as { pageX?: number; pageY?: number };
            haptics.playSelect();
            onToggleThemeRipple(
              typeof ne.pageX === 'number' && typeof ne.pageY === 'number'
                ? { x: ne.pageX, y: ne.pageY }
                : undefined
            );
          }}
          hitSlop={6}
          style={({ pressed }) => [
            styles.themeIconBtn,
            {
              backgroundColor: colors.card,
              opacity: pressed ? 0.65 : 1,
            },
            activePillShadow,
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
          ]}
        >
          <Ionicons
            name={colors.isDark ? 'sunny-outline' : 'moon-outline'}
            size={16}
            color={colors.isDark ? '#FF9F0A' : colors.primary}
          />
        </Pressable>
      </View>

      {/* Tactile Elevated Search Pill */}
      <Pressable
        onPress={() => {
          haptics.playSelect();
          onOpenSpotlight();
        }}
        style={state => {
          const hovered = Boolean((state as { hovered?: boolean }).hovered);
          return [
            styles.searchBox,
            {
              backgroundColor: colors.card,
              opacity: hovered ? 0.96 : 1,
              transform: [{ scale: hovered ? 1.008 : 1 }],
            },
            activePillShadow,
            Platform.OS === 'web'
              ? ({ cursor: 'pointer', transition: 'transform 140ms ease' } as unknown as ViewStyle)
              : undefined,
          ];
        }}
      >
        <Ionicons name="search-outline" size={16} color={colors.textMuted} />
        <Text style={{ fontSize: 14, color: colors.textMuted, flex: 1 }}>Tìm nhanh...</Text>
        <View style={[styles.kbdChip, { backgroundColor: colors.cardAlt }]}>
          <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}>⌘K</Text>
        </View>
      </Pressable>

      {/* Primary Navigation (Smooth Spring-Gliding Active Pill) */}
      <View style={styles.sectionBlock}>
        <View style={{ gap: 4, position: 'relative' }}>
          {activeMainTabId && navLayouts[activeMainTabId] && (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 0,
                  height: navLayouts[activeMainTabId].height,
                  borderRadius: 13,
                  backgroundColor: colors.card,
                  opacity: navPillOpacity,
                  transform: [{ translateY: navPillY }],
                },
                activePillShadow,
              ]}
            />
          )}

          {tabs.map(tab => {
            const active =
              activeTab === tab.id && !(tab.id === 'exam' && selectedSubjectId !== null);
            const iconTint =
              tab.id === 'revision'
                ? colors.warning
                : tab.id === 'history'
                ? colors.success
                : colors.primary;

            return (
              <Pressable
                key={tab.id}
                onLayout={e => {
                  const { y, height } = e.nativeEvent.layout;
                  setNavLayouts(prev => {
                    const cur = prev[tab.id];
                    if (cur && Math.abs(cur.y - y) < 0.5 && Math.abs(cur.height - height) < 0.5) {
                      return prev;
                    }
                    return { ...prev, [tab.id]: { y, height } };
                  });
                }}
                onPress={() => {
                  haptics.playSelect();
                  onSelectTab(tab.id);
                }}
                style={state => {
                  const hovered = Boolean((state as { hovered?: boolean }).hovered);
                  return [
                    styles.navItem,
                    !active && hovered ? { backgroundColor: hoverBg } : undefined,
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
                    styles.navIconWrap,
                    {
                      backgroundColor: active
                        ? hexToRgba(iconTint, colors.isDark ? 0.22 : 0.13)
                        : 'transparent',
                    },
                  ]}
                >
                  <Ionicons
                    name={active ? tab.activeIcon : tab.icon}
                    size={17}
                    color={active ? iconTint : colors.textSecondary}
                  />
                </View>

                <Text
                  style={{
                    fontSize: 14.5,
                    fontWeight: active ? '700' : '500',
                    color: active ? colors.text : colors.textSecondary,
                    flex: 1,
                    letterSpacing: -0.2,
                  }}
                >
                  {tab.id === 'exam' ? 'Thư viện' : tab.label}
                </Text>

                {tab.id === 'revision' && revisionBadgeCount > 0 && (
                  <View
                    style={[
                      styles.countPill,
                      {
                        backgroundColor: active
                          ? colors.danger
                          : colors.dangerSoft,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: active ? '#FFFFFF' : colors.danger,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {revisionBadgeCount}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Subjects List with Smart Contextual Icons & Quiz Counts */}
      <View style={[styles.sectionBlock, { flex: 1, minHeight: 0 }]}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>MÔN HỌC</Text>
          <Text
            style={{
              fontSize: 11.5,
              fontWeight: '600',
              color: colors.textMuted,
              fontVariant: ['tabular-nums'],
            }}
          >
            {subjects.length}
          </Text>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 3, paddingBottom: 14 }}
        >
          {subjects.map(sub => {
            const isSelected = activeTab === 'exam' && selectedSubjectId === sub.id;
            const subColor = sub.color || colors.primary;
            const subIcon = resolveSubjectIonicon(
              sub.icon,
              sub.name
            ) as keyof typeof Ionicons.glyphMap;
            const qzCount = quizCountBySubject[sub.id] || 0;

            return (
              <Pressable
                key={sub.id}
                onPress={() => {
                  haptics.playSelect();
                  onSelectSubject(sub.id);
                }}
                style={state => {
                  const hovered = Boolean((state as { hovered?: boolean }).hovered);
                  return [
                    styles.bookItem,
                    isSelected
                      ? [{ backgroundColor: colors.card }, activePillShadow]
                      : hovered
                      ? { backgroundColor: hoverBg }
                      : undefined,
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
                    styles.subSquircle,
                    {
                      backgroundColor: isSelected
                        ? subColor
                        : hexToRgba(subColor, colors.isDark ? 0.2 : 0.13),
                    },
                  ]}
                >
                  <Ionicons
                    name={subIcon}
                    size={13.5}
                    color={isSelected ? '#FFFFFF' : subColor}
                  />
                </View>

                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: isSelected ? '600' : '500',
                    color: isSelected ? colors.text : colors.textSecondary,
                    flex: 1,
                    letterSpacing: -0.15,
                  }}
                  numberOfLines={1}
                >
                  {sub.name}
                </Text>

                {qzCount > 0 && (
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: isSelected ? subColor : colors.textMuted,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {qzCount}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Rich Gradient Import CTA */}
      <Pressable
        onPress={() => {
          haptics.playSelect();
          onOpenQuickImport();
        }}
        style={({ pressed }) => [
          styles.importBtnWrap,
          { opacity: pressed ? 0.86 : 1 },
          Platform.OS === 'web'
            ? ({
                cursor: 'pointer',
                boxShadow: `0 8px 20px -6px ${hexToRgba(colors.primary, 0.5)}`,
              } as unknown as ViewStyle)
            : {
                shadowColor: colors.primary,
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.3,
                shadowRadius: 12,
                elevation: 4,
              },
        ]}
      >
        <LinearGradient
          colors={[hexToRgba(colors.primary, 0.88), colors.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.importBtn}
        >
          <Ionicons name="cloud-upload-outline" size={17} color="#FFFFFF" />
          <Text style={{ fontSize: 14, fontWeight: '700', color: '#FFFFFF', letterSpacing: -0.1 }}>
            Import đề mới
          </Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: 262,
    paddingHorizontal: 16,
    gap: 18,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  themeIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    height: 42,
    paddingHorizontal: 13,
    borderRadius: 14,
  },
  kbdChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    marginBottom: 2,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 44,
    paddingHorizontal: 10,
    borderRadius: 14,
  },
  navIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPill: {
    minWidth: 24,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 40,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  subSquircle: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importBtnWrap: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 14,
  },
});
