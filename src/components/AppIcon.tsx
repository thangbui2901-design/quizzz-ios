import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import {
  type LucideIcon,
  Home,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Play,
  PlayCircle,
  Search,
  MoreHorizontal,
  LayoutGrid,
  SlidersHorizontal,
  Settings,
  BookOpen,
  Calculator,
  FlaskConical,
  Globe,
  Lightbulb,
  FileText,
  Paperclip,
  GraduationCap,
  Briefcase,
  HeartPulse,
  Scale,
  Cpu,
  Terminal,
  Network,
  Landmark,
  Compass,
  Code2,
  Atom,
  Languages,
  Pause,
  RotateCcw,
  Plus,
  Minus,
  MinusCircle,
  X,
  XCircle,
  Check,
  CheckCircle2,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  ArrowRight,
  ArrowUp,
  CornerDownLeft,
  Bookmark,
  Flag,
  Flame,
  Zap,
  MessageSquareText,
  CheckSquare,
  Square,
  Circle,
  AlertCircle,
  HelpCircle,
  ShieldCheck,
  Clock,
  Timer,
  Calendar,
  Hourglass,
  Trash2,
  Copy,
  Pencil,
  Layers,
  Scissors,
  Shuffle,
  RefreshCw,
  ArrowLeftRight,
  Sun,
  Moon,
  QrCode,
  ScanLine,
  UploadCloud,
  CloudCheck,
  Download,
  Share2,
  KeyRound,
  Folder,
  Tag,
  Eye,
  EyeOff,
  Image as ImageLucide,
  Images,
  Camera,
  ClipboardList,
  Link2,
  LogOut,
  Bell,
  Smartphone,
} from 'lucide-react-native';

interface IconEntry {
  component: LucideIcon;
  strokeWidth?: number;
  filled?: boolean;
}

/**
 * Crisp Professional Icon System powered by Lucide (Linear × Notion × Arc standard):
 * - Uniform precision monochrome strokes (zero murky duotone fills)
 * - Zero generic "AI sparkle" clichés (AI/assistant actions use clean editorial glyphs)
 */
const ICON_REGISTRY: Record<string, IconEntry> = {
  // Navigation & Dock
  home: { component: Home, strokeWidth: 2 },
  'home-outline': { component: Home, strokeWidth: 1.85 },
  'stats-chart': { component: BarChart3, strokeWidth: 2 },
  'stats-chart-outline': { component: BarChart3, strokeWidth: 1.85 },
  'analytics-outline': { component: TrendingUp, strokeWidth: 1.85 },
  play: { component: Play, strokeWidth: 2, filled: true },
  'play-outline': { component: Play, strokeWidth: 1.85 },
  'play-circle': { component: PlayCircle, strokeWidth: 1.85 },
  search: { component: Search, strokeWidth: 2 },
  'search-outline': { component: Search, strokeWidth: 1.85 },
  'ellipsis-horizontal': { component: MoreHorizontal, strokeWidth: 2 },
  'grid-outline': { component: LayoutGrid, strokeWidth: 1.85 },
  options: { component: SlidersHorizontal, strokeWidth: 1.85 },
  'settings-outline': { component: Settings, strokeWidth: 1.85 },

  // Subject & Study Objects
  'book-outline': { component: BookOpen, strokeWidth: 1.85 },
  book: { component: BookOpen, strokeWidth: 2 },
  'calculator-outline': { component: Calculator, strokeWidth: 1.85 },
  'flask-outline': { component: FlaskConical, strokeWidth: 1.85 },
  'globe-outline': { component: Globe, strokeWidth: 1.85 },
  'bulb-outline': { component: Lightbulb, strokeWidth: 1.85 },
  bulb: { component: Lightbulb, strokeWidth: 2 },
  'document-text': { component: FileText, strokeWidth: 2 },
  'document-text-outline': { component: FileText, strokeWidth: 1.85 },
  'document-attach-outline': { component: Paperclip, strokeWidth: 1.85 },
  'school-outline': { component: GraduationCap, strokeWidth: 1.85 },
  'briefcase-outline': { component: Briefcase, strokeWidth: 1.85 },
  'medkit-outline': { component: HeartPulse, strokeWidth: 1.85 },
  'library-outline': { component: Scale, strokeWidth: 1.85 },
  'cpu-outline': { component: Cpu, strokeWidth: 1.85 },
  'terminal-outline': { component: Terminal, strokeWidth: 1.85 },
  'network-outline': { component: Network, strokeWidth: 1.85 },
  'landmark-outline': { component: Landmark, strokeWidth: 1.85 },
  'compass-outline': { component: Compass, strokeWidth: 1.85 },
  'code-outline': { component: Code2, strokeWidth: 1.85 },
  'atom-outline': { component: Atom, strokeWidth: 1.85 },
  'languages-outline': { component: Languages, strokeWidth: 1.85 },
  'pause-outline': { component: Pause, strokeWidth: 2 },
  'rotate-ccw': { component: RotateCcw, strokeWidth: 1.9 },
  settings: { component: Settings, strokeWidth: 2 },

  // Directional & Primary Controls
  add: { component: Plus, strokeWidth: 2.2 },
  remove: { component: Minus, strokeWidth: 2.2 },
  close: { component: X, strokeWidth: 2.15 },
  'close-circle': { component: XCircle, strokeWidth: 1.9 },
  checkmark: { component: Check, strokeWidth: 2.25 },
  'checkmark-circle': { component: CheckCircle2, strokeWidth: 2 },
  'checkmark-circle-outline': { component: CheckCircle2, strokeWidth: 1.85 },
  'checkmark-done': { component: CheckCheck, strokeWidth: 2.1 },
  'checkmark-done-outline': { component: CheckCheck, strokeWidth: 1.9 },
  'checkmark-done-circle': { component: CheckCircle2, strokeWidth: 1.9 },
  'chevron-back': { component: ChevronLeft, strokeWidth: 2.15 },
  'chevron-forward': { component: ChevronRight, strokeWidth: 2.15 },
  'chevron-up': { component: ChevronUp, strokeWidth: 2.15 },
  'chevron-down': { component: ChevronDown, strokeWidth: 2.15 },
  'arrow-forward': { component: ArrowRight, strokeWidth: 2.1 },
  'arrow-up': { component: ArrowUp, strokeWidth: 2.1 },
  'return-down-back': { component: CornerDownLeft, strokeWidth: 2 },

  // Status, Bookmarks, Checkboxes & Assistant (No cliché AI sparkles)
  bookmark: { component: Bookmark, strokeWidth: 2, filled: true },
  'bookmark-outline': { component: Bookmark, strokeWidth: 1.85 },
  flag: { component: Flag, strokeWidth: 2, filled: true },
  'flag-outline': { component: Flag, strokeWidth: 1.85 },
  flame: { component: Flame, strokeWidth: 1.9 },
  'flame-outline': { component: Flame, strokeWidth: 1.85 },
  flash: { component: Zap, strokeWidth: 2 },
  'flash-outline': { component: Zap, strokeWidth: 1.85 },
  sparkles: { component: MessageSquareText, strokeWidth: 1.9 },
  'sparkles-outline': { component: MessageSquareText, strokeWidth: 1.85 },
  checkbox: { component: CheckSquare, strokeWidth: 2 },
  'square-outline': { component: Square, strokeWidth: 1.85 },
  'ellipse-outline': { component: Circle, strokeWidth: 1.85 },
  'remove-circle-outline': { component: MinusCircle, strokeWidth: 1.85 },
  'alert-circle': { component: AlertCircle, strokeWidth: 1.9 },
  'help-circle-outline': { component: HelpCircle, strokeWidth: 1.85 },
  'shield-checkmark-outline': { component: ShieldCheck, strokeWidth: 1.85 },

  // Tools, Time & Cloud
  'time-outline': { component: Clock, strokeWidth: 1.85 },
  'timer-outline': { component: Timer, strokeWidth: 1.85 },
  'calendar-outline': { component: Calendar, strokeWidth: 1.85 },
  'hourglass-outline': { component: Hourglass, strokeWidth: 1.85 },
  'trending-up': { component: TrendingUp, strokeWidth: 2 },
  'trending-down': { component: TrendingDown, strokeWidth: 2 },
  'trash-outline': { component: Trash2, strokeWidth: 1.85 },
  'copy-outline': { component: Copy, strokeWidth: 1.85 },
  'create-outline': { component: Pencil, strokeWidth: 1.85 },
  'pencil-outline': { component: Pencil, strokeWidth: 1.85 },
  'albums-outline': { component: Layers, strokeWidth: 1.85 },
  'cut-outline': { component: Scissors, strokeWidth: 1.85 },
  'shuffle-outline': { component: Shuffle, strokeWidth: 1.85 },
  refresh: { component: RefreshCw, strokeWidth: 2 },
  'refresh-outline': { component: RefreshCw, strokeWidth: 1.9 },
  'sync-outline': { component: RefreshCw, strokeWidth: 1.9 },
  'swap-horizontal': { component: ArrowLeftRight, strokeWidth: 2 },
  'swap-horizontal-outline': { component: ArrowLeftRight, strokeWidth: 1.9 },
  sunny: { component: Sun, strokeWidth: 1.9 },
  'sunny-outline': { component: Sun, strokeWidth: 1.85 },
  moon: { component: Moon, strokeWidth: 1.9 },
  'moon-outline': { component: Moon, strokeWidth: 1.85 },
  'qr-code-outline': { component: QrCode, strokeWidth: 1.85 },
  'scan-outline': { component: ScanLine, strokeWidth: 1.85 },
  'cloud-upload': { component: UploadCloud, strokeWidth: 1.9 },
  'cloud-upload-outline': { component: UploadCloud, strokeWidth: 1.85 },
  'cloud-done-outline': { component: CloudCheck, strokeWidth: 1.85 },
  'download-outline': { component: Download, strokeWidth: 1.85 },
  'share-outline': { component: Share2, strokeWidth: 1.85 },
  'key-outline': { component: KeyRound, strokeWidth: 1.85 },
  'folder-outline': { component: Folder, strokeWidth: 1.85 },
  'pricetag-outline': { component: Tag, strokeWidth: 1.85 },
  'eye-outline': { component: Eye, strokeWidth: 1.85 },
  'eye-off-outline': { component: EyeOff, strokeWidth: 1.85 },
  'image-outline': { component: ImageLucide, strokeWidth: 1.85 },
  'images-outline': { component: Images, strokeWidth: 1.85 },
  'camera-outline': { component: Camera, strokeWidth: 1.85 },
  'clipboard-outline': { component: ClipboardList, strokeWidth: 1.85 },
  'link-outline': { component: Link2, strokeWidth: 1.85 },
  'log-out-outline': { component: LogOut, strokeWidth: 1.85 },
  'notifications-outline': { component: Bell, strokeWidth: 1.85 },
  'phone-portrait-outline': { component: Smartphone, strokeWidth: 1.85 },
};

export type AppIconName = keyof typeof ICON_REGISTRY;

export interface AppIconProps {
  name: string;
  size?: number;
  color?: string;
  weight?: string;
  style?: StyleProp<ViewStyle>;
}

interface AppIconComponentType extends React.FC<AppIconProps> {
  glyphMap: Record<AppIconName, number>;
}

const AppIconImpl: React.FC<AppIconProps> = React.memo(function AppIcon({
  name,
  size = 20,
  color = '#1D1D1F',
  style,
}) {
  const entry = ICON_REGISTRY[name] || { component: BookOpen, strokeWidth: 1.85 };
  const IconComp = entry.component;
  return (
    <IconComp
      size={size}
      color={color}
      strokeWidth={entry.strokeWidth ?? 1.85}
      fill={entry.filled ? color : 'none'}
      style={style}
    />
  );
});

const AppIcon = AppIconImpl as AppIconComponentType;
AppIcon.glyphMap = {} as Record<AppIconName, number>;

export { AppIcon };
export default AppIcon;
