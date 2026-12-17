import {
  AddressBookIcon,
  ArrowClockwiseIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  ArrowsInSimpleIcon,
  ArrowsOutSimpleIcon,
  BellIcon,
  CameraIcon,
  CameraRotateIcon,
  CaretDownIcon,
  CaretRightIcon,
  ChatCircleDotsIcon,
  ChatsCircleIcon,
  CheckIcon,
  ChecksIcon,
  ClosedCaptioningIcon,
  CopyIcon,
  DotsThreeIcon,
  FileIcon,
  FlagIcon,
  GearIcon,
  GlobeSimpleIcon,
  ImageIcon,
  InfoIcon,
  LinkIcon,
  LockSimpleIcon,
  MagnifyingGlassIcon,
  MicrophoneIcon,
  MicrophoneSlashIcon,
  MicrophoneStageIcon,
  PaperclipIcon,
  PauseIcon,
  PencilSimpleIcon,
  PhoneCallIcon,
  PhoneDisconnectIcon,
  PhoneIcon,
  PhoneIncomingIcon,
  PhoneOutgoingIcon,
  PhonePlusIcon,
  PhoneXIcon,
  PictureInPictureIcon,
  PlayIcon,
  PlusIcon,
  ProhibitIcon,
  ShieldCheckIcon,
  SignOutIcon,
  SpeakerHighIcon,
  TranslateIcon,
  UserPlusIcon,
  UsersIcon,
  VideoCameraIcon,
  VideoCameraSlashIcon,
  WarningCircleIcon,
  WaveformIcon,
  WifiSlashIcon,
  XIcon,
  type Icon as PhosphorIcon,
} from "@phosphor-icons/react";

/** Icon names follow the ids in SPEC 3.4 (without the `i-` prefix). */
const ICONS = {
  back: ArrowLeftIcon,
  "call-in": PhoneIncomingIcon,
  "call-out": PhoneOutgoingIcon,
  chat: ChatCircleDotsIcon,
  check: CheckIcon,
  checks: ChecksIcon,
  compose: PencilSimpleIcon,
  down: CaretDownIcon,
  end: PhoneDisconnectIcon,
  expand: ArrowsOutSimpleIcon,
  flip: CameraRotateIcon,
  info: InfoIcon,
  link: LinkIcon,
  lock: LockSimpleIcon,
  mic: MicrophoneIcon,
  "mic-off": MicrophoneSlashIcon,
  minimize: ArrowsInSimpleIcon,
  more: DotsThreeIcon,
  people: UsersIcon,
  "person-plus": UserPlusIcon,
  phone: PhoneIcon,
  "phone-plus": PhonePlusIcon,
  pip: PictureInPictureIcon,
  plus: PlusIcon,
  search: MagnifyingGlassIcon,
  send: ArrowUpIcon,
  settings: GearIcon,
  translate: TranslateIcon,
  video: VideoCameraIcon,
  "video-off": VideoCameraSlashIcon,
  volume: SpeakerHighIcon,
  x: XIcon,
  missed: PhoneXIcon,
  attach: PaperclipIcon,
  camera: CameraIcon,
  image: ImageIcon,
  file: FileIcon,
  play: PlayIcon,
  pause: PauseIcon,
  warning: WarningCircleIcon,
  offline: WifiSlashIcon,
  retry: ArrowClockwiseIcon,
  globe: GlobeSimpleIcon,
  voice: WaveformIcon,
  captions: ClosedCaptioningIcon,
  bell: BellIcon,
  shield: ShieldCheckIcon,
  "sign-out": SignOutIcon,
  next: CaretRightIcon,
  contact: AddressBookIcon,
  // App-icon tiles on the welcome screen (SPEC 4.20).
  chats: ChatsCircleIcon,
  "phone-call": PhoneCallIcon,
  "mic-stage": MicrophoneStageIcon,
  copy: CopyIcon,
  block: ProhibitIcon,
  flag: FlagIcon,
} satisfies Record<string, PhosphorIcon>;

export type IconName = keyof typeof ICONS;

/** SPEC 3.2: Regular by default, Fill for the open tab and app tiles, Duotone on tiles. */
export type IconWeight = "regular" | "fill" | "duotone";

/** SPEC 3.3 sizes. */
export type IconSize = 16 | 20 | 22 | 24 | 26 | 28 | 30 | 36;

type IconProps = {
  name: IconName;
  weight?: IconWeight;
  size?: IconSize;
  /** Spoken name. Leave out when the icon is decorative or its button already has a label. */
  label?: string;
  className?: string | undefined;
};

/** A Phosphor icon in `currentColor`. Decorative unless it has a `label`. */
export function Icon({ name, weight = "regular", size = 24, label, className }: IconProps) {
  const Glyph = ICONS[name];
  const a11y = label
    ? ({ role: "img", "aria-label": label } as const)
    : ({ "aria-hidden": true } as const);
  return (
    <Glyph
      weight={weight}
      size={size}
      className={className}
      focusable="false"
      style={{ flex: "none" }}
      {...a11y}
    />
  );
}
