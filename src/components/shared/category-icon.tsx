import {
  BookOpen, Briefcase, Code2, GraduationCap, Handshake, Lightbulb, Megaphone, MonitorSmartphone, Palette, Rocket, Sparkles, TrendingUp,
  type LucideIcon,
} from "lucide-react";

// Allowlist от икони, които администраторът може да избира за направленията.
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Briefcase, Megaphone, Handshake, Code2, Sparkles, Rocket, MonitorSmartphone, TrendingUp, Palette, Lightbulb, GraduationCap, BookOpen,
};

export function CategoryIcon({ name, className }: { name: string | null | undefined; className?: string }) {
  const Icon = (name && CATEGORY_ICONS[name]) || BookOpen;
  return <Icon className={className} aria-hidden />;
}
