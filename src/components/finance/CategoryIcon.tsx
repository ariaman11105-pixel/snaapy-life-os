import {
  BookOpen,
  Briefcase,
  Car,
  Coffee,
  GraduationCap,
  Home,
  PiggyBank,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Utensils,
  Wifi,
} from "lucide-react";

export function renderCategoryIcon(iconName: string, className = "h-4 w-4") {
  switch (iconName) {
    case "home":
      return <Home className={className} />;
    case "graduation-cap":
      return <GraduationCap className={className} />;
    case "coffee":
      return <Coffee className={className} />;
    case "shield-check":
      return <ShieldCheck className={className} />;
    case "piggy-bank":
      return <PiggyBank className={className} />;
    case "utensils":
      return <Utensils className={className} />;
    case "car":
      return <Car className={className} />;
    case "wifi":
      return <Wifi className={className} />;
    case "shopping-bag":
      return <ShoppingBag className={className} />;
    case "book-open":
      return <BookOpen className={className} />;
    case "briefcase":
      return <Briefcase className={className} />;
    case "sparkles":
      return <Sparkles className={className} />;
    default:
      return <Tag className={className} />;
  }
}
