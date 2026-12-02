import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import {
  type Icon as PhosphorIconComponent,
  type IconWeight,
  BookOpenIcon,
  HouseIcon,
  ChartBarIcon,
  ChartLineUpIcon,
  FlameIcon,
  SparkleIcon,
  QrCodeIcon,
  CalculatorIcon,
  FlaskIcon,
  GlobeHemisphereWestIcon,
  LightbulbIcon,
  FileTextIcon,
  GraduationCapIcon,
  BriefcaseIcon,
  FirstAidKitIcon,
  ScalesIcon,
  BookmarkSimpleIcon,
  ClockIcon,
  TimerIcon,
  CalendarBlankIcon,
  CheckIcon,
  CheckCircleIcon,
  ChecksIcon,
  XIcon,
  XCircleIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CaretUpIcon,
  CaretDownIcon,
  PlusIcon,
  MinusIcon,
  MinusCircleIcon,
  TrashIcon,
  CopyIcon,
  PencilSimpleIcon,
  ScissorsIcon,
  ShuffleIcon,
  PlayIcon,
  PlayCircleIcon,
  SunIcon,
  MoonStarsIcon,
  MagnifyingGlassIcon,
  SlidersHorizontalIcon,
  CloudArrowUpIcon,
  CloudCheckIcon,
  DownloadSimpleIcon,
  ShareNetworkIcon,
  KeyIcon,
  FolderSimpleIcon,
  TagIcon,
  EyeIcon,
  EyeSlashIcon,
  FlagIcon,
  HourglassIcon,
  ImageIcon,
  ImagesIcon,
  CameraIcon,
  ClipboardTextIcon,
  LinkSimpleIcon,
  SignOutIcon,
  BellIcon,
  DeviceMobileIcon,
  GearSixIcon,
  ShieldCheckIcon,
  ArrowsLeftRightIcon,
  ArrowsClockwiseIcon,
  TrendUpIcon,
  TrendDownIcon,
  WarningCircleIcon,
  QuestionIcon,
  SquaresFourIcon,
  DotsThreeIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  ArrowUUpLeftIcon,
  CheckSquareIcon,
  SquareIcon,
  CircleIcon,
  LightningIcon,
  ScanIcon,
  PaperclipIcon,
} from 'phosphor-react-native';

interface IconEntry {
  component: PhosphorIconComponent;
  weight: IconWeight;
}

const ICON_REGISTRY: Record<string, IconEntry> = {
  // Navigation & Dock
  home: { component: HouseIcon, weight: 'duotone' },
  'home-outline': { component: HouseIcon, weight: 'duotone' },
  'stats-chart': { component: ChartBarIcon, weight: 'duotone' },
  'stats-chart-outline': { component: ChartBarIcon, weight: 'duotone' },
  'analytics-outline': { component: ChartLineUpIcon, weight: 'duotone' },
  play: { component: PlayIcon, weight: 'duotone' },
  'play-outline': { component: PlayIcon, weight: 'duotone' },
  'play-circle': { component: PlayCircleIcon, weight: 'duotone' },
  search: { component: MagnifyingGlassIcon, weight: 'duotone' },
  'search-outline': { component: MagnifyingGlassIcon, weight: 'duotone' },
  'ellipsis-horizontal': { component: DotsThreeIcon, weight: 'bold' },
  'grid-outline': { component: SquaresFourIcon, weight: 'duotone' },
  options: { component: SlidersHorizontalIcon, weight: 'duotone' },
  'settings-outline': { component: GearSixIcon, weight: 'duotone' },

  // Subject & Study Objects (Duotone Craft!)
  'book-outline': { component: BookOpenIcon, weight: 'duotone' },
  book: { component: BookOpenIcon, weight: 'duotone' },
  'calculator-outline': { component: CalculatorIcon, weight: 'duotone' },
  'flask-outline': { component: FlaskIcon, weight: 'duotone' },
  'globe-outline': { component: GlobeHemisphereWestIcon, weight: 'duotone' },
  'bulb-outline': { component: LightbulbIcon, weight: 'duotone' },
  bulb: { component: LightbulbIcon, weight: 'duotone' },
  'document-text': { component: FileTextIcon, weight: 'duotone' },
  'document-text-outline': { component: FileTextIcon, weight: 'duotone' },
  'document-attach-outline': { component: PaperclipIcon, weight: 'duotone' },
  'school-outline': { component: GraduationCapIcon, weight: 'duotone' },
  'briefcase-outline': { component: BriefcaseIcon, weight: 'duotone' },
  'medkit-outline': { component: FirstAidKitIcon, weight: 'duotone' },
  'library-outline': { component: ScalesIcon, weight: 'duotone' },

  // Actions, Media & Files
  add: { component: PlusIcon, weight: 'bold' },
  remove: { component: MinusIcon, weight: 'bold' },
  close: { component: XIcon, weight: 'bold' },
  'close-circle': { component: XCircleIcon, weight: 'duotone' },
  checkmark: { component: CheckIcon, weight: 'bold' },
  'checkmark-circle': { component: CheckCircleIcon, weight: 'duotone' },
  'checkmark-circle-outline': { component: CheckCircleIcon, weight: 'duotone' },
  'checkmark-done': { component: ChecksIcon, weight: 'bold' },
  'checkmark-done-outline': { component: ChecksIcon, weight: 'bold' },
  'checkmark-done-circle': { component: CheckCircleIcon, weight: 'duotone' },
  'chevron-back': { component: CaretLeftIcon, weight: 'bold' },
  'chevron-forward': { component: CaretRightIcon, weight: 'bold' },
  'chevron-up': { component: CaretUpIcon, weight: 'bold' },
  'chevron-down': { component: CaretDownIcon, weight: 'bold' },
  'arrow-forward': { component: ArrowRightIcon, weight: 'bold' },
  'arrow-up': { component: ArrowUpIcon, weight: 'bold' },
  'return-down-back': { component: ArrowUUpLeftIcon, weight: 'bold' },

  // Status, Bookmarks, Checkboxes & Badges
  bookmark: { component: BookmarkSimpleIcon, weight: 'fill' },
  'bookmark-outline': { component: BookmarkSimpleIcon, weight: 'duotone' },
  flag: { component: FlagIcon, weight: 'fill' },
  'flag-outline': { component: FlagIcon, weight: 'duotone' },
  flame: { component: FlameIcon, weight: 'duotone' },
  'flame-outline': { component: FlameIcon, weight: 'duotone' },
  flash: { component: LightningIcon, weight: 'duotone' },
  'flash-outline': { component: LightningIcon, weight: 'duotone' },
  sparkles: { component: SparkleIcon, weight: 'duotone' },
  'sparkles-outline': { component: SparkleIcon, weight: 'duotone' },
  checkbox: { component: CheckSquareIcon, weight: 'fill' },
  'square-outline': { component: SquareIcon, weight: 'regular' },
  'ellipse-outline': { component: CircleIcon, weight: 'regular' },
  'remove-circle-outline': { component: MinusCircleIcon, weight: 'duotone' },
  'alert-circle': { component: WarningCircleIcon, weight: 'duotone' },
  'help-circle-outline': { component: QuestionIcon, weight: 'duotone' },
  'shield-checkmark-outline': { component: ShieldCheckIcon, weight: 'duotone' },

  // Tools, Time & Cloud
  'time-outline': { component: ClockIcon, weight: 'duotone' },
  'timer-outline': { component: TimerIcon, weight: 'duotone' },
  'calendar-outline': { component: CalendarBlankIcon, weight: 'duotone' },
  'hourglass-outline': { component: HourglassIcon, weight: 'duotone' },
  'trending-up': { component: TrendUpIcon, weight: 'bold' },
  'trending-down': { component: TrendDownIcon, weight: 'bold' },
  'trash-outline': { component: TrashIcon, weight: 'duotone' },
  'copy-outline': { component: CopyIcon, weight: 'duotone' },
  'create-outline': { component: PencilSimpleIcon, weight: 'duotone' },
  'cut-outline': { component: ScissorsIcon, weight: 'duotone' },
  'shuffle-outline': { component: ShuffleIcon, weight: 'duotone' },
  refresh: { component: ArrowsClockwiseIcon, weight: 'bold' },
  'refresh-outline': { component: ArrowsClockwiseIcon, weight: 'bold' },
  'sync-outline': { component: ArrowsClockwiseIcon, weight: 'bold' },
  'swap-horizontal': { component: ArrowsLeftRightIcon, weight: 'bold' },
  sunny: { component: SunIcon, weight: 'duotone' },
  'sunny-outline': { component: SunIcon, weight: 'duotone' },
  moon: { component: MoonStarsIcon, weight: 'duotone' },
  'moon-outline': { component: MoonStarsIcon, weight: 'duotone' },
  'qr-code-outline': { component: QrCodeIcon, weight: 'duotone' },
  'scan-outline': { component: ScanIcon, weight: 'duotone' },
  'cloud-upload': { component: CloudArrowUpIcon, weight: 'duotone' },
  'cloud-upload-outline': { component: CloudArrowUpIcon, weight: 'duotone' },
  'cloud-done-outline': { component: CloudCheckIcon, weight: 'duotone' },
  'download-outline': { component: DownloadSimpleIcon, weight: 'duotone' },
  'share-outline': { component: ShareNetworkIcon, weight: 'duotone' },
  'key-outline': { component: KeyIcon, weight: 'duotone' },
  'folder-outline': { component: FolderSimpleIcon, weight: 'duotone' },
  'pricetag-outline': { component: TagIcon, weight: 'duotone' },
  'eye-outline': { component: EyeIcon, weight: 'duotone' },
  'eye-off-outline': { component: EyeSlashIcon, weight: 'duotone' },
  'image-outline': { component: ImageIcon, weight: 'duotone' },
  'images-outline': { component: ImagesIcon, weight: 'duotone' },
  'camera-outline': { component: CameraIcon, weight: 'duotone' },
  'clipboard-outline': { component: ClipboardTextIcon, weight: 'duotone' },
  'link-outline': { component: LinkSimpleIcon, weight: 'duotone' },
  'log-out-outline': { component: SignOutIcon, weight: 'duotone' },
  'notifications-outline': { component: BellIcon, weight: 'duotone' },
  'phone-portrait-outline': { component: DeviceMobileIcon, weight: 'duotone' },
};

export type AppIconName = keyof typeof ICON_REGISTRY;

export interface AppIconProps {
  name: string;
  size?: number;
  color?: string;
  weight?: IconWeight;
  style?: StyleProp<ViewStyle>;
}

interface AppIconComponentType extends React.FC<AppIconProps> {
  glyphMap: Record<AppIconName, number>;
}

/**
 * Tree-shaken Phosphor Duotone Icon System for Quizzz:
 * Crisp Retina SVG icons (zero blurry web fonts) with tactile duotone fills
 * for editorial/navigation symbols and bold geometry for directional UI controls.
 */
const AppIconImpl: React.FC<AppIconProps> = React.memo(function AppIcon({
  name,
  size = 20,
  color = '#1C1C1E',
  weight,
  style,
}) {
  const entry = ICON_REGISTRY[name] || { component: BookOpenIcon, weight: 'duotone' as IconWeight };
  const IconComp = entry.component;
  return (
    <IconComp
      size={size}
      color={color}
      weight={weight || entry.weight}
      style={style}
    />
  );
});

const AppIcon = AppIconImpl as AppIconComponentType;
AppIcon.glyphMap = {} as Record<AppIconName, number>;

export { AppIcon };
export default AppIcon;
