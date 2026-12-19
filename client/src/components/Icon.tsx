import {
  Users, Handshake, TrendingUp, Sprout, Compass, Star, Scale, Shield, Heart, BookOpen, Lightbulb, GraduationCap,
  UserRound, Clapperboard, Images, FileImage, RotateCcw, Link as LinkIcon, type LucideIcon,
} from 'lucide-react';

const MAP: Record<string, LucideIcon> = {
  users: Users,
  handshake: Handshake,
  'trending-up': TrendingUp,
  sprout: Sprout,
  compass: Compass,
  star: Star,
  scale: Scale,
  shield: Shield,
  heart: Heart,
  'book-open': BookOpen,
  lightbulb: Lightbulb,
  'graduation-cap': GraduationCap,
  'user-round': UserRound,
  clapperboard: Clapperboard,
  images: Images,
  'file-image': FileImage,
  'rotate-ccw': RotateCcw,
  link: LinkIcon,
};

export const ICON_NAMES = Object.keys(MAP);

export function Icon({ name, className, strokeWidth = 2 }: { name: string; className?: string; strokeWidth?: number }) {
  const C = MAP[name] ?? Star;
  return <C className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
