import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import LoginPage from "./components/LoginPage.tsx";
import WorkforceModule from "./components/WorkforceModule.tsx";
import HCManagementModule from "./components/HCManagementModule.tsx";
import CalendarModule from "./components/CalendarModule.tsx";
import {
  Users, TrendingUp, Calendar, ChevronRight, Bell, Menu, X, LogOut,
  Home, ChevronDown, Phone, MessageSquare, PhoneOutgoing, Clock,
  BarChart2, Shield, BookOpen, FileText, Settings, Activity,
  CalendarDays, History, UserCheck, PieChart, ClipboardList,
  Lock, UserCog, Database, HelpCircle, LineChart, Search,
  Building2, Target, Layers, Zap, ArrowRight, CheckCircle2,
  Globe, Package, Briefcase,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ModuleParams { main?: string; sub?: string; subSub?: string; view?: string; }
interface MegaMenuItem { label: string; icon: React.ElementType; desc?: string; moduleId?: string; params?: ModuleParams; coming?: boolean; }
interface MegaMenuGroup { title: string; icon: React.ElementType; color: string; items: MegaMenuItem[]; }
interface NavItem { id: string; label: string; icon: React.ElementType; type: "link" | "mega" | "dropdown"; groups?: MegaMenuGroup[]; }

// ── Module Cards Data ──────────────────────────────────────────────────────────

const MODULE_CARDS = [
  {
    id: "workforce", icon: TrendingUp, label: "Workforce Planning",
    desc: "FTE calculation, forecasting, shift design, and capacity planning for contact centers.",
    color: "#D1102B", bg: "#FFF1F2", moduleId: "Workforce",
    params: { main: "fte-calculator", sub: "voice-digital-fte" },
    stats: "6 tools", status: "live",
  },
  {
    id: "hc", icon: Users, label: "HC Management",
    desc: "Employee lifecycle, performance analytics, attrition analysis, and headcount tracking.",
    color: "#2563EB", bg: "#EFF6FF", moduleId: "HC Management", params: { view: "overview" },
    stats: "4 dashboards", status: "live",
  },
  {
    id: "id", icon: UserCheck, label: "ID Creation & Deletion",
    desc: "Streamlined user identity lifecycle management, access provisioning, and account deactivation.",
    color: "#7C3AED", bg: "#F5F3FF", moduleId: null, params: {},
    stats: "3 workflows", status: "coming",
  },
  {
    id: "pl", icon: LineChart, label: "P&L Analysis",
    desc: "Comprehensive financial oversight featuring P&L forecasting, actual performance tracking, and billing.",
    color: "#059669", bg: "#ECFDF5", moduleId: null, params: {},
    stats: "5 reports", status: "coming",
  },
  {
    id: "kpi", icon: Target, label: "KPI Tracker",
    desc: "Monitor and evaluate key performance indicators to ensure operational excellence and target achievement.",
    color: "#D97706", bg: "#FFFBEB", moduleId: null, params: {},
    stats: "Real-time", status: "coming",
  },
  {
    id: "facility", icon: Building2, label: "Facility Tracker",
    desc: "Optimize physical infrastructure through seat management, asset tracking, and license monitoring.",
    color: "#0891B2", bg: "#ECFEFF", moduleId: null, params: {},
    stats: "4 modules", status: "coming",
  },
  {
    id: "support", icon: HelpCircle, label: "Support",
    desc: "Specialized assistance for presales/aftersales capacity calculations, training, and automation requests.",
    color: "#475569", bg: "#F8FAFC", moduleId: null, params: {},
    stats: "24/7", status: "coming",
  },
];

// ── Mega Menu Navigation ───────────────────────────────────────────────────────

const NAV_ITEMS: NavItem[] = [
  {
    id: "workforce", label: "Workforce", icon: TrendingUp, type: "mega",
    groups: [
      {
        title: "FTE Calculator", icon: Zap, color: "#D1102B",
        items: [
          { label: "Voice & Digital FTE", icon: Phone, desc: "Erlang C staffing for inbound channels", moduleId: "Workforce", params: { main: "fte-calculator", sub: "voice-digital-fte" } },
          { label: "Outbound FTE", icon: PhoneOutgoing, desc: "Campaign-based outbound staffing", moduleId: "Workforce", params: { main: "fte-calculator", sub: "outbound-fte", subSub: "simple" } },
        ],
      },
      {
        title: "Forecasting & Planning", icon: TrendingUp, color: "#2563EB",
        items: [
          { label: "Forecasting", icon: TrendingUp, desc: "Volume forecast and trend analysis", moduleId: "Workforce", params: { main: "forecasting" } },
          { label: "Shift Design", icon: Clock, desc: "Shift patterns and work schedules", moduleId: "Workforce", params: { main: "fte-calculator", sub: "shift-design", subSub: "breakdown" } },
          { label: "Kalender Kerja", icon: CalendarDays, desc: "Referensi hari kerja & libur nasional — digunakan PPH Calculator", moduleId: "Calendar", params: {} },
          { label: "Capacity Planning", icon: BarChart2, desc: "Long-term capacity modeling", coming: true },
        ],
      },
      {
        title: "Scheduling", icon: CalendarDays, color: "#7C3AED",
        items: [
          { label: "Scheduling", icon: CalendarDays, desc: "Automated schedule generation", coming: true },
          { label: "Weekly Roster", icon: ClipboardList, desc: "Weekly agent roster management", coming: true },
          { label: "Intraday Management", icon: Activity, desc: "Real-time staffing adjustments", coming: true },
        ],
      },
      {
        title: "Compliance", icon: Shield, color: "#059669",
        items: [
          { label: "Legal Validation", icon: Shield, desc: "Indonesian labor law compliance", moduleId: "Workforce", params: { main: "fte-calculator", sub: "shift-design", subSub: "validasi" } },
          { label: "Regulations", icon: BookOpen, desc: "Regulatory reference library", moduleId: "Workforce", params: { main: "fte-calculator", sub: "shift-design", subSub: "regulasi" } },
          { label: "Audit Trail", icon: History, desc: "Change log and audit history", coming: true },
        ],
      },
    ],
  },
  {
    id: "hc", label: "HC Management", icon: Users, type: "dropdown",
    groups: [
      {
        title: "HC Management", icon: Users, color: "#2563EB",
        items: [
          { label: "Overview", icon: PieChart, desc: "HC summary dashboard", moduleId: "HC Management", params: { view: "overview" } },
          { label: "Employees", icon: Users, desc: "Employee database and profiles", moduleId: "HC Management", params: { view: "employees" } },
          { label: "Employee History", icon: History, desc: "Historical HC movements", moduleId: "HC Management", params: { view: "history" } },
          { label: "Analytics", icon: BarChart2, desc: "Attrition and trend analytics", moduleId: "HC Management", params: { view: "attrition" } },
        ],
      },
    ],
  },
  {
    id: "settings", label: "Settings", icon: Settings, type: "dropdown",
    groups: [
      {
        title: "Administration", icon: Settings, color: "#475569",
        items: [
          { label: "User Management", icon: UserCog, desc: "Manage users and roles", coming: true },
          { label: "Permissions", icon: Lock, desc: "Role-based access control", coming: true },
          { label: "Data Management", icon: Database, desc: "Data import, export, and cleanup", coming: true },
          { label: "System Support", icon: HelpCircle, desc: "System configuration and support", coming: true },
        ],
      },
    ],
  },
];

// ── App ────────────────────────────────────────────────────────────────────────

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(() =>
    localStorage.getItem("isLoggedIn") === "true" ||
    sessionStorage.getItem("isLoggedIn") === "true"
  );
  const [activeModule,  setActiveModule]  = useState<string | null>(null);
  const [moduleParams,  setModuleParams]  = useState<ModuleParams>({});
  const [moduleKey,     setModuleKey]     = useState(0);
  const [openMenu,      setOpenMenu]      = useState<string | null>(null);
  const [isMobileOpen,  setIsMobileOpen]  = useState(false);
  const [searchQuery,   setSearchQuery]   = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const currentDate = new Date().toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  const currentTime = new Date().toLocaleTimeString("en-US", {
    hour: "2-digit", minute: "2-digit",
  });

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleLogin  = (remember: boolean) => {
    setIsLoggedIn(true);
    if (remember) localStorage.setItem("isLoggedIn", "true");
    else sessionStorage.setItem("isLoggedIn", "true");
  };
  const handleLogout = () => {
    setIsLoggedIn(false);
    localStorage.removeItem("isLoggedIn");
    sessionStorage.removeItem("isLoggedIn");
    setActiveModule(null);
    setOpenMenu(null);
  };
  function navigateTo(moduleId: string, params: ModuleParams = {}) {
    setModuleParams(params);
    setModuleKey(k => k + 1);
    setActiveModule(moduleId);
    setOpenMenu(null);
    setIsMobileOpen(false);
  }
  function goHome() {
    setActiveModule(null);
    setOpenMenu(null);
    setIsMobileOpen(false);
  }
  function isNavActive(item: NavItem) {
    if (!activeModule) return false;
    if (item.id === "workforce" && activeModule === "Workforce") return true;
    if (item.id === "hc" && activeModule === "HC Management") return true;
    return false;
  }

  if (!isLoggedIn) return <LoginPage onLogin={handleLogin} />;

  // ── Current breadcrumb info ──────────────────────────────────
  const activeMod = MODULE_CARDS.find(m => m.moduleId === activeModule);

  return (
    <div className="min-h-screen flex flex-col font-sans" style={{ background: "#F4F6F9", fontFamily: "'Inter',ui-sans-serif,system-ui,sans-serif" }}>

      {/* ════════════════════════════════════════════════════
          TOP NAVIGATION BAR — Enterprise SaaS
      ════════════════════════════════════════════════════ */}
      <header ref={menuRef} style={{ background: "#fff", borderBottom: "1px solid #E4E7EC", position: "sticky", top: 0, zIndex: 100, boxShadow: "0 1px 0 rgba(0,0,0,0.04)", overflow: "visible" }}>
        <div style={{ maxWidth: "100%", padding: "0 24px", height: 60, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>

          {/* LEFT: Hamburger (mobile) + Logo + Nav */}
          <div style={{ display: "flex", alignItems: "center", gap: 0, flexShrink: 0 }}>

            {/* Mobile hamburger */}
            <button onClick={() => setIsMobileOpen(true)}
              style={{ display: "none", padding: "6px", marginRight: 8, color: "#667085", cursor: "pointer", background: "none", border: "none" }}
              className="mobile-ham">
              <Menu style={{ width: 20, height: 20 }} />
            </button>

            {/* Logo */}
            <div onClick={goHome} style={{ cursor: "pointer", marginRight: 32, flexShrink: 0, display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 1 }}>
                <span style={{ fontSize: 18, fontWeight: 900, letterSpacing: "-0.03em", color: "#101828", textTransform: "uppercase", lineHeight: 1 }}>Trans</span>
                <span style={{ fontSize: 18, fontWeight: 900, letterSpacing: "-0.03em", color: "#D1102B", textTransform: "uppercase", lineHeight: 1 }}>Force</span>
              </div>
              <div style={{ height: 2, background: "#D1102B", borderRadius: 1, marginTop: 1 }} />
              <span style={{ fontSize: 7, fontWeight: 700, letterSpacing: "0.35em", color: "#98A2B3", textTransform: "uppercase", textAlign: "center", marginTop: 2 }}>Management</span>
            </div>

            {/* Desktop Navigation */}
            <nav style={{ display: "flex", alignItems: "center", gap: 2 }}>
              {/* Dashboard */}
              <button onClick={goHome}
                style={{
                  display: "flex", alignItems: "center", gap: 6, padding: "7px 12px",
                  borderRadius: 8, border: "none", background: !activeModule ? "#FFF1F2" : "transparent",
                  color: !activeModule ? "#D1102B" : "#667085", fontSize: 12, fontWeight: 700,
                  cursor: "pointer", transition: "all 0.15s", textTransform: "uppercase", letterSpacing: "0.06em",
                }}>
                <Home style={{ width: 14, height: 14 }} />
                Dashboard
              </button>

              {/* Module label — disembunyikan saat di dalam modul karena breadcrumb
                  dan sub-nav bar sudah memberikan konteks navigasi yang cukup */}

              {/* Settings — selalu tampil */}
              {(() => {
                const settingsItem = NAV_ITEMS.find(n => n.id === "settings");
                if (!settingsItem) return null;
                return (
                  <div style={{ position: "relative" }}>
                    <button
                      onClick={() => setOpenMenu(openMenu === "settings" ? null : "settings")}
                      style={{
                        display: "flex", alignItems: "center", gap: 6, padding: "7px 12px",
                        borderRadius: 8, border: "none", cursor: "pointer", transition: "all 0.15s",
                        background: openMenu === "settings" ? "#F9FAFB" : "transparent",
                        color: openMenu === "settings" ? "#101828" : "#667085",
                        fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em",
                      }}>
                      <Settings style={{ width: 14, height: 14 }} />
                      Settings
                      <ChevronDown style={{ width: 12, height: 12, transition: "transform 0.2s", transform: openMenu === "settings" ? "rotate(180deg)" : "rotate(0)" }} />
                    </button>
                  </div>
                );
              })()}
            </nav>
          </div>

          {/* CENTER: Search */}
          <div style={{ flex: 1, maxWidth: 360, display: "flex", alignItems: "center" }}>
            <div style={{
              display: "flex", alignItems: "center", gap: 8, width: "100%",
              padding: "7px 12px", borderRadius: 10,
              border: `1.5px solid ${searchFocused ? "#D1102B" : "#E4E7EC"}`,
              background: searchFocused ? "#fff" : "#F9FAFB",
              boxShadow: searchFocused ? "0 0 0 3px rgba(209,16,43,0.08)" : "none",
              transition: "all 0.15s",
            }}>
              <Search style={{ width: 14, height: 14, color: "#98A2B3", flexShrink: 0 }} />
              <input
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                placeholder="Search modules, tools..."
                style={{ border: "none", background: "transparent", outline: "none", fontSize: 12, color: "#101828", fontWeight: 500, width: "100%", fontFamily: "inherit" }}
              />
              <kbd style={{ fontSize: 9, fontWeight: 700, color: "#98A2B3", background: "#F3F4F6", padding: "2px 5px", borderRadius: 4, flexShrink: 0 }}>⌘K</kbd>
            </div>
          </div>

          {/* RIGHT: Actions + Profile */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>

            {/* Date/time */}
            <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", borderRadius: 8, background: "#F9FAFB", border: "1px solid #F3F4F6" }}>
              <Calendar style={{ width: 12, height: 12, color: "#98A2B3" }} />
              <span style={{ fontSize: 10, fontWeight: 700, color: "#667085", textTransform: "uppercase", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>
                {new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }).toUpperCase()}
              </span>
            </div>

            {/* Notification */}
            <button style={{ position: "relative", padding: 8, borderRadius: 8, border: "1px solid #E4E7EC", background: "#fff", cursor: "pointer", display: "flex", alignItems: "center" }}>
              <Bell style={{ width: 16, height: 16, color: "#667085" }} />
              <span style={{ position: "absolute", top: 6, right: 6, width: 7, height: 7, background: "#D1102B", borderRadius: "50%", border: "2px solid #fff" }} />
            </button>

            <div style={{ width: 1, height: 28, background: "#E4E7EC" }} />

            {/* User profile */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#101828", lineHeight: 1.2 }}>Admin Manager</span>
                <span style={{ fontSize: 10, color: "#98A2B3", fontWeight: 500 }}>Headquarters</span>
              </div>
              <div style={{ width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg, #D1102B, #9B0F1A)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 11, fontWeight: 800, boxShadow: "0 2px 8px rgba(209,16,43,0.3)" }}>
                AM
              </div>
            </div>

            <button onClick={handleLogout}
              style={{ padding: "7px 8px", borderRadius: 8, border: "1px solid #E4E7EC", background: "#fff", cursor: "pointer", color: "#667085", display: "flex", alignItems: "center" }}
              title="Sign out">
              <LogOut style={{ width: 15, height: 15 }} />
            </button>
          </div>
        </div>

        {/* Settings dropdown saja yang masih floating */}
        <AnimatePresence>
          {openMenu === "settings" && (() => {
            const item = NAV_ITEMS.find(n => n.id === "settings");
            if (!item?.groups) return null;
            return (
              <motion.div key="settings-menu"
                initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}
                style={{ position: "absolute", top: "100%", right: 0, width: 260, background: "#fff", borderRadius: "0 0 12px 12px", border: "1px solid #E4E7EC", borderTop: "none", boxShadow: "0 8px 24px rgba(0,0,0,0.10)", zIndex: 50 }}>
                <div style={{ padding: 8 }}>
                  {item.groups.flatMap(g => g.items).map((menuItem, mi) => (
                    <button key={mi}
                      onClick={() => { if (!menuItem.coming) setOpenMenu(null); }}
                      disabled={menuItem.coming}
                      style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 8, border: "none", background: "transparent", cursor: menuItem.coming ? "not-allowed" : "pointer", opacity: menuItem.coming ? 0.5 : 1, textAlign: "left", transition: "background 0.12s" }}
                      onMouseEnter={e => { if (!menuItem.coming) (e.currentTarget as HTMLButtonElement).style.background = "#F9FAFB"; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; }}>
                      <div style={{ width: 28, height: 28, borderRadius: 8, background: "#F3F4F6", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <menuItem.icon style={{ width: 13, height: 13, color: "#667085" }} />
                      </div>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "#101828" }}>{menuItem.label}</div>
                        {menuItem.coming && <div style={{ fontSize: 9, color: "#98A2B3", fontWeight: 600 }}>Coming soon</div>}
                      </div>
                    </button>
                  ))}
                </div>
              </motion.div>
            );
          })()}
        </AnimatePresence>
      </header>

      {/* ── Module Context Bar: Breadcrumb + In-Page Sub-Nav (Groups only) ── */}
      {activeModule && (() => {
        const activeNavItem = NAV_ITEMS.find(item => isNavActive(item));
        const groups = activeNavItem?.groups ?? [];

        return (
          <div style={{ background: "#fff", borderBottom: "1px solid #E4E7EC", position: "relative" }}>
            {/* Breadcrumb row */}
            <div style={{ maxWidth: "100%", padding: "0 24px", height: 32, display: "flex", alignItems: "center", gap: 8, borderBottom: groups.length > 0 ? "1px solid #F3F4F6" : "none" }}>
              <button onClick={goHome} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 11.5, color: "#667085", fontWeight: 500, display: "flex", alignItems: "center", gap: 4, padding: 0 }}>
                <Home style={{ width: 12, height: 12 }} />
                Dashboard
              </button>
              <ChevronRight style={{ width: 11, height: 11, color: "#D1D5DB" }} />
              {activeMod ? (
                <span style={{ fontSize: 11.5, color: "#D1102B", fontWeight: 700, display: "flex", alignItems: "center", gap: 5 }}>
                  <div style={{ width: 16, height: 16, borderRadius: 4, background: `${activeMod.color}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <activeMod.icon style={{ width: 9, height: 9, color: activeMod.color }} />
                  </div>
                  {activeMod.label}
                </span>
              ) : (
                <span style={{ fontSize: 11.5, color: "#101828", fontWeight: 700 }}>{activeModule}</span>
              )}
            </div>

            {/* In-page sub-nav: GROUP categories only (bukan individual items) */}
            {groups.length > 0 && (
              <div style={{ maxWidth: "100%", padding: "0 24px", display: "flex", alignItems: "center", gap: 0, position: "relative" }}>
                {groups.map((group, gi) => {
                  const isOpen = openMenu === `group-${gi}`;
                  const liveItems = group.items.filter(i => !i.coming);
                  const hasLive = liveItems.length > 0;
                  return (
                    <div key={gi} style={{ position: "relative" }}>
                      <button
                        onClick={() => setOpenMenu(isOpen ? null : `group-${gi}`)}
                        style={{
                          display: "flex", alignItems: "center", gap: 6, padding: "8px 12px",
                          border: "none", background: "transparent", cursor: "pointer",
                          fontSize: 11.5, fontWeight: 700,
                          color: isOpen ? "#D1102B" : hasLive ? "#374151" : "#9CA3AF",
                          borderBottom: `2px solid ${isOpen ? "#D1102B" : "transparent"}`,
                          transition: "all 0.15s", whiteSpace: "nowrap", flexShrink: 0,
                        }}>
                        <group.icon style={{ width: 13, height: 13 }} />
                        {group.title}
                        <ChevronDown style={{ width: 11, height: 11, transition: "transform 0.2s", transform: isOpen ? "rotate(180deg)" : "rotate(0)" }} />
                      </button>

                      {/* Group sub-items panel — in-page dropdown */}
                      <AnimatePresence>
                        {isOpen && (
                          <motion.div
                            key={`group-panel-${gi}`}
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.14 }}
                            style={{
                              position: "absolute", top: "calc(100% + 1px)", left: 0,
                              minWidth: 260, background: "#fff", borderRadius: "0 0 12px 12px",
                              border: "1px solid #E4E7EC", borderTop: "2px solid #D1102B",
                              boxShadow: "0 8px 24px rgba(0,0,0,0.10)", zIndex: 60, padding: 8,
                            }}>
                            {/* Group header */}
                            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px 8px", borderBottom: "1px solid #F3F4F6", marginBottom: 6 }}>
                              <div style={{ width: 24, height: 24, borderRadius: 6, background: `${group.color}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                <group.icon style={{ width: 12, height: 12, color: group.color }} />
                              </div>
                              <span style={{ fontSize: 10, fontWeight: 800, color: "#101828", textTransform: "uppercase", letterSpacing: "0.08em" }}>{group.title}</span>
                            </div>
                            {/* Items */}
                            {group.items.map((menuItem, mi) => (
                              <button key={mi}
                                onClick={() => { if (menuItem.coming) return; if (menuItem.moduleId) navigateTo(menuItem.moduleId, menuItem.params ?? {}); }}
                                disabled={menuItem.coming}
                                style={{
                                  width: "100%", display: "flex", alignItems: "center", gap: 10,
                                  padding: "8px 10px", borderRadius: 8, border: "none", background: "transparent",
                                  cursor: menuItem.coming ? "not-allowed" : "pointer",
                                  opacity: menuItem.coming ? 0.45 : 1, textAlign: "left", transition: "background 0.12s",
                                }}
                                onMouseEnter={e => { if (!menuItem.coming) (e.currentTarget as HTMLButtonElement).style.background = "#F9FAFB"; }}
                                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; }}>
                                <div style={{ width: 30, height: 30, borderRadius: 8, background: "#F9FAFB", border: "1px solid #F3F4F6", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                  <menuItem.icon style={{ width: 13, height: 13, color: "#667085" }} />
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: 12, fontWeight: 600, color: "#101828", lineHeight: 1.3 }}>{menuItem.label}</div>
                                  {menuItem.desc && <div style={{ fontSize: 10.5, color: "#98A2B3", marginTop: 1, lineHeight: 1.3, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{menuItem.desc}</div>}
                                  {menuItem.coming && <span style={{ fontSize: 8.5, fontWeight: 700, color: "#98A2B3", background: "#F3F4F6", padding: "1px 5px", borderRadius: 99, display: "inline-block", marginTop: 2 }}>Coming soon</span>}
                                </div>
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* ── Mobile Drawer ── */}
      <AnimatePresence>
        {isMobileOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setIsMobileOpen(false)}
              style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)", zIndex: 200 }} />
            <motion.div initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              style={{ position: "fixed", top: 0, left: 0, bottom: 0, width: 300, background: "#fff", zIndex: 201, boxShadow: "4px 0 32px rgba(0,0,0,0.15)", display: "flex", flexDirection: "column", overflowY: "auto" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", borderBottom: "1px solid #F3F4F6" }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <div style={{ display: "flex", gap: 1 }}>
                    <span style={{ fontSize: 16, fontWeight: 900, color: "#101828", textTransform: "uppercase" }}>Trans</span>
                    <span style={{ fontSize: 16, fontWeight: 900, color: "#D1102B", textTransform: "uppercase" }}>Force</span>
                  </div>
                  <span style={{ fontSize: 7, fontWeight: 700, color: "#98A2B3", letterSpacing: "0.3em", textTransform: "uppercase" }}>Management</span>
                </div>
                <button onClick={() => setIsMobileOpen(false)} style={{ background: "none", border: "none", cursor: "pointer", padding: 4, color: "#667085" }}>
                  <X style={{ width: 20, height: 20 }} />
                </button>
              </div>
              <nav style={{ flex: 1, padding: 16 }}>
                <button onClick={goHome} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 10, border: "none", background: !activeModule ? "#FFF1F2" : "transparent", color: !activeModule ? "#D1102B" : "#667085", fontSize: 12, fontWeight: 700, cursor: "pointer", textAlign: "left", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>
                  <Home style={{ width: 16, height: 16 }} /> Dashboard
                </button>
                {NAV_ITEMS.map(item => (
                  <div key={item.id} style={{ marginBottom: 16 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 12px", marginBottom: 4 }}>
                      <item.icon style={{ width: 12, height: 12, color: "#98A2B3" }} />
                      <span style={{ fontSize: 9, fontWeight: 800, color: "#98A2B3", textTransform: "uppercase", letterSpacing: "0.15em" }}>{item.label}</span>
                    </div>
                    {item.groups?.flatMap(g => g.items).map((menuItem, mi) => (
                      <button key={mi}
                        onClick={() => { if (menuItem.coming || !menuItem.moduleId) return; navigateTo(menuItem.moduleId, menuItem.params ?? {}); }}
                        disabled={menuItem.coming}
                        style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 10, border: "none", background: "transparent", color: menuItem.coming ? "#D1D5DB" : "#475569", fontSize: 12, fontWeight: 600, cursor: menuItem.coming ? "not-allowed" : "pointer", textAlign: "left", marginBottom: 2 }}>
                        <menuItem.icon style={{ width: 14, height: 14, flexShrink: 0 }} />
                        {menuItem.label}
                        {menuItem.coming && <span style={{ marginLeft: "auto", fontSize: 8, color: "#D1D5DB", fontWeight: 700 }}>SOON</span>}
                      </button>
                    ))}
                  </div>
                ))}
              </nav>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ════════════════════════════════════════════════════
          MAIN CONTENT
      ════════════════════════════════════════════════════ */}
      <main style={{ flex: 1 }}>
        <AnimatePresence mode="wait">

          {/* ── Dashboard ── */}
          {!activeModule && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              style={{ maxWidth: "100%", padding: "28px 24px 48px" }}>

              {/* Welcome Banner */}
              <div style={{
                borderRadius: 16, padding: "28px 32px", marginBottom: 28,
                background: "linear-gradient(135deg, #D1102B 0%, #9B0F1A 60%, #7A0C14 100%)",
                position: "relative", overflow: "hidden",
                boxShadow: "0 4px 24px rgba(209,16,43,0.25), 0 1px 4px rgba(209,16,43,0.15)",
              }}>
                {/* Decorative circles */}
                <div style={{ position: "absolute", right: -40, top: -40, width: 200, height: 200, borderRadius: "50%", background: "rgba(255,255,255,0.06)" }} />
                <div style={{ position: "absolute", right: 60, bottom: -60, width: 160, height: 160, borderRadius: "50%", background: "rgba(255,255,255,0.04)" }} />
                <div style={{ position: "absolute", right: 160, top: -20, width: 80, height: 80, borderRadius: "50%", background: "rgba(255,255,255,0.05)" }} />

                <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 20 }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#4ADE80" }} />
                      <span style={{ fontSize: 11, fontWeight: 600, color: "rgba(255,255,255,0.7)", textTransform: "uppercase", letterSpacing: "0.08em" }}>All Systems Operational</span>
                    </div>
                    <h1 style={{ fontSize: 26, fontWeight: 800, color: "#fff", letterSpacing: "-0.03em", marginBottom: 6, lineHeight: 1.2 }}>
                      Welcome back, Admin Manager
                    </h1>
                    <p style={{ fontSize: 13, color: "rgba(255,255,255,0.65)", fontWeight: 500, maxWidth: 480, lineHeight: 1.6 }}>
                      Access workforce planning tools, HC analytics, and operational modules from the launcher below.
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    {[
                      { label: "7 Modules", sub: "Available" },
                      { label: "2 Live", sub: "Active" },
                      { label: "v1.0.4", sub: "Version" },
                    ].map(stat => (
                      <div key={stat.label} style={{ padding: "12px 16px", borderRadius: 10, background: "rgba(255,255,255,0.12)", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.15)", textAlign: "center", minWidth: 80 }}>
                        <div style={{ fontSize: 16, fontWeight: 800, color: "#fff", lineHeight: 1 }}>{stat.label}</div>
                        <div style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", fontWeight: 600, marginTop: 3, textTransform: "uppercase", letterSpacing: "0.06em" }}>{stat.sub}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Section Label */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                <div>
                  <h2 style={{ fontSize: 15, fontWeight: 800, color: "#101828", letterSpacing: "-0.02em" }}>Module Launcher</h2>
                  <p style={{ fontSize: 12, color: "#98A2B3", fontWeight: 500, marginTop: 2 }}>Select a module to get started</p>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 12px", borderRadius: 99, background: "#F9FAFB", border: "1px solid #E4E7EC" }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#22C55E" }} />
                  <span style={{ fontSize: 10, fontWeight: 700, color: "#667085", textTransform: "uppercase", letterSpacing: "0.06em" }}>2 of 7 live</span>
                </div>
              </div>

              {/* Module Cards Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 16 }}>
                {MODULE_CARDS.map((mod, idx) => (
                  <motion.div
                    key={mod.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    onClick={() => { if (mod.status === "live" && mod.moduleId) navigateTo(mod.moduleId, mod.params ?? {}); }}
                    style={{
                      background: "#fff", borderRadius: 16, border: "1px solid #E4E7EC",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.04), 0 4px 8px rgba(0,0,0,0.04)",
                      cursor: mod.status === "live" ? "pointer" : "default",
                      transition: "all 0.2s ease", overflow: "hidden", position: "relative",
                      display: "flex", flexDirection: "column",
                    }}
                    whileHover={mod.status === "live" ? { y: -3, boxShadow: "0 4px 12px rgba(0,0,0,0.08), 0 12px 24px rgba(0,0,0,0.06)" } : undefined}>

                    {/* Top accent bar */}
                    <div style={{ height: 3, background: mod.status === "live" ? `linear-gradient(90deg, ${mod.color}, ${mod.color}80)` : "#E4E7EC", borderRadius: "16px 16px 0 0" }} />

                    <div style={{ padding: "20px 20px 16px" }}>
                      {/* Icon + Status */}
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 14 }}>
                        <div style={{ width: 44, height: 44, borderRadius: 12, background: mod.bg, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${mod.color}20` }}>
                          <mod.icon style={{ width: 22, height: 22, color: mod.color }} />
                        </div>
                        <span style={{
                          fontSize: 9, fontWeight: 700, padding: "3px 8px", borderRadius: 99,
                          background: mod.status === "live" ? "#ECFDF5" : "#F9FAFB",
                          color: mod.status === "live" ? "#16A34A" : "#98A2B3",
                          border: `1px solid ${mod.status === "live" ? "#BBF7D0" : "#E4E7EC"}`,
                          textTransform: "uppercase", letterSpacing: "0.08em",
                        }}>
                          {mod.status === "live" ? "● Live" : "○ Soon"}
                        </span>
                      </div>

                      {/* Title + Desc */}
                      <h3 style={{ fontSize: 14, fontWeight: 700, color: "#101828", marginBottom: 6, letterSpacing: "-0.01em" }}>{mod.label}</h3>
                      <p style={{ fontSize: 12, color: "#667085", lineHeight: 1.6, marginBottom: 16, fontWeight: 400 }}>{mod.desc}</p>

                      {/* Footer */}
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 14, borderTop: "1px solid #F3F4F6" }}>
                        <span style={{ fontSize: 10.5, fontWeight: 600, color: "#98A2B3", display: "flex", alignItems: "center", gap: 4 }}>
                          <Layers style={{ width: 11, height: 11 }} />
                          {mod.stats}
                        </span>
                        {mod.status === "live" ? (
                          <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700, color: mod.color }}>
                            Access Module
                            <ArrowRight style={{ width: 13, height: 13 }} />
                          </div>
                        ) : (
                          <span style={{ fontSize: 10.5, fontWeight: 600, color: "#D1D5DB" }}>Coming Soon</span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Quick Links */}
              <div style={{ marginTop: 28, padding: "18px 20px", borderRadius: 12, background: "#fff", border: "1px solid #E4E7EC", boxShadow: "0 1px 4px rgba(0,0,0,0.04)", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#101828", marginBottom: 2 }}>Quick Access</div>
                  <div style={{ fontSize: 11, color: "#98A2B3", fontWeight: 500 }}>Jump directly to common tools</div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {[
                    { label: "Voice & Digital FTE", icon: Phone, action: () => navigateTo("Workforce", { main: "fte-calculator", sub: "voice-digital-fte" }) },
                    { label: "Shift Design", icon: Clock, action: () => navigateTo("Workforce", { main: "fte-calculator", sub: "shift-design", subSub: "breakdown" }) },
                    { label: "HC Overview", icon: Users, action: () => navigateTo("HC Management", { view: "overview" }) },
                  ].map(quick => (
                    <button key={quick.label} onClick={quick.action}
                      style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 12px", borderRadius: 8, border: "1.5px solid #E4E7EC", background: "#F9FAFB", cursor: "pointer", fontSize: 11, fontWeight: 600, color: "#475569", transition: "all 0.15s" }}
                      onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = "#D1102B"; (e.currentTarget as HTMLButtonElement).style.color = "#D1102B"; (e.currentTarget as HTMLButtonElement).style.background = "#FFF1F2"; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = "#E4E7EC"; (e.currentTarget as HTMLButtonElement).style.color = "#475569"; (e.currentTarget as HTMLButtonElement).style.background = "#F9FAFB"; }}>
                      <quick.icon style={{ width: 13, height: 13 }} />
                      {quick.label}
                    </button>
                  ))}
                </div>
              </div>

            </motion.div>
          )}

          {/* ── Module Content ── */}
          {activeModule && (
            <motion.div
              key={`${activeModule}-${moduleKey}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}>
              {activeModule === "Workforce" && (
                <WorkforceModule
                  onBack={goHome}
                  initialMain={moduleParams.main}
                  initialSub={moduleParams.sub}
                  initialSubSub={moduleParams.subSub}
                />
              )}
              {activeModule === "HC Management" && (
                <HCManagementModule onBack={goHome} />
              )}
              {activeModule === "Calendar" && (
                <CalendarModule onBack={goHome} />
              )}
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* ── Footer ── */}
      {!activeModule && (
        <footer style={{ borderTop: "1px solid #E4E7EC", padding: "20px 24px", background: "#fff", marginTop: "auto" }}>
          <div style={{ maxWidth: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 1 }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: "#101828", textTransform: "uppercase" }}>Trans</span>
                <span style={{ fontSize: 12, fontWeight: 800, color: "#D1102B", textTransform: "uppercase" }}>Force</span>
              </div>
              <div style={{ width: 1, height: 14, background: "#E4E7EC" }} />
              <span style={{ fontSize: 10, color: "#98A2B3", fontWeight: 600 }}>© 2026 Admin Portal · v1.0.4 · build 04052026</span>
            </div>
            <div style={{ display: "flex", gap: 20 }}>
              {["Compliance", "Security", "Status"].map(link => (
                <a key={link} href="#" style={{ fontSize: 10, fontWeight: 700, color: "#98A2B3", textDecoration: "none", textTransform: "uppercase", letterSpacing: "0.06em" }}>{link}</a>
              ))}
            </div>
          </div>
        </footer>
      )}

    </div>
  );
}
