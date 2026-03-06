import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { auth } from "../firebase";
import { signOut } from "firebase/auth";
import { 
  LayoutDashboard, 
  ClipboardList, 
  UserPlus, 
  CheckSquare, 
  Bell, 
  LogOut,
  User,
  Menu,
  X,
  Users,
  Settings,
  BarChart3,
  Wallet,
  Banknote,
  ShieldCheck
} from "lucide-react";
import { useUserProfile } from "../hooks/useAuth";
import { cn } from "../utils/cn";
import { motion, AnimatePresence } from "motion/react";

interface LayoutProps {
  children: React.ReactNode;
  role: "ADMIN" | "EMPLOYEE";
}

export const Layout: React.FC<LayoutProps> = ({ children, role }) => {
  const { profile } = useUserProfile(auth.currentUser?.uid);
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/login");
  };

  const adminLinks = [
    { to: "/admin", icon: ClipboardList, label: "Tareas" },
    { to: "/admin/employees", icon: Users, label: "Personal" },
    { to: "/admin/templates", icon: ClipboardList, label: "Plantillas" },
    { to: "/admin/review", icon: CheckSquare, label: "Revisión" },
    { to: "/admin/analytics", icon: BarChart3, label: "Analíticas" },
    { to: "/admin/finance", icon: Wallet, label: "Contabilidad" },
    { to: "/admin/payroll", icon: Banknote, label: "Nómina" },
    { to: "/bpm", icon: ShieldCheck, label: "BPM" },
    { to: "/notifications", icon: Bell, label: "Notificaciones" },
    { to: "/profile", icon: User, label: "Perfil" },
  ];

  const employeeLinks = [
    { to: "/tasks", icon: ClipboardList, label: "Mis Tareas" },
    { to: "/payroll", icon: Banknote, label: "Mi Nómina" },
    { to: "/bpm", icon: ShieldCheck, label: "BPM" },
    { to: "/notifications", icon: Bell, label: "Notificaciones" },
    { to: "/profile", icon: User, label: "Perfil" },
  ];

  const links = role === "ADMIN" ? adminLinks : employeeLinks;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex font-sans">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex flex-col w-72 bg-white border-r border-slate-100 p-8 sticky top-0 h-screen">
        <div className="mb-12 flex items-center space-x-4 px-2">
          <div className="w-10 h-10 rounded-2xl bg-[#F27D26] flex items-center justify-center text-white shadow-lg shadow-[#F27D26]/30">
            <LayoutDashboard size={20} />
          </div>
          <div className="flex flex-col">
            <span className="font-black text-xl tracking-tighter text-[#0F172A]">Coma Bien</span>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Management System</span>
          </div>
        </div>

        <nav className="flex-1 space-y-2">
          {links.map((link) => {
            const isActive = location.pathname === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                className={cn(
                  "flex items-center space-x-3 px-4 py-3.5 rounded-2xl text-sm font-bold transition-all duration-300 group",
                  isActive
                    ? "bg-[#0F172A] text-white shadow-xl shadow-[#0F172A]/20"
                    : "text-slate-400 hover:bg-slate-50 hover:text-[#0F172A]"
                )}
              >
                <link.icon size={18} className={cn("transition-colors", isActive ? "text-[#F27D26]" : "group-hover:text-[#F27D26]")} />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="pt-8 border-t border-slate-50">
          <div className="flex items-center space-x-4 px-4 py-4 mb-6 bg-slate-50 rounded-[24px] border border-slate-100">
            <div className="w-12 h-12 rounded-2xl bg-white overflow-hidden border-2 border-white shadow-sm shrink-0">
              {profile?.photoUrl ? (
                <img src={profile.photoUrl} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#F27D26]/10 text-[#F27D26] font-black text-lg">
                  {profile?.displayName?.charAt(0) || "U"}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-black truncate text-[#0F172A]">{profile?.displayName || "Usuario"}</p>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{profile?.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center space-x-3 px-6 py-4 w-full rounded-2xl text-xs font-black uppercase tracking-widest text-rose-500 hover:bg-rose-50 transition-all duration-300"
          >
            <LogOut size={16} />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-20 bg-white/80 backdrop-blur-lg border-b border-slate-100 px-6 flex items-center justify-between z-50">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-[#F27D26] flex items-center justify-center text-white shadow-lg shadow-[#F27D26]/30">
            <LayoutDashboard size={20} />
          </div>
          <span className="font-black text-xl tracking-tighter text-[#0F172A]">Coma Bien</span>
        </div>
        <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 text-slate-400 hover:text-[#0F172A] transition-colors">
          {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="md:hidden fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm z-40 pt-20" 
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <motion.div 
              initial={{ x: -100, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -100, opacity: 0 }}
              className="bg-white w-72 h-full p-8 shadow-2xl" 
              onClick={e => e.stopPropagation()}
            >
              <nav className="space-y-2">
                {links.map((link) => {
                  const isActive = location.pathname === link.to;
                  return (
                    <Link
                      key={link.to}
                      to={link.to}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center space-x-3 px-4 py-4 rounded-2xl text-sm font-bold transition-all",
                        isActive ? "bg-[#0F172A] text-white shadow-xl shadow-[#0F172A]/20" : "text-slate-400"
                      )}
                    >
                      <link.icon size={18} className={isActive ? "text-[#F27D26]" : ""} />
                      <span>{link.label}</span>
                    </Link>
                  );
                })}
                <div className="pt-8 mt-8 border-t border-slate-50">
                  <button
                    onClick={handleLogout}
                    className="flex items-center space-x-3 px-6 py-4 w-full rounded-2xl text-xs font-black uppercase tracking-widest text-rose-500 hover:bg-rose-50 transition-all"
                  >
                    <LogOut size={16} />
                    <span>Cerrar Sesión</span>
                  </button>
                </div>
              </nav>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-12 lg:p-16 pt-28 md:pt-12 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
};
