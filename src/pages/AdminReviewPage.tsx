import React, { useState, useEffect } from "react";
import { collection, onSnapshot, query, where, doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { TaskInstance, TaskTemplate } from "../types";
import { Badge } from "../components/Badge";
import { Link } from "react-router-dom";
import { Clock, ChevronRight, Search } from "lucide-react";
import { Input } from "../components/Input";

export const AdminReviewPage: React.FC = () => {
  const [tasks, setTasks] = useState<TaskInstance[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const q = query(collection(db, "taskInstances"), where("status", "==", "EN_REVISION"));
    
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const list: TaskInstance[] = [];
      const templateCache: Record<string, any> = {};

      for (const d of snapshot.docs) {
        const data = d.data() as TaskInstance;
        let template = templateCache[data.templateId];
        
        if (!template) {
          const tDoc = await getDoc(doc(db, "taskTemplates", data.templateId));
          if (tDoc.exists()) {
            template = tDoc.data();
            templateCache[data.templateId] = template;
          }
        }

        list.push({
          ...data,
          id: d.id,
          templateTitle: template?.title || "Tarea",
          templateArea: template?.area,
        });
      }
      setTasks(list);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching review tasks:", error);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const filteredTasks = tasks.filter(t => 
    t.templateTitle?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#141414]">Revisión de Tareas</h1>
          <p className="text-gray-500">Valida la ejecución operativa de tu equipo</p>
        </div>
        <div className="w-full md:w-64">
          <Input 
            placeholder="Buscar tarea..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </header>

      {loading ? (
        <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F27D26]"></div></div>
      ) : filteredTasks.length === 0 ? (
        <div className="bg-white rounded-[32px] p-12 text-center border border-dashed border-gray-200">
          <div className="text-4xl mb-4">✅</div>
          <h3 className="text-lg font-bold text-[#141414]">Sin pendientes</h3>
          <p className="text-gray-500">No hay tareas esperando revisión en este momento.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredTasks.map((task) => (
            <Link
              key={task.id}
              to={`/admin/review/${task.id}`}
              className="group bg-white p-6 rounded-[24px] border border-gray-100 shadow-sm hover:shadow-md transition-all flex items-center gap-6"
            >
              <div className="w-14 h-14 rounded-2xl bg-yellow-50 flex items-center justify-center text-2xl">
                {task.templateArea === "Cocina" ? "🍳" : "🍽️"}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="font-bold text-lg text-[#141414] truncate">{task.templateTitle}</h3>
                  <Badge status="EN_REVISION" />
                </div>
                <div className="flex items-center gap-6 text-sm text-gray-400 font-medium">
                  <span>👤 Empleado: {task.assignedTo}</span>
                  <span className="flex items-center gap-1">
                    <Clock size={14} /> Enviada: {task.submittedAt ? new Date(task.submittedAt.toMillis()).toLocaleTimeString() : "Recientemente"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="hidden md:block text-right">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Prioridad</p>
                  <Badge status={task.priority} />
                </div>
                <ChevronRight className="text-gray-300 group-hover:text-[#F27D26] transition-colors" size={24} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
