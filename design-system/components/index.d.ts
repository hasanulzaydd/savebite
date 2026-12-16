import type { ReactNode, ButtonHTMLAttributes, AnchorHTMLAttributes, ChangeEvent, Ref } from 'react';

export type Tone = 'yellow' | 'pink' | 'olive' | 'blue';
export type IconName =
  | 'search' | 'bell' | 'user' | 'settings' | 'grid' | 'calendar' | 'users' | 'chart' | 'book'
  | 'bookmark' | 'chat' | 'dollar' | 'doc' | 'logout' | 'stethoscope' | 'video' | 'heart' | 'plus'
  | 'chevron-down' | 'chevron-left' | 'arrow-left' | 'arrow-right' | 'refresh' | 'download'
  | 'store' | 'bag' | 'utensils';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary = ink fill; secondary = frame outline; pink = pastel fill. Default primary. */
  variant?: 'primary' | 'secondary' | 'pink';
  size?: 'md' | 'sm';
  /** Leading icon. */
  icon?: IconName;
  /** Stretch to the container width. */
  block?: boolean;
  children?: ReactNode;
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** Accessible name; also the tooltip. Required. */
  label: string;
  /** dark = ink disc (top bar); outline = rounded square; pink = accent disc; ghost = no fill. Default dark. */
  variant?: 'dark' | 'outline' | 'pink' | 'ghost';
  size?: 'md' | 'sm';
}

export interface IconProps {
  name: IconName;
  /** px, default 20 */
  size?: number;
  strokeWidth?: number;
  /** Give a label only when the icon stands alone and means something. */
  label?: string;
  className?: string;
}

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Selected: solid ink. Unselected: dashed outline. */
  active?: boolean;
  children?: ReactNode;
}

export interface TagProps {
  tone?: Tone | 'neutral';
  children?: ReactNode;
  className?: string;
}

export interface TimePillProps {
  /** surface on a coloured row; a pastel on a sunken row. Default surface. */
  tone?: Tone | 'surface';
  children?: ReactNode;
  className?: string;
}

export interface AvatarProps {
  initials: string;
  /** Full name, used as the accessible name. */
  name?: string;
  tone?: Tone | 'neutral';
  /** Default hex. */
  shape?: 'hex' | 'circle';
  className?: string;
}

export interface StatCardProps {
  tone?: Tone;
  /** Ends with a colon: "Patients:" */
  title: ReactNode;
  stats?: { value: ReactNode; label: ReactNode }[];
  /** One decorative shape in the deep tone, top-right. */
  shape?: 'cross' | 'heart' | 'triangle' | 'burst';
  /** A chart or extra content below the stats. */
  children?: ReactNode;
  className?: string;
}

export interface ListRowProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconName;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Shown in a TimePill at the end. */
  time?: ReactNode;
  tone?: Tone;
  /** Selected row turns pink. */
  active?: boolean;
}

export interface NavItemProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  icon?: IconName;
  active?: boolean;
  children?: ReactNode;
}

export interface SearchFieldProps {
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  label?: string;
  onChange?: (e: ChangeEvent<HTMLInputElement>) => void;
  /** Scope chips shown after "In:". */
  scopes?: string[];
  scope?: string;
  onScope?: (scope: string) => void;
  className?: string;
}

export interface NearbyMapPartner {
  id: string;
  name: string;
  businessType: string;
  location: { lat: number; lng: number };
  availableListingsCount: number;
  nearestPickupEnd: string;
  distanceKm: number;
  listingsUrl: string;
  directionsUrl: string;
}

export interface NearbyMapProps {
  partners: NearbyMapPartner[];
  mapRef: Ref<HTMLDivElement>;
  destinationControl: ReactNode;
  loadingPartners?: boolean;
  loadingLocations?: boolean;
  partnerError?: boolean;
  selectedPartnerId?: string;
  mapStatus?: 'loading' | 'ready' | 'error';
  locationStatus?: ReactNode;
  unlocatedPartnerCount?: number;
  onSelectPartner: (partner: NearbyMapPartner) => void;
  className?: string;
}

export declare const Button: (props: ButtonProps) => JSX.Element;
export declare const IconButton: (props: IconButtonProps) => JSX.Element;
export declare const Icon: (props: IconProps) => JSX.Element;
export declare const Chip: (props: ChipProps) => JSX.Element;
export declare const Tag: (props: TagProps) => JSX.Element;
export declare const TimePill: (props: TimePillProps) => JSX.Element;
export declare const Avatar: (props: AvatarProps) => JSX.Element;
export declare const StatCard: (props: StatCardProps) => JSX.Element;
export declare const ListRow: (props: ListRowProps) => JSX.Element;
export declare const NavItem: (props: NavItemProps) => JSX.Element;
export declare const SearchField: (props: SearchFieldProps) => JSX.Element;
export declare const NearbyMap: (props: NearbyMapProps) => JSX.Element;

/** SaveBite addition (FoodBot): one message in an assistant conversation. */
export interface ChatMessageProps {
  /** 'user' = right, ink; 'assistant' = left, blue, with `name` above. */
  from: 'user' | 'assistant';
  /** Sender name shown above assistant messages, e.g. "FoodBot". */
  name?: string;
  children: ReactNode;
}
