import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  TextInput,
  Animated,
  Easing,
  StyleSheet,
  Platform,
  ViewStyle,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { BlurView } from 'expo-blur';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { AppColors, TYPO, hexToRgba, softShadow } from '../theme/theme';
import { decodeQuizFromShareString, DecodedSharedQuiz } from '../utils/shareCodec';
import { HoverPillButton } from './LuxuryPrimitives';
import { haptics } from '../utils/haptics';

interface ScanQRModalProps {
  visible: boolean;
  colors: AppColors;
  onClose: () => void;
  onDecodedQuiz: (decoded: DecodedSharedQuiz) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

const WEB_INPUT_CLEAN =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as object) : undefined;

export function ScanQRModal({
  visible,
  colors,
  onClose,
  onDecodedQuiz,
  showToast,
}: ScanQRModalProps) {
  const [tab, setTab] = useState<'camera' | 'paste'>(Platform.OS === 'web' ? 'paste' : 'camera');
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [pastedText, setPastedText] = useState('');

  const scaleAnim = useRef(new Animated.Value(0.94)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const laserY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setScanned(false);
      scaleAnim.setValue(0.94);
      opacityAnim.setValue(0);
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          speed: 22,
          bounciness: 5,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || tab !== 'camera' || Platform.OS === 'web') return;
    laserY.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(laserY, {
          toValue: 168,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(laserY, {
          toValue: 0,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [visible, tab]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  const liveDecodedPreview = useMemo(() => {
    if (!pastedText.trim()) return null;
    return decodeQuizFromShareString(pastedText);
  }, [pastedText]);

  const handleDecodeRaw = (raw: string) => {
    const decoded = decodeQuizFromShareString(raw);
    if (!decoded) {
      haptics.playWrong();
      showToast('Mã QR hoặc đường dẫn chia sẻ không hợp lệ!', 'error');
      setScanned(false);
      return;
    }
    haptics.playCorrect();
    setScanned(false);
    setPastedText('');
    onClose();
    onDecodedQuiz(decoded);
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (!text.trim()) {
        showToast('Clipboard đang trống', 'error');
        return;
      }
      setPastedText(text);
      const decoded = decodeQuizFromShareString(text);
      if (decoded) {
        haptics.playCorrect();
        setPastedText('');
        onClose();
        onDecodedQuiz(decoded);
      } else {
        showToast('Đã dán nội dung — kiểm tra lại định dạng link chia sẻ', 'error');
      }
    } catch {
      showToast('Hãy nhấn Ctrl+V / Dán trực tiếp vào ô bên trên', 'error');
    }
  };

  const webBlur: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(10px) saturate(135%)',
          WebkitBackdropFilter: 'blur(10px) saturate(135%)',
        } as unknown as ViewStyle)
      : undefined;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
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
          <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
        )}
        <Pressable style={styles.absFill} onPress={onClose} />

        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: colors.card,
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
            softShadow(colors.isDark, 'lg'),
          ]}
        >
          {/* Clean Header */}
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 }}>
              <View style={[styles.headerBadge, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="qr-code-outline" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[TYPO.title3, { color: colors.text }]}>Nhận bộ đề</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  Quét mã QR hoặc dán liên kết chia sẻ
                </Text>
              </View>
            </View>

            <HoverPillButton
              colors={colors}
              variant="subtle"
              onPress={() => {
                setScanned(false);
                onClose();
              }}
              contentStyle={{ width: 32, height: 32 }}
            >
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </HoverPillButton>
          </View>

          {/* Rounded Pill Segment Control */}
          <View style={[styles.segment, { backgroundColor: colors.cardAlt }]}>
            <HoverPillButton
              colors={colors}
              variant={tab === 'camera' ? 'primary' : 'ghost'}
              onPress={() => setTab('camera')}
              style={{ flex: 1 }}
              contentStyle={styles.segmentPill}
            >
              <Ionicons
                name="camera-outline"
                size={15}
                color={tab === 'camera' ? '#FFFFFF' : colors.textSecondary}
              />
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '600',
                  color: tab === 'camera' ? '#FFFFFF' : colors.textSecondary,
                }}
              >
                Quét Camera
              </Text>
            </HoverPillButton>

            <HoverPillButton
              colors={colors}
              variant={tab === 'paste' ? 'primary' : 'ghost'}
              onPress={() => setTab('paste')}
              style={{ flex: 1 }}
              contentStyle={styles.segmentPill}
            >
              <Ionicons
                name="link-outline"
                size={15}
                color={tab === 'paste' ? '#FFFFFF' : colors.textSecondary}
              />
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '600',
                  color: tab === 'paste' ? '#FFFFFF' : colors.textSecondary,
                }}
              >
                Nhập link / Mã
              </Text>
            </HoverPillButton>
          </View>

          {/* Body Content */}
          {tab === 'camera' ? (
            Platform.OS === 'web' ? (
              <View style={[styles.permBox, { backgroundColor: colors.cardAlt }]}>
                <View style={[styles.permIconCircle, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name="phone-portrait-outline" size={26} color={colors.primary} />
                </View>
                <Text style={{ fontSize: 14.5, fontWeight: '600', color: colors.text, textAlign: 'center' }}>
                  Quét Camera hoạt động trên iPhone & iPad
                </Text>
                <Text style={{ fontSize: 12.5, color: colors.textMuted, textAlign: 'center', maxWidth: 300 }}>
                  Trên trình duyệt máy tính, bạn có thể dán trực tiếp link hoặc mã chia sẻ ở mục bên cạnh.
                </Text>
                <HoverPillButton
                  colors={colors}
                  variant="primary"
                  onPress={() => setTab('paste')}
                  contentStyle={{ gap: 6, paddingHorizontal: 18, height: 38, marginTop: 4 }}
                >
                  <Ionicons name="link-outline" size={16} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
                    Chuyển sang Nhập link
                  </Text>
                </HoverPillButton>
              </View>
            ) : !permission?.granted ? (
              <View style={[styles.permBox, { backgroundColor: colors.cardAlt }]}>
                <View style={[styles.permIconCircle, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name="camera-outline" size={26} color={colors.primary} />
                </View>
                <Text style={{ fontSize: 14.5, fontWeight: '600', color: colors.text, textAlign: 'center' }}>
                  Cần quyền Camera để quét QR
                </Text>
                <HoverPillButton
                  colors={colors}
                  variant="primary"
                  onPress={requestPermission}
                  contentStyle={{ paddingHorizontal: 20, height: 38, marginTop: 4 }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
                    Cấp quyền Camera
                  </Text>
                </HoverPillButton>
              </View>
            ) : (
              <View style={styles.cameraContainer}>
                <CameraView
                  style={styles.camera}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={
                    scanned
                      ? undefined
                      : ({ data }) => {
                          setScanned(true);
                          handleDecodeRaw(data);
                        }
                  }
                />
                {/* Sleek 4-Corner Viewfinder + Smooth Laser Line */}
                <View pointerEvents="none" style={styles.scanFrameOverlay}>
                  <View style={styles.viewfinderBox}>
                    <View style={[styles.corner, styles.cTL, { borderColor: colors.primary }]} />
                    <View style={[styles.corner, styles.cTR, { borderColor: colors.primary }]} />
                    <View style={[styles.corner, styles.cBL, { borderColor: colors.primary }]} />
                    <View style={[styles.corner, styles.cBR, { borderColor: colors.primary }]} />
                    <Animated.View
                      style={[
                        styles.laserLine,
                        {
                          backgroundColor: colors.primary,
                          transform: [{ translateY: laserY }],
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>
            )
          ) : (
            <View style={{ gap: 14 }}>
              <View style={[styles.inputBoxWrap, { backgroundColor: colors.cardAlt }]}>
                <TextInput
                  multiline
                  value={pastedText}
                  onChangeText={setPastedText}
                  placeholder="Dán link chia sẻ (quiznote://share?... hoặc #share=...) vào đây..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.textarea, { color: colors.text }, WEB_INPUT_CLEAN]}
                />

                {liveDecodedPreview && (
                  <View style={[styles.validPreviewPill, { backgroundColor: colors.successSoft }]}>
                    <Ionicons name="checkmark-circle" size={15} color={colors.success} />
                    <Text
                      style={{ fontSize: 12, fontWeight: '600', color: colors.success, flex: 1 }}
                      numberOfLines={1}
                    >
                      Hợp lệ: {liveDecodedPreview.quiz.title} ({liveDecodedPreview.quiz.questions.length} câu)
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.rowGap}>
                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={handlePasteClipboard}
                  contentStyle={{ gap: 6, paddingHorizontal: 16, height: 42 }}
                >
                  <Ionicons name="clipboard-outline" size={15} color={colors.primary} />
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.primary }}>
                    Dán nhanh
                  </Text>
                </HoverPillButton>

                <HoverPillButton
                  colors={colors}
                  variant="primary"
                  onPress={() => handleDecodeRaw(pastedText)}
                  style={{ flex: 1 }}
                  contentStyle={[
                    { gap: 6, height: 42 },
                    liveDecodedPreview && { backgroundColor: colors.success },
                  ]}
                >
                  <Ionicons
                    name={liveDecodedPreview ? 'checkmark' : 'arrow-forward'}
                    size={16}
                    color="#FFFFFF"
                  />
                  <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '600' }}>
                    {liveDecodedPreview ? 'Nhận bộ đề ngay' : 'Giải mã & Nhận đề'}
                  </Text>
                </HoverPillButton>
              </View>
            </View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  absFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  card: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 26,
    padding: 22,
    gap: 16,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  headerBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: { flexDirection: 'row', borderRadius: 999, padding: 4, gap: 4 },
  segmentPill: { gap: 6, height: 34 },
  permBox: { borderRadius: 20, padding: 26, alignItems: 'center', gap: 10 },
  permIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  cameraContainer: { height: 280, borderRadius: 20, overflow: 'hidden', position: 'relative' },
  camera: { flex: 1 },
  scanFrameOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  viewfinderBox: { width: 190, height: 190, position: 'relative' },
  corner: { position: 'absolute', width: 26, height: 26, borderWidth: 3.5 },
  cTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 14 },
  cTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 14 },
  cBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 14 },
  cBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 14 },
  laserLine: { position: 'absolute', left: 10, right: 10, top: 10, height: 2, borderRadius: 1, opacity: 0.9 },
  inputBoxWrap: { borderRadius: 18, padding: 14, gap: 10 },
  textarea: {
    minHeight: 112,
    fontSize: 13.5,
    lineHeight: 20,
    textAlignVertical: 'top',
  },
  validPreviewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  rowGap: { flexDirection: 'row', gap: 10 },
});
