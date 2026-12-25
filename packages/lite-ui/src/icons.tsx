/**
 * 아이콘은 Tabler 한 세트만. 선 굵기 1.8 (24 기준. 20px 에서 1.5px — 본사 · 점주 앱 packages/ui 의 Icon 과 같다), 기본 크기 20 (size-5), 글자 옆 작은 것만 16 (size-4).
 * 화면은 여기 이름으로 가져온다. 다른 세트를 섞지 않는다.
 */
import {
  IconAlertTriangle,
  IconBan,
  IconBell,
  IconBellRinging,
  IconBookmark,
  IconBuildingStore,
  IconCoins,
  IconBulb,
  IconCalendarClock,
  IconCalendarStats,
  IconChartLine,
  IconCheck,
  IconChecks,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconCircleCheck,
  IconCircleX,
  IconClock,
  IconCreditCard,
  IconCrown,
  IconDeviceLaptop,
  IconDeviceMobile,
  IconPencil,
  IconExternalLink,
  IconMoped,
  IconEye,
  IconFileText,
  IconHeadset,
  IconHeart,
  IconHome,
  IconInbox,
  IconLink,
  IconLoader2,
  IconLock,
  IconLogout,
  IconMenu2,
  IconMessage2,
  IconMessageCircle,
  IconMessageCircleExclamation,
  IconMessageReply,
  IconMessages,
  IconMinus,
  IconPhoto,
  IconPhotoPlus,
  IconPlus,
  IconPointer,
  IconQuote,
  IconReceipt,
  IconRefresh,
  IconRobot,
  IconRotateClockwise,
  IconSearch,
  IconSend,
  IconSettings,
  IconAdjustments,
  IconShield,
  IconShieldCheck,
  IconSparkles,
  IconStar,
  IconStarFilled,
  IconThumbDown,
  IconThumbUp,
  IconTrash,
  IconUserX,
  IconUsers,
  IconWallet,
  IconWand,
  IconX,
  type IconProps,
} from '@tabler/icons-react';
import type { ComponentType } from 'react';

export type LiteIcon = ComponentType<IconProps>;

const line = (C: ComponentType<IconProps>): LiteIcon => {
  const I = (p: IconProps) => <C size={20} stroke={1.8} aria-hidden {...p} />;
  I.displayName = C.displayName;
  return I;
};

export const AlertTriangle = line(IconAlertTriangle);
export const Ban = line(IconBan);
export const Bell = line(IconBell);
export const BellRing = line(IconBellRinging);
export const Bookmark = line(IconBookmark);
export const StoreIcon = line(IconBuildingStore);
export const Moped = line(IconMoped);
export const Coins = line(IconCoins);
export const Lightbulb = line(IconBulb);
export const CalendarClock = line(IconCalendarClock);
export const CalendarRange = line(IconCalendarStats);
export const ChartIcon = line(IconChartLine);
export const Check = line(IconCheck);
export const CheckCheck = line(IconChecks);
export const ChevronDown = line(IconChevronDown);
export const ChevronLeft = line(IconChevronLeft);
export const ChevronRight = line(IconChevronRight);
export const CheckCircle = line(IconCircleCheck);
export const XCircle = line(IconCircleX);
export const Clock = line(IconClock);
export const CreditCard = line(IconCreditCard);
export const Crown = line(IconCrown);
export const Laptop = line(IconDeviceLaptop);
export const Smartphone = line(IconDeviceMobile);
export const PenSquare = line(IconPencil);
export const ExternalLink = line(IconExternalLink);
export const Eye = line(IconEye);
export const FileText = line(IconFileText);
export const Headphones = line(IconHeadset);
export const Heart = line(IconHeart);
export const HomeIcon = line(IconHome);
export const InboxIcon = line(IconInbox);
export const LinkIcon = line(IconLink);
export const Loader = line(IconLoader2);
export const Lock = line(IconLock);
export const LogOut = line(IconLogout);
export const Menu = line(IconMenu2);
export const MessageSquare = line(IconMessage2);
export const MessageCircle = line(IconMessageCircle);
export const MessageWarning = line(IconMessageCircleExclamation);
export const MessageReply = line(IconMessageReply);
export const Messages = line(IconMessages);
export const Minus = line(IconMinus);
export const ImageIcon = line(IconPhoto);
export const ImagePlus = line(IconPhotoPlus);
export const Plus = line(IconPlus);
export const Pointer = line(IconPointer);
export const Quote = line(IconQuote);
export const Receipt = line(IconReceipt);
export const Refresh = line(IconRefresh);
export const Robot = line(IconRobot);
export const RotateCw = line(IconRotateClockwise);
export const Search = line(IconSearch);
export const Send = line(IconSend);
export const Settings = line(IconSettings);
export const Adjustments = line(IconAdjustments);
export const Shield = line(IconShield);
export const ShieldCheck = line(IconShieldCheck);
export const Sparkles = line(IconSparkles);
export const Star = line(IconStar);
export const StarFilled: LiteIcon = IconStarFilled;
export const ThumbsDown = line(IconThumbDown);
export const ThumbsUp = line(IconThumbUp);
export const Trash = line(IconTrash);
export const UserX = line(IconUserX);
export const Users = line(IconUsers);
export const Wallet = line(IconWallet);
export const Wand = line(IconWand);
export const X = line(IconX);
