import React, { useState, useEffect } from "react";
import { collection, query, onSnapshot, where, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import { TaskInstance, TaskStatus } from "../types";
import { Badge } from "../components/Badge";
import { Link } from "react-router-dom";
import { 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  ArrowUpRight,
  Users,
  ClipboardList
} from "lucide-react";

export const AdminDashboard: React.FC = () => {
  const [tasks, setTasks] = useState<TaskInstance[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = collection(db, "taskInstances");
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as TaskInstance));
      setTasks(list);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching dashboard tasks:", error);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const stats = {
    total: tasks.length,
    pending: tasks.filter(t => t.status === "PENDIENTE").length,
    inProgress: tasks.filter(t => t.status === "EN_PROCESO").length,
    review: tasks.filter(t => t.status === "EN_REVISION").length,
    approved: tasks.filter(t => t.status === "APROBADA").length,
    rejected: tasks.filter(t => t.status === "DEVUELTA").length,
  };

  const recentReviews = tasks
    .filter(t => t.status === "EN_REVISION")
    .sort((a, b) => (b.submittedAt?.toMillis() || 0) - (a.submittedAt?.toMillis() || 0))
    .slice(0, 5);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-[#141414]">Dashboard Administrativo</h1>
        <p className="text-gray-500">Resumen operativo del restaurante</p>
      </header>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard label="Tareas Totales" value={stats.total} icon={<ClipboardList className="text-gray-400" />} />
        <StatCard label="En Revisión" value={stats.review} icon={<Clock className="text-yellow-500" />} color="yellow" />
        <StatCard label="Completadas" value={stats.approved} icon={<CheckCircle2 className="text-green-500" />} color="green" />
        <StatCard label="Devueltas" value={stats.rejected} icon={<AlertCircle className="text-red-500" />} color="red" />
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Recent Reviews */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#141414]">Pendientes de Revisión</h2>
            <Link to="/admin/review" className="text-sm font-bold text-[#F27D26] hover:underline">Ver todas</Link>
          </div>
          
          <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm overflow-hidden">
            {recentReviews.length === 0 ? (
              <div className="p-12 text-center text-gray-400">
                <CheckCircle2 className="mx-auto mb-2 opacity-20" size={40} />
                <p className="font-medium">Todo al día. No hay tareas por revisar.</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {recentReviews.map((task) => (
                  <Link 
                    key={task.id} 
                    to={`/admin/review/${task.id}`}
                    className="flex items-center justify-between p-6 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-yellow-50 flex items-center justify-center text-yellow-600">
                        <Clock size={20} />
                      </div>
                      <div>
                        <p className="font-bold text-[#141414]">{task.templateTitle || "Tarea"}</p>
                        <p className="text-xs text-gray-400 font-medium">Asignada a: {task.assignedTo}</p>
                      </div>
                    </div>
                    <ArrowUpRight className="text-gray-300" size={20} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-[#141414]">Acciones Rápidas</h2>
          <div className="grid gap-4">
            <QuickActionLink to="/admin/assign" label="Asignar Nueva Tarea" icon="➕" />
            <QuickActionLink to="/admin/templates" label="Gestionar Plantillas" icon="📋" />
            <QuickActionLink to="/admin/review" label="Revisar Operaciones" icon="⚖️" />
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard: React.FC<{ label: string; value: number; icon: React.ReactNode; color?: string }> = ({ label, value, icon, color }) => (
  <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
    <div className="flex items-center justify-between mb-4">
      <div className="p-2 rounded-xl bg-gray-50">{icon}</div>
      <span className="text-2xl font-bold text-[#141414]">{value}</span>
    </div>
    <p className="text-xs font-bold uppercase tracking-widest text-gray-400">{label}</p>
  </div>
);

const QuickActionLink: React.FC<{ to: string; label: string; icon: string }> = ({ to, label, icon }) => (
  <Link to={to} className="flex items-center gap-4 p-4 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md hover:border-[#F27D26]/20 transition-all group">
    <span className="text-2xl">{icon}</span>
    <span className="font-bold text-[#141414] group-hover:text-[#F27D26] transition-colors">{label}</span>
  </Link>
);
