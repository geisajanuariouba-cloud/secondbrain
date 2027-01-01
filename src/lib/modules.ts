import {
  LayoutDashboard,
  CalendarHeart,
  GraduationCap,
  Wallet,
  BookOpen,
  Palette,
  ShoppingBag,
  MapPin,
  Sparkles,
  Settings,
  BarChart3,
  HeartPulse,
  Target,
  KeyRound,
  type LucideIcon,
} from "lucide-react";

export type ModuleDef = {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  available: boolean;
  accent: string;
  groupLabel?: string; // renders a section divider above this item
};

export const MODULES: ModuleDef[] = [
  // ── CORE ──
  { key: "dashboard", label: "Dashboard", href: "/", icon: LayoutDashboard, available: true, accent: "var(--primary)", groupLabel: "CORE" },
  { key: "rotina", label: "Rotina", href: "/rotina", icon: CalendarHeart, available: true, accent: "var(--c-pink)" },
  { key: "estudos", label: "Estudos", href: "/estudos", icon: GraduationCap, available: true, accent: "var(--secondary)" },
  // ── VIDA ──
  { key: "financeiro", label: "Financeiro", href: "/financeiro", icon: Wallet, available: true, accent: "var(--success)", groupLabel: "VIDA" },
  { key: "saude", label: "Saúde & Fitness", href: "/saude", icon: HeartPulse, available: true, accent: "var(--c-rose)" },
  { key: "selfcare", label: "Autocuidado & Escrita", href: "/self-care", icon: Sparkles, available: true, accent: "var(--c-lilac)" },
  // ── PESSOAL ──
  { key: "livros", label: "Livros", href: "/livros", icon: BookOpen, available: true, accent: "var(--c-amber)", groupLabel: "PESSOAL" },
  { key: "hobbies", label: "Hobbies", href: "/hobbies", icon: Palette, available: true, accent: "var(--c-cyan)" },
  { key: "compras", label: "Compras", href: "/compras", icon: ShoppingBag, available: true, accent: "var(--accent)" },
  { key: "viagens", label: "Viagens", href: "/viagens", icon: MapPin, available: true, accent: "var(--c-cyan)" },
  { key: "metas", label: "Metas", href: "/metas", icon: Target, available: true, accent: "var(--c-amber)" },
  // ── INSIGHTS ──
  { key: "metricas", label: "Métricas", href: "/metricas", icon: BarChart3, available: true, accent: "var(--primary)", groupLabel: "INSIGHTS" },
  // ── SISTEMA ──
  { key: "senhas", label: "Senhas & Contas", href: "/senhas", icon: KeyRound, available: true, accent: "var(--c-amber)", groupLabel: "SISTEMA" },
  { key: "config", label: "Configurações", href: "/configuracoes", icon: Settings, available: true, accent: "var(--text-secondary)" },
];
