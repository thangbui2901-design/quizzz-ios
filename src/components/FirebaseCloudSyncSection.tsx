import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import Ionicons from './AppIcon';
import { AppSettings } from '../types';
import { AppColors, hexToRgba } from '../theme/theme';
import {
  firebaseSyncService,
  parseFirebaseConfigInput,
  CloudSyncStatus,
} from '../services/firebaseSync';
import { HoverPillButton } from './LuxuryPrimitives';
import { haptics } from '../utils/haptics';

interface FirebaseCloudSyncSectionProps {
  colors: AppColors;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onReloadAll: () => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

const WEB_INPUT_CLEAN: ViewStyle | undefined =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as ViewStyle)
    : undefined;

function formatSyncTime(ts?: number): string {
  if (!ts) return 'Chưa đồng bộ';
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} · ${dd}/${mo}`;
}

export function FirebaseCloudSyncSection({
  colors,
  settings,
  onUpdateSettings,
  onReloadAll,
  showToast,
}: FirebaseCloudSyncSectionProps) {
  const [status, setStatus] = useState<CloudSyncStatus>({
    configured: false,
    projectId: null,
    userEmail: null,
    uid: null,
  });
  const [configOpen, setConfigOpen] = useState(false);
  const [configRaw, setConfigRaw] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const refreshStatus = async () => {
    const st = await firebaseSyncService.getStatus();
    setStatus(st);
  };

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;
    let mounted = true;
    (async () => {
      await refreshStatus();
      const unsub = await firebaseSyncService.subscribeAuth(user => {
        if (!mounted) return;
        setStatus(prev => ({
          ...prev,
          userEmail: user?.email ?? null,
          uid: user?.uid ?? null,
        }));
      });
      if (mounted) unsubscribe = unsub;
      else unsub();
    })();
    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, []);

  const handleSaveConfig = async () => {
    const parsed = parseFirebaseConfigInput(configRaw);
    if (!parsed) {
      showToast(
        'Không nhận diện được cấu hình Firebase (cần có apiKey, projectId và appId).',
        'error'
      );
      return;
    }
    setBusy(true);
    try {
      await firebaseSyncService.saveConfig(parsed);
      await refreshStatus();
      setConfigOpen(false);
      setConfigRaw('');
      haptics.playCorrect();
      showToast(`Đã kết nối Firebase project "${parsed.projectId}"!`);
    } catch {
      showToast('Không thể khởi tạo cấu hình Firebase này.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleClearConfig = async () => {
    setBusy(true);
    try {
      await firebaseSyncService.clearConfig();
      await refreshStatus();
      haptics.playSelect();
      showToast('Đã ngắt kết nối cấu hình Firebase trên thiết bị này.');
    } finally {
      setBusy(false);
    }
  };

  const handleAuthSubmit = async () => {
    if (!email.trim() || password.length < 6) {
      showToast('Nhập email hợp lệ và mật khẩu tối thiểu 6 ký tự.', 'error');
      return;
    }
    setBusy(true);
    try {
      if (authMode === 'login') {
        await firebaseSyncService.signIn(email, password);
        showToast('Đăng nhập thành công — đang đồng bộ dữ liệu...');
      } else {
        await firebaseSyncService.signUp(email, password);
        showToast('Tạo tài khoản thành công — đang đồng bộ dữ liệu...');
      }
      setPassword('');
      await refreshStatus();
      const res = await firebaseSyncService.syncNow(settings.displayName);
      onUpdateSettings({ lastCloudSyncAt: res.syncedAt });
      await onReloadAll();
      haptics.playCorrect();
      showToast(`Đồng bộ xong: ${res.subjectsCount} môn · ${res.quizzesCount} bộ đề!`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lỗi xác thực Firebase';
      const friendly = msg.includes('invalid-credential') || msg.includes('wrong-password')
        ? 'Email hoặc mật khẩu chưa đúng.'
        : msg.includes('email-already-in-use')
        ? 'Email này đã có tài khoản — hãy chuyển sang Đăng nhập.'
        : msg.includes('operation-not-allowed')
        ? 'Hãy bật Email/Password trong Firebase Console → Authentication.'
        : msg.includes('permission-denied')
        ? 'Firestore chưa có quyền truy cập — hãy deploy file firestore.rules.'
        : msg;
      showToast(friendly, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSyncNow = async () => {
    setBusy(true);
    try {
      const res = await firebaseSyncService.syncNow(settings.displayName);
      onUpdateSettings({ lastCloudSyncAt: res.syncedAt });
      await onReloadAll();
      haptics.playCorrect();
      showToast(`Đã đồng bộ 2 chiều: ${res.subjectsCount} môn · ${res.quizzesCount} bộ đề!`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể đồng bộ đám mây';
      showToast(
        msg.includes('permission-denied')
          ? 'Firestore từ chối quyền ghi — hãy deploy file firestore.rules lên project.'
          : msg,
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await firebaseSyncService.signOutUser();
      await refreshStatus();
      haptics.playSelect();
      showToast('Đã đăng xuất tài khoản đồng bộ.');
    } finally {
      setBusy(false);
    }
  };

  const isSignedIn = Boolean(status.uid);
  const badgeColor = isSignedIn
    ? colors.success
    : status.configured
    ? colors.warning
    : colors.textMuted;

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>
          ĐỒNG BỘ ĐÁM MÂY (FIREBASE)
        </Text>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: hexToRgba(badgeColor, colors.isDark ? 0.2 : 0.13) },
          ]}
        >
          <View style={[styles.dot, { backgroundColor: badgeColor }]} />
          <Text style={{ fontSize: 11, fontWeight: '600', color: badgeColor }}>
            {isSignedIn ? 'Đã kết nối' : status.configured ? 'Chờ đăng nhập' : 'Chưa cấu hình'}
          </Text>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card }]}>
        {/* Project Connection Summary */}
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
              {status.configured ? `Project: ${status.projectId}` : 'Kết nối Firebase Project'}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {isSignedIn
                ? `${status.userEmail} · Lần cuối: ${formatSyncTime(settings.lastCloudSyncAt)}`
                : 'Đồng bộ bộ đề, điểm số & tiến độ SRS giữa Web · iPhone · iPad'}
            </Text>
          </View>
          <Pressable
            onPress={() => setConfigOpen(v => !v)}
            style={({ pressed }) => [
              styles.linkBtn,
              { backgroundColor: colors.cardAlt, opacity: pressed ? 0.7 : 1 },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <Ionicons name="settings-outline" size={14} color={colors.textSecondary} />
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
              {configOpen ? 'Ẩn' : status.configured ? 'Đổi' : 'Cấu hình'}
            </Text>
          </Pressable>
        </View>

        {/* Collapsible Firebase Config Paste Area */}
        {(configOpen || !status.configured) && (
          <View style={[styles.subPanel, { borderTopColor: colors.separator }]}>
            <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 17 }}>
              Dán đoạn <Text style={{ fontWeight: '700' }}>firebaseConfig</Text> từ Firebase Console
              (Project Settings → Web App) hoặc đặt biến <Text style={{ fontWeight: '700' }}>EXPO_PUBLIC_FIREBASE_*</Text> trong `.env`:
            </Text>
            <TextInput
              value={configRaw}
              onChangeText={setConfigRaw}
              multiline
              numberOfLines={4}
              placeholder={'{\n  "apiKey": "...",\n  "authDomain": "...",\n  "projectId": "...",\n  "appId": "..."\n}'}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.multilineInput,
                { backgroundColor: colors.cardAlt, color: colors.text },
                WEB_INPUT_CLEAN,
              ]}
            />
            <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end' }}>
              {status.configured && (
                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={handleClearConfig}
                  contentStyle={{ paddingHorizontal: 14, height: 34 }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.danger }}>
                    Ngắt kết nối
                  </Text>
                </HoverPillButton>
              )}
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={handleSaveConfig}
                contentStyle={{ paddingHorizontal: 16, height: 34, gap: 6 }}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                )}
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#FFFFFF' }}>
                  Lưu cấu hình
                </Text>
              </HoverPillButton>
            </View>
          </View>
        )}

        {/* Auth Form when configured but not yet signed in */}
        {status.configured && !isSignedIn && (
          <View style={[styles.subPanel, { borderTopColor: colors.separator }]}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(
                [
                  { id: 'login', label: 'Đăng nhập' },
                  { id: 'register', label: 'Tạo tài khoản mới' },
                ] as const
              ).map(tab => {
                const active = authMode === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => setAuthMode(tab.id)}
                    style={{
                      flex: 1,
                      paddingVertical: 7,
                      borderRadius: 10,
                      alignItems: 'center',
                      backgroundColor: active ? colors.primarySoft : colors.cardAlt,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '600',
                        color: active ? colors.primary : colors.textSecondary,
                      }}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="Email của bạn..."
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                { backgroundColor: colors.cardAlt, color: colors.text },
                WEB_INPUT_CLEAN,
              ]}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Mật khẩu (tối thiểu 6 ký tự)..."
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                { backgroundColor: colors.cardAlt, color: colors.text },
                WEB_INPUT_CLEAN,
              ]}
            />

            <HoverPillButton
              colors={colors}
              variant="primary"
              onPress={handleAuthSubmit}
              contentStyle={{ height: 40, gap: 7 }}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="cloud-done-outline" size={16} color="#FFFFFF" />
              )}
              <Text style={{ fontSize: 13.5, fontWeight: '600', color: '#FFFFFF' }}>
                {authMode === 'login' ? 'Đăng nhập & Đồng bộ' : 'Đăng ký & Đồng bộ'}
              </Text>
            </HoverPillButton>
          </View>
        )}

        {/* Active Cloud Sync Controls when signed in */}
        {status.configured && isSignedIn && (
          <View style={[styles.subPanel, { borderTopColor: colors.separator }]}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={handleSyncNow}
                style={{ flex: 1 }}
                contentStyle={{ height: 40, gap: 7 }}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="sync-outline" size={16} color="#FFFFFF" />
                )}
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF' }}>
                  Đồng bộ ngay (2 chiều)
                </Text>
              </HoverPillButton>

              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={handleSignOut}
                contentStyle={{ height: 40, paddingHorizontal: 14, gap: 5 }}
              >
                <Ionicons name="log-out-outline" size={15} color={colors.textSecondary} />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary }}>
                  Thoát
                </Text>
              </HoverPillButton>
            </View>

            <Pressable
              onPress={() => onUpdateSettings({ autoCloudSync: !(settings.autoCloudSync ?? true) })}
              style={[
                styles.autoRow,
                { backgroundColor: colors.cardAlt },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              <Ionicons
                name={(settings.autoCloudSync ?? true) ? 'checkbox' : 'square-outline'}
                size={18}
                color={(settings.autoCloudSync ?? true) ? colors.primary : colors.textMuted}
              />
              <Text style={{ flex: 1, fontSize: 12.5, color: colors.textSecondary }}>
                Tự động đồng bộ nền mỗi khi lưu bộ đề hoặc hoàn thành bài thi
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 7 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  sectionHeader: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  card: {
    borderRadius: 16,
    padding: 15,
    gap: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  subPanel: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    gap: 10,
  },
  multilineInput: {
    borderRadius: 12,
    padding: 11,
    fontSize: 12,
    minHeight: 86,
    textAlignVertical: 'top',
  },
  input: {
    borderRadius: 12,
    paddingHorizontal: 13,
    height: 40,
    fontSize: 13.5,
  },
  autoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 11,
  },
});
