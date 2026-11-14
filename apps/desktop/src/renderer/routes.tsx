import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import {
  Home,
  Landmark,
  Wallet,
  ChartNoAxesCombined,
  CreditCard,
  Plane,
  FlaskConical,
  Newspaper,
  Users,
  Sparkles,
  ChartColumn,
  Link2,
  Settings,
  type LucideIcon,
} from "lucide-react";
export type RouteId =
  | "home"
  | "banking"
  | "spending"
  | "investments"
  | "cards"
  | "trips"
  | "wealth-lab"
  | "market"
  | "household"
  | "tywin"
  | "reports"
  | "connections"
  | "settings";
export type RouteDefinition = {
  id: RouteId;
  path: string;
  label: string;
  group: "Workspace" | "Intelligence" | "Management";
  icon: LucideIcon;
  availability: "demo" | "preview";
  component: LazyExoticComponent<ComponentType>;
  breadcrumb: string;
  shortcut?: string;
};
export const routes: readonly RouteDefinition[] = [
  {
    id: "home",
    path: "/",
    label: "Home",
    group: "Workspace",
    icon: Home,
    availability: "demo",
    component: lazy(() => import("./pages/Home")),
    breadcrumb: "Overview",
  },
  {
    id: "banking",
    path: "/banking",
    label: "Banking",
    group: "Workspace",
    icon: Landmark,
    availability: "demo",
    component: lazy(() => import("./pages/Banking")),
    breadcrumb: "Accounts",
  },
  {
    id: "spending",
    path: "/spending",
    label: "Spending",
    group: "Workspace",
    icon: Wallet,
    availability: "demo",
    component: lazy(() => import("./pages/Spending")),
    breadcrumb: "Cash flow",
  },
  {
    id: "investments",
    path: "/investments",
    label: "Investments",
    group: "Workspace",
    icon: ChartNoAxesCombined,
    availability: "demo",
    component: lazy(() => import("./pages/Investments")),
    breadcrumb: "Portfolio",
  },
  {
    id: "cards",
    path: "/cards",
    label: "Cards & Rewards",
    group: "Workspace",
    icon: CreditCard,
    availability: "demo",
    component: lazy(() => import("./pages/Cards")),
    breadcrumb: "Wallet",
  },
  {
    id: "trips",
    path: "/trips",
    label: "Trips & Goals",
    group: "Workspace",
    icon: Plane,
    availability: "demo",
    component: lazy(() => import("./pages/Trips")),
    breadcrumb: "Plans",
  },
  {
    id: "wealth-lab",
    path: "/wealth-lab",
    label: "Wealth Lab",
    group: "Intelligence",
    icon: FlaskConical,
    availability: "preview",
    component: lazy(() => import("./pages/WealthLab")),
    breadcrumb: "Scenarios",
  },
  {
    id: "market",
    path: "/market",
    label: "Market Intelligence",
    group: "Intelligence",
    icon: Newspaper,
    availability: "demo",
    component: lazy(() => import("./pages/Market")),
    breadcrumb: "Research",
  },
  {
    id: "tywin",
    path: "/tywin",
    label: "Tywin",
    group: "Intelligence",
    icon: Sparkles,
    availability: "preview",
    component: lazy(() => import("./pages/Tywin")),
    breadcrumb: "Assistant",
  },
  {
    id: "household",
    path: "/household",
    label: "Household",
    group: "Management",
    icon: Users,
    availability: "preview",
    component: lazy(() => import("./pages/Household")),
    breadcrumb: "Ownership",
  },
  {
    id: "reports",
    path: "/reports",
    label: "Reports",
    group: "Management",
    icon: ChartColumn,
    availability: "preview",
    component: lazy(() => import("./pages/Reports")),
    breadcrumb: "Summaries",
  },
  {
    id: "connections",
    path: "/connections",
    label: "Connections",
    group: "Management",
    icon: Link2,
    availability: "preview",
    component: lazy(() => import("./pages/Connections")),
    breadcrumb: "Catalog",
  },
  {
    id: "settings",
    path: "/settings",
    label: "Settings",
    group: "Management",
    icon: Settings,
    availability: "preview",
    component: lazy(() => import("./pages/Settings")),
    breadcrumb: "Preferences",
  },
];
export function routePath(id: RouteId) {
  return routes.find((r) => r.id === id)!.path;
}
export function routeAt(path: string) {
  return routes.find(
    (r) =>
      r.path === path || (r.id === "settings" && path.startsWith("/settings/")),
  );
}
