import { useWindowDimensions, Platform, ViewStyle, TextStyle } from 'react-native';

export interface AppColors {
  isDark: boolean;
  isWarm?: boolean;
  bg: string;
  sidebarBg: string;
  card: string;
  cardAlt: string;
  elevated: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  inkBorder: string;
  separator: string;
  primary: string;
  primaryDark: string;
  primarySoft: string;
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  info: string;
  infoSoft: string;
  tabBar: string;
  overlay: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  isDark: boolean;
  accent: string;
  previewBars: [string, string, string, string];
  colors: AppColors;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(99, 102, 241, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function makeThemeColors(cfg: {
  isDark: boolean;
  isWarm?: boolean;
  bg: string;
  sidebarBg: string;
  card: string;
  cardAlt: string;
  primary: string;
  text?: string;
  textSecondary?: string;
  textMuted?: string;
  separator?: string;
  success?: string;
  successSoft?: string;
  danger?: string;
  dangerSoft?: string;
  warning?: string;
  warningSoft?: string;
  info?: string;
  infoSoft?: string;
  overlay?: string;
}): AppColors {
  const isDark = cfg.isDark;
  return {
    isDark,
    isWarm: cfg.isWarm ?? false,
    bg: cfg.bg,
    sidebarBg: cfg.sidebarBg,
    card: cfg.card,
    cardAlt: cfg.cardAlt,
    elevated: cfg.cardAlt,
    text: cfg.text ?? (isDark ? '#F5F7FA' : '#1C1C1E'),
    textSecondary: cfg.textSecondary ?? (isDark ? '#A8B0C2' : '#5E6472'),
    textMuted: cfg.textMuted ?? (isDark ? '#788096' : '#8E8E93'),
    border:
      cfg.separator ??
      (isDark
        ? 'rgba(255, 255, 255, 0.085)'
        : cfg.isWarm
        ? 'rgba(92, 74, 52, 0.13)'
        : 'rgba(15, 23, 42, 0.08)'),
    inkBorder:
      isDark
        ? 'rgba(255, 255, 255, 0.14)'
        : cfg.isWarm
        ? 'rgba(92, 74, 52, 0.22)'
        : 'rgba(15, 23, 42, 0.14)',
    separator:
      cfg.separator ?? (isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(60, 60, 67, 0.09)'),
    primary: cfg.primary,
    primaryDark: cfg.primary,
    primarySoft: hexToRgba(cfg.primary, isDark ? 0.2 : 0.12),
    success: cfg.success ?? (isDark ? '#30D158' : '#34C759'),
    successSoft:
      cfg.successSoft ?? (isDark ? 'rgba(48, 209, 88, 0.18)' : 'rgba(52, 199, 89, 0.13)'),
    danger: cfg.danger ?? (isDark ? '#FF453A' : '#FF3B30'),
    dangerSoft:
      cfg.dangerSoft ?? (isDark ? 'rgba(255, 69, 58, 0.18)' : 'rgba(255, 59, 48, 0.12)'),
    warning: cfg.warning ?? (isDark ? '#FF9F0A' : '#FF9500'),
    warningSoft:
      cfg.warningSoft ?? (isDark ? 'rgba(255, 159, 10, 0.18)' : 'rgba(255, 149, 0, 0.13)'),
    info: cfg.info ?? (isDark ? '#0A84FF' : '#007AFF'),
    infoSoft:
      cfg.infoSoft ?? (isDark ? 'rgba(10, 132, 255, 0.18)' : 'rgba(0, 122, 255, 0.12)'),
    tabBar: isDark ? hexToRgba(cfg.sidebarBg, 0.96) : hexToRgba(cfg.sidebarBg, 0.96),
    overlay: cfg.overlay ?? (isDark ? 'rgba(0, 0, 0, 0.65)' : 'rgba(15, 18, 28, 0.36)'),
  };
}

/**
 * 3 Signature Unified Themes:
 * 1. OLED Obsidian (Dark)
 * 2. Lavender Light (Light)
 * 3. Kem Sáng / Modern Soft Cream (Warm Minimalist Light)
 */
export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'oled-obsidian',
    name: 'Apple Dark',
    isDark: true,
    accent: '#0A84FF',
    previewBars: ['#0A84FF', '#6366F1', '#30D158', '#FF9F0A'],
    colors: makeThemeColors({
      isDark: true,
      bg: '#000000',
      sidebarBg: '#121214',
      card: '#1C1C1E',
      cardAlt: '#2C2C2E',
      primary: '#0A84FF',
      text: '#F5F5F7',
      textSecondary: '#AEAEB2',
      textMuted: '#8E8E93',
      separator: 'rgba(255, 255, 255, 0.09)',
    }),
  },
  {
    id: 'lavender-daylight',
    name: 'Apple Light',
    isDark: false,
    accent: '#007AFF',
    previewBars: ['#007AFF', '#5856D6', '#34C759', '#FF9500'],
    colors: makeThemeColors({
      isDark: false,
      bg: '#F5F5F7',
      sidebarBg: '#EFEFF4',
      card: '#FFFFFF',
      cardAlt: '#F2F2F7',
      primary: '#007AFF',
      text: '#1D1D1F',
      textSecondary: '#6E6E73',
      textMuted: '#86868B',
      separator: 'rgba(60, 60, 67, 0.09)',
    }),
  },
  {
    id: 'warm-cream',
    name: 'Kem Sáng',
    isDark: false,
    accent: '#C66E4E',
    previewBars: ['#C66E4E', '#32865E', '#CC852B', '#007AFF'],
    colors: makeThemeColors({
      isDark: false,
      isWarm: true,
      bg: '#F7F4EE',
      sidebarBg: '#EFECE4',
      card: '#FFFFFF',
      cardAlt: '#F2EFE8',
      primary: '#C66E4E',
      text: '#1D1B18',
      textSecondary: '#6A655D',
      textMuted: '#8E887E',
      separator: 'rgba(92, 74, 52, 0.10)',
      success: '#32865E',
      successSoft: 'rgba(50, 134, 94, 0.13)',
      danger: '#D44D42',
      dangerSoft: 'rgba(212, 77, 66, 0.12)',
      warning: '#CC852B',
      warningSoft: 'rgba(204, 133, 43, 0.14)',
      info: '#007AFF',
      infoSoft: 'rgba(0, 122, 255, 0.12)',
      overlay: 'rgba(29, 27, 24, 0.34)',
    }),
  },
];

export const ACCENT_SWATCHES = [
  '#6366F1', // Indigo
  '#7C3AED', // Lavender Violet
  '#C66E4E', // Clay Coral (Warm Cream)
  '#32865E', // Eucalyptus Sage
  '#38BDF8', // Sky Blue
  '#34D399', // Emerald
  '#F472B6', // Rose Pink
  '#F59E0B', // Amber Gold
  '#FB7185', // Coral Red
  '#0A84FF', // Apple Blue
];

export function resolveThemeColors(
  themeId?: string,
  accentOverride?: string | null
): AppColors {
  const preset =
    THEME_PRESETS.find(p => p.id === themeId) ?? THEME_PRESETS[0];
  const base = preset.colors;
  if (!accentOverride) return base;
  return {
    ...base,
    primary: accentOverride,
    primaryDark: accentOverride,
    primarySoft: hexToRgba(accentOverride, base.isDark ? 0.2 : 0.12),
  };
}

export const DARK_COLORS: AppColors = THEME_PRESETS[0].colors;
export const LIGHT_COLORS: AppColors = THEME_PRESETS[1].colors;
export const CREAM_COLORS: AppColors = THEME_PRESETS[2].colors;

/**
 * Apple HIG SF Pro Typography Scale (400 / 500 / 600 / 700)
 */
const IOS_FONT = Platform.select({
  ios: 'System',
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif',
  default: undefined,
});

export const EDITORIAL_SERIF = IOS_FONT;

export const TYPO: Record<
  'largeTitle' | 'title2' | 'title3' | 'headline' | 'body' | 'subhead' | 'caption' | 'metric' | 'eyebrow',
  TextStyle
> = {
  largeTitle: {
    fontFamily: IOS_FONT,
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.75,
    lineHeight: 38,
  },
  title2: {
    fontFamily: IOS_FONT,
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.45,
    lineHeight: 26,
  },
  title3: {
    fontFamily: IOS_FONT,
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.25,
    lineHeight: 22,
  },
  headline: {
    fontFamily: IOS_FONT,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    lineHeight: 20,
  },
  body: {
    fontFamily: IOS_FONT,
    fontSize: 15,
    fontWeight: '400',
    letterSpacing: -0.15,
    lineHeight: 21,
  },
  subhead: {
    fontFamily: IOS_FONT,
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: -0.08,
    lineHeight: 18,
  },
  caption: {
    fontFamily: IOS_FONT,
    fontSize: 12,
    fontWeight: '400',
    letterSpacing: 0,
    lineHeight: 16,
  },
  eyebrow: {
    fontFamily: IOS_FONT,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  metric: {
    fontFamily: IOS_FONT,
    fontSize: 24,
    fontWeight: '600',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
};

export function softShadow(isDark: boolean, level: 'sm' | 'md' | 'lg' = 'md'): ViewStyle {
  if (isDark) {
    return Platform.select<ViewStyle>({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: level === 'lg' ? 12 : level === 'md' ? 6 : 2 },
        shadowOpacity: level === 'lg' ? 0.4 : level === 'md' ? 0.25 : 0.15,
        shadowRadius: level === 'lg' ? 24 : level === 'md' ? 14 : 8,
      },
      default: { elevation: level === 'lg' ? 6 : level === 'md' ? 2 : 0 },
    })!;
  }
  return Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#121826',
      shadowOffset: { width: 0, height: level === 'lg' ? 12 : level === 'md' ? 6 : 2 },
      shadowOpacity: level === 'lg' ? 0.08 : level === 'md' ? 0.045 : 0.03,
      shadowRadius: level === 'lg' ? 26 : level === 'md' ? 16 : 8,
    },
    default: { elevation: level === 'lg' ? 4 : level === 'md' ? 2 : 1 },
  })!;
}

export const SUBJECT_COLORS = [
  '#5E5CE6',
  '#0A84FF',
  '#30D158',
  '#FF9F0A',
  '#FF375F',
  '#BF5AF2',
  '#64D2FF',
  '#FF453A',
];

export interface SubjectIconOption {
  key: string;
  ionicon: string;
  label: string;
}

export const SUBJECT_ICONS: SubjectIconOption[] = [
  { key: 'BookOpen', ionicon: 'book-outline', label: 'Sách' },
  { key: 'Cpu', ionicon: 'cpu-outline', label: 'Phần cứng' },
  { key: 'Terminal', ionicon: 'terminal-outline', label: 'Hệ thống' },
  { key: 'Network', ionicon: 'network-outline', label: 'Mạng' },
  { key: 'Landmark', ionicon: 'landmark-outline', label: 'Ngân hàng' },
  { key: 'Compass', ionicon: 'compass-outline', label: 'Tư tưởng' },
  { key: 'Scale', ionicon: 'library-outline', label: 'Xã hội / Luật' },
  { key: 'Calculator', ionicon: 'calculator-outline', label: 'Toán' },
  { key: 'Code2', ionicon: 'code-outline', label: 'Lập trình' },
  { key: 'Globe', ionicon: 'globe-outline', label: 'Ngoại ngữ' },
  { key: 'FlaskConical', ionicon: 'flask-outline', label: 'Khoa học' },
  { key: 'Briefcase', ionicon: 'briefcase-outline', label: 'Kinh tế' },
  { key: 'HeartPulse', ionicon: 'medkit-outline', label: 'Y dược' },
  { key: 'GraduationCap', ionicon: 'school-outline', label: 'Học thuật' },
];

export function resolveSubjectIonicon(iconKey?: string, subjectName?: string): string {
  if (iconKey && iconKey !== 'BookOpen' && iconKey !== 'book-outline') {
    const found = SUBJECT_ICONS.find(i => i.key === iconKey);
    if (found) return found.ionicon;
  }
  if (subjectName) {
    const lower = subjectName.toLowerCase();
    if (/ngân hàng|tín dụng|tài chính|kế toán|tiền tệ/.test(lower)) return 'landmark-outline';
    if (/hệ điều hành|nlhdh|os\b|linux|unix/.test(lower)) return 'terminal-outline';
    if (/kiến trúc máy tính|ktmt|phần cứng|vi xử lý/.test(lower)) return 'cpu-outline';
    if (/mạng|network|internet|truyền thông/.test(lower)) return 'network-outline';
    if (/lập trình|code|c\+\+|java|python|web|thuật toán|cơ sở dữ liệu|sql/.test(lower)) return 'code-outline';
    if (/tư tưởng|hcm|hồ chí minh|lịch sử|đảng/.test(lower)) return 'compass-outline';
    if (/cnxh|triết|mác|pháp luật|luật|chính trị|kinh tế chính trị/.test(lower)) return 'library-outline';
    if (/toán|giải tích|đại số|xác suất|thống kê/.test(lower)) return 'calculator-outline';
    if (/anh|english|ielts|toeic|nhật|hàn|trung|pháp/.test(lower)) return 'languages-outline';
    if (/lý|hóa|sinh|khoa học/.test(lower)) return 'atom-outline';
    if (/kinh tế|quản trị|marketing|thương mại/.test(lower)) return 'briefcase-outline';
    if (/y học|dược|giải phẫu|điều dưỡng/.test(lower)) return 'medkit-outline';
  }
  const found = SUBJECT_ICONS.find(i => i.key === iconKey);
  return found ? found.ionicon : 'book-outline';
}

export const QUICK_TAGS = ['#bẫy', '#học-thuộc', '#khó', '#công-thức', '#hay-nhầm'];

export const AVATAR_PRESETS = [
  { id: 'student1', bg: 'rgba(94, 92, 230, 0.22)', emoji: '🧑‍🎓', label: 'Sinh viên' },
  { id: 'student2', bg: 'rgba(255, 55, 95, 0.22)', emoji: '👩‍🎓', label: 'Học sinh' },
  { id: 'owl', bg: 'rgba(255, 159, 10, 0.22)', emoji: '🦉', label: 'Cú học đêm' },
  { id: 'rocket', bg: 'rgba(48, 209, 88, 0.22)', emoji: '🚀', label: 'Bứt tốc' },
  { id: 'star', bg: 'rgba(10, 132, 255, 0.22)', emoji: '✨', label: 'Thủ khoa' },
];

export const MODAL_SUPPORTED_ORIENTATIONS: (
  | 'portrait'
  | 'portrait-upside-down'
  | 'landscape'
  | 'landscape-left'
  | 'landscape-right'
)[] = [
  'portrait',
  'portrait-upside-down',
  'landscape',
  'landscape-left',
  'landscape-right',
];

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  const isTablet = width >= 768;
  const isLargeTablet = width >= 1024;
  const isWideDesktop = width >= 1440;
  const isLandscape = width > height;
  const gridColumns = isWideDesktop ? 4 : isLargeTablet ? 3 : isTablet ? 2 : 1;
  const sidebarWidth = isLargeTablet ? 248 : 216;

  return {
    width,
    height,
    isWeb,
    isTablet,
    isLargeTablet,
    isWideDesktop,
    isLandscape,
    gridColumns,
    sidebarWidth,
  };
}
