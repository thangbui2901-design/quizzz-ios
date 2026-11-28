import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ScrollView,
  Switch,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppColors } from '../theme/theme';
import { cleanOcrQuizText } from '../utils/parser';
import { haptics } from '../utils/haptics';

const NativeWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<{ injectJavaScript: (script: string) => void } | null> }
>;

interface QueuedPhoto {
  id: string;
  uri: string;
  dataUri: string;
}

interface SlideOcrScannerProps {
  colors: AppColors;
  onAppendExtractedText: (text: string) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

const OCR_WORKER_HTML = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <script src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"></script>
</head>
<body>
<script>
  function post(obj) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(obj));
    }
  }

  function preprocess(dataUri, enhance) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1800;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        if (enhance) {
          const im = ctx.getImageData(0, 0, w, h);
          const d = im.data;
          const factor = (259 * (45 + 255)) / (255 * (259 - 45));
          for (let i = 0; i < d.length; i += 4) {
            const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            const adj = Math.min(255, Math.max(0, factor * (g - 128) + 128));
            d[i] = d[i + 1] = d[i + 2] = adj;
          }
          ctx.putImageData(im, 0, 0);
        }
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Không thể đọc ảnh'));
      img.src = dataUri;
    });
  }

  window.runBatchOcr = async function(payloadJson) {
    try {
      const { images, lang, enhanceContrast } = JSON.parse(payloadJson);
      if (typeof Tesseract === 'undefined') {
        throw new Error('Không thể tải bộ OCR. Kiểm tra kết nối mạng ở lần đầu.');
      }
      post({ type: 'status', text: 'Đang khởi tạo bộ nhận diện chữ...', progress: 8 });
      const worker = await Tesseract.createWorker(lang, 1, {
        logger: m => {
          if (m.status === 'recognizing text') {
            post({ type: 'progress', progress: Math.round((m.progress || 0) * 100) });
          } else if (m.status === 'loading language traineddata') {
            post({ type: 'status', text: 'Đang tải gói ngôn ngữ OCR (~5MB lần đầu)...', progress: 15 });
          }
        }
      });

      const blocks = [];
      for (let i = 0; i < images.length; i++) {
        post({ type: 'status', text: 'Đang quét ảnh ' + (i + 1) + '/' + images.length + '...', progress: 5 });
        const processed = await preprocess(images[i], enhanceContrast);
        const res = await worker.recognize(processed);
        if (res && res.data && res.data.text) {
          blocks.push(res.data.text);
        }
      }
      await worker.terminate();
      post({ type: 'done', blocks });
    } catch (err) {
      post({ type: 'error', message: err && err.message ? err.message : 'Lỗi OCR' });
    }
  };

  post({ type: 'ready' });
</script>
</body>
</html>`;

export function SlideOcrScanner({
  colors,
  onAppendExtractedText,
  showToast,
}: SlideOcrScannerProps) {
  const [photos, setPhotos] = useState<QueuedPhoto[]>([]);
  const [ocrLang, setOcrLang] = useState<'vie+eng' | 'vie' | 'eng'>('vie+eng');
  const [enhanceContrast, setEnhanceContrast] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [progress, setProgress] = useState(0);
  const [webViewReady, setWebViewReady] = useState(false);
  const webViewRef = useRef<{ injectJavaScript: (script: string) => void } | null>(null);

  const pickFromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showToast('Cần cấp quyền Thư viện ảnh để chọn ảnh đề thi', 'error');
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.85,
      base64: true,
    });

    if (res.canceled || !res.assets) return;

    const added: QueuedPhoto[] = res.assets
      .filter(a => Boolean(a.base64))
      .map((a, idx) => ({
        id: `${Date.now()}_${idx}`,
        uri: a.uri,
        dataUri: `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}`,
      }));

    if (added.length > 0) {
      haptics.playSelect();
      setPhotos(prev => [...prev, ...added]);
    }
  };

  const captureFromCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      showToast('Cần cấp quyền Camera để chụp đề thi', 'error');
      return;
    }

    const res = await ImagePicker.launchCameraAsync({
      quality: 0.85,
      base64: true,
    });

    if (res.canceled || !res.assets || !res.assets[0]?.base64) return;
    const asset = res.assets[0];
    haptics.playSelect();
    setPhotos(prev => [
      ...prev,
      {
        id: `${Date.now()}_cam`,
        uri: asset.uri,
        dataUri: `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`,
      },
    ]);
  };

  const startOcr = () => {
    if (photos.length === 0 || isScanning) return;
    if (Platform.OS === 'web') {
      showToast('Tính năng quét OCR ảnh tối ưu chạy trên iPhone / iPad (Expo Go)', 'error');
      return;
    }
    if (!webViewReady || !webViewRef.current) {
      showToast('Bộ nhận diện OCR đang khởi động, thử lại sau 1 giây...', 'error');
      return;
    }

    setIsScanning(true);
    setProgress(5);
    setStatusText('Đang chuẩn bị ảnh...');

    const payload = JSON.stringify({
      images: photos.map(p => p.dataUri),
      lang: ocrLang,
      enhanceContrast,
    });

    webViewRef.current.injectJavaScript(`window.runBatchOcr(${JSON.stringify(payload)}); true;`);
  };

  const handleWebViewMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'ready') {
        setWebViewReady(true);
      } else if (msg.type === 'status') {
        setStatusText(msg.text || '');
        if (typeof msg.progress === 'number') setProgress(msg.progress);
      } else if (msg.type === 'progress') {
        setProgress(msg.progress || 0);
      } else if (msg.type === 'done') {
        const cleaned = (msg.blocks || [])
          .map((t: string) => cleanOcrQuizText(t))
          .filter(Boolean);
        setIsScanning(false);
        setProgress(0);
        setStatusText('');
        setPhotos([]);

        if (cleaned.length === 0) {
          haptics.playWrong();
          showToast('Không nhận diện được chữ từ ảnh. Hãy thử ảnh rõ nét hơn!', 'error');
        } else {
          haptics.playCorrect();
          onAppendExtractedText(cleaned.join('\n\n'));
          showToast(`Đã rút trích chữ từ ${cleaned.length} trang ảnh!`);
        }
      } else if (msg.type === 'error') {
        setIsScanning(false);
        setProgress(0);
        setStatusText('');
        haptics.playWrong();
        showToast(msg.message || 'Lỗi quét OCR', 'error');
      }
    } catch {
      // ignore malformed messages
    }
  };

  return (
    <View style={{ gap: 14 }}>
      {/* Ngôn ngữ & Tương phản */}
      <View style={[styles.panel, { backgroundColor: colors.cardAlt }]}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>
          Ngôn ngữ nhận diện
        </Text>
        <View style={styles.langRow}>
          {[
            { id: 'vie+eng' as const, label: 'Việt + Anh' },
            { id: 'vie' as const, label: 'Tiếng Việt' },
            { id: 'eng' as const, label: 'Tiếng Anh' },
          ].map(item => {
            const active = ocrLang === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                disabled={isScanning}
                onPress={() => setOcrLang(item.id)}
                style={[
                  styles.langChip,
                  { backgroundColor: active ? colors.info : colors.card },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: active ? '#FFF' : colors.text,
                  }}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
              Tăng tương phản ảnh
            </Text>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>
              Khuyên bật cho ảnh chụp đề giấy hoặc slide nền tối
            </Text>
          </View>
          <Switch
            value={enhanceContrast}
            onValueChange={setEnhanceContrast}
            disabled={isScanning}
            trackColor={{ false: colors.border, true: colors.info }}
          />
        </View>
      </View>

      {/* Chọn ảnh / Chụp ảnh */}
      <View style={[styles.dropBox, { borderColor: colors.border, backgroundColor: colors.cardAlt }]}>
        <View style={[styles.iconBox, { backgroundColor: colors.infoSoft }]}>
          <Ionicons name="scan-outline" size={26} color={colors.info} />
        </View>
        <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text, textAlign: 'center' }}>
          Chụp hoặc chọn ảnh đề giấy, slide bài giảng
        </Text>
        <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>
          Hỗ trợ quét gộp nhiều trang liên tiếp trực tiếp trên iPhone / iPad
        </Text>

        <View style={styles.btnRow}>
          <TouchableOpacity
            disabled={isScanning}
            onPress={pickFromLibrary}
            style={[styles.pickBtn, { backgroundColor: colors.card }]}
          >
            <Ionicons name="images-outline" size={16} color={colors.info} />
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>Thư viện ảnh</Text>
          </TouchableOpacity>
          <TouchableOpacity
            disabled={isScanning}
            onPress={captureFromCamera}
            style={[styles.pickBtn, { backgroundColor: colors.infoSoft }]}
          >
            <Ionicons name="camera-outline" size={16} color={colors.info} />
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.info }}>Chụp trực tiếp</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Danh sách ảnh */}
      {photos.length > 0 && (
        <View style={{ gap: 8 }}>
          <View style={styles.switchRow}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
              Đã chọn {photos.length} trang ảnh
            </Text>
            {!isScanning && (
              <TouchableOpacity onPress={() => setPhotos([])}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.danger }}>Xóa tất cả</Text>
              </TouchableOpacity>
            )}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {photos.map((p, idx) => (
              <View key={p.id} style={styles.thumbWrap}>
                <Image source={{ uri: p.uri }} style={styles.thumbImg} />
                <View style={styles.thumbBadge}>
                  <Text style={styles.thumbBadgeText}>Trang {idx + 1}</Text>
                </View>
                {!isScanning && (
                  <TouchableOpacity
                    onPress={() => setPhotos(prev => prev.filter(x => x.id !== p.id))}
                    style={styles.thumbRemove}
                  >
                    <Ionicons name="close" size={13} color="#FFF" />
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Thanh tiến trình OCR */}
      {isScanning && (
        <View style={[styles.progressBox, { backgroundColor: colors.infoSoft }]}>
          <View style={styles.switchRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <ActivityIndicator size="small" color={colors.info} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.info, flex: 1 }}>
                {statusText}
              </Text>
            </View>
            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.info }}>{progress}%</Text>
          </View>
          <View style={[styles.track, { backgroundColor: colors.card }]}>
            <View style={[styles.fill, { backgroundColor: colors.info, width: `${progress}%` }]} />
          </View>
        </View>
      )}

      <TouchableOpacity
        disabled={photos.length === 0 || isScanning}
        onPress={startOcr}
        style={[
          styles.scanBtn,
          {
            backgroundColor: colors.info,
            opacity: photos.length === 0 || isScanning ? 0.45 : 1,
          },
        ]}
      >
        <Ionicons name="sparkles" size={17} color="#FFF" />
        <Text style={{ color: '#FFF', fontSize: 14, fontWeight: '800' }}>
          {isScanning ? 'Đang nhận diện chữ...' : `Quét chữ từ ${photos.length || ''} ảnh`}
        </Text>
      </TouchableOpacity>

      {/* Hidden WKWebView chạy Tesseract.js on-device trên iOS/iPadOS */}
      {Platform.OS !== 'web' && (
        <View style={styles.hiddenWebView}>
          <NativeWebView
            ref={webViewRef}
            source={{ html: OCR_WORKER_HTML }}
            onMessage={handleWebViewMessage}
            javaScriptEnabled
            originWhitelist={['*']}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 16, padding: 14, gap: 12 },
  langRow: { flexDirection: 'row', gap: 8 },
  langChip: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  dropBox: {
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    padding: 18,
    alignItems: 'center',
    gap: 8,
  },
  iconBox: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  thumbWrap: { width: 104, height: 82, borderRadius: 14, overflow: 'hidden', position: 'relative' },
  thumbImg: { width: '100%', height: '100%' },
  thumbBadge: {
    position: 'absolute',
    bottom: 5,
    left: 5,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  thumbBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  thumbRemove: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBox: { borderRadius: 14, padding: 12, gap: 8 },
  track: { height: 7, borderRadius: 999, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999 },
  scanBtn: {
    borderRadius: 999,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  hiddenWebView: { width: 1, height: 1, opacity: 0, position: 'absolute', left: -100 },
});
