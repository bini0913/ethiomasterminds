import React from "react";
import { motion } from "framer-motion";
import { LayoutDashboard, BookOpen, Users, ClipboardList, Trophy, Bell, Settings, ChevronRight } from "lucide-react";

interface TeacherLayoutProps {
  children: React.ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "quizzes", label: "My Quizzes", icon: BookOpen },
  { id: "classes", label: "My Classes", icon: Users },
  { id: "students", label: "Students", icon: Users },
  { id: "assignments", label: "Assignments", icon: ClipboardList },
  { id: "results", label: "Results", icon: Trophy },
  { id: "announcements", label: "Announcements", icon: Bell },
  { id: "settings", label: "Settings", icon: Settings },
];

const TeacherLayout: React.FC<TeacherLayoutProps> = ({ children, activeTab, onTabChange }) => (
  <div className="min-h-screen bg-background text-foreground">
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-800 bg-slate-950 text-white lg:flex">
      <div className="flex items-center gap-3 border-b border-white/10 p-5">
        <img src="/brand/master-minds-icon.svg" alt="Master Minds" className="h-10 w-10 rounded-xl" />
        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold">Teacher Portal</h2>
          <p className="text-xs text-slate-300">Teaching workspace</p>
        </div>
      </div>
      <nav aria-label="Teacher navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              data-testid={`teacher-nav-${item.id}`}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onTabChange(item.id)}
              whileHover={{ x: 3 }}
              whileTap={{ scale: 0.98 }}
              className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${isActive ? "border border-blue-400/30 bg-blue-500/20 text-blue-100" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}
            >
              <Icon className={`h-5 w-5 ${isActive ? "text-blue-200" : "text-slate-400"}`} />
              <span className="text-sm font-medium">{item.label}</span>
              {isActive && <ChevronRight className="ml-auto h-4 w-4 text-blue-200" />}
            </motion.button>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-4 text-xs text-slate-400">Master Minds · Teacher workspace</div>
    </aside>
    <main className="min-h-screen lg:ml-64">{children}</main>
  </div>
);

export default TeacherLayout;
