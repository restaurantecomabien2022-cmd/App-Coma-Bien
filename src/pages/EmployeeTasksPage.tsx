import React, { useState, useEffect } from "react";
import { collection, query, where, onSnapshot, doc, getDoc, updateDoc } from "firebase/firestore";
import { db, auth } from "../firebase";
import { TaskInstance, TaskTemplate, TaskStatus } from "../types";
import { Badge } from "../components/Badge";
import { Link } from "react-router-dom";
import { Calendar, Clock, ChevronRight, Filter, History, ListTodo } from "lucide-react";
import { format, isSameDay } from "date-fns";
import { es } from "date-fns/locale";

export const EmployeeTasksPage: React.FC = () => {
  const [tasks, setTasks] = useState<TaskInstance[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<TaskStatus | "TODAS">("TODAS");
  const [viewMode, setViewMode] = useState<"TODAY" | "HISTORY">("TODAY");

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, "taskInstances"),
      where("assignedTo", "==", auth.currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const taskList: TaskInstance[] = [];
      
      // Fetch templates for titles (could be optimized with a cache)
      const templateCache: Record<string, TaskTemplate> = {};

      for (const d of snapshot.docs) {
        const data = d.data() as TaskInstance;
        let template = templateCache[data.templateId];
        
        if (!template) {
          const tDoc = await getDoc(doc(db, "taskTemplates", data.templateId));
          if (tDoc.exists()) {
            template = { id: tDoc.id, ...tDoc.data() } as TaskTemplate;
            templateCache[data.templateId] = template;
          }
        }

        taskList.push({
          ...data,
          id: d.id,
          templateTitle: template?.title || "Tarea Desconocida",
          templateArea: template?.area,
        });
      }

      setTasks(taskList.sort((a, b) => (b.dueDate?.toMillis() || 0) - (a.dueDate?.toMillis() || 0)));
      setLoading(false);
    }, (error) => {
      console.error("Error fetching tasks:", error);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const today = new Date();
  
  const todayTasks = tasks.filter(t => {
    const date = t.createdAt?.toDate() || t.dueDate?.toDate();
    return date && isSameDay(date, today);
  });

  const historyTasks = tasks.filter(t => {
    const date = t.createdAt?.toDate() || t.dueDate?.toDate();
    return !date || !isSameDay(date, today);
  });

  const currentTasks = viewMode === "TODAY" ? todayTasks : historyTasks;
  const filteredTasks = filter === "TODAS" ? currentTasks : currentTasks.filter(t => t.status === filter);

  const stats = {
    PENDIENTE: todayTasks.filter(t => t.status === "PENDIENTE").length,
    EN_PROCESO: todayTasks.filter(t => t.status === "EN_PROCESO").length,
    EN_REVISION: todayTasks.filter(t => t.status === "EN_REVISION").length,
    DEVUELTA: todayTasks.filter(t => t.status === "DEVUELTA").length,
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#141414]">Mis Tareas</h1>
          <p className="text-gray-500">
            {viewMode === "TODAY" ? "Gestiona tus operaciones de hoy" : "Historial de tareas pasadas"}
          </p>
        </div>
        
        <div className="flex bg-white p-1 rounded-2xl border border-gray-100 shadow-sm self-start">
          <button
            onClick={() => setViewMode("TODAY")}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all",
              viewMode === "TODAY" ? "bg-[#F27D26] text-white shadow-md shadow-orange-200" : "text-gray-400 hover:text-gray-600"
            )}
          >
            <ListTodo size={14} />
            Hoy
          </button>
          <button
            onClick={() => setViewMode("HISTORY")}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all",
              viewMode === "HISTORY" ? "bg-[#F27D26] text-white shadow-md shadow-orange-200" : "text-gray-400 hover:text-gray-600"
            )}
          >
            <History size={14} />
            Historial
          </button>
        </div>
      </header>

      <div className="flex items-center space-x-2 overflow-x-auto pb-2">
        {(["TODAS", "PENDIENTE", "EN_PROCESO", "EN_REVISION", "DEVUELTA", "APROBADA"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={cn(
              "px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-all",
              filter === s 
                ? "bg-[#141414] text-white" 
                : "bg-white text-gray-500 border border-gray-100 hover:border-gray-300"
            )}
          >
            {s.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* Stats Cards - Only show for Today */}
      {viewMode === "TODAY" && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(stats).map(([key, count]) => (
            <div key={key} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">{key.replace("_", " ")}</p>
              <p className="text-2xl font-bold text-[#141414]">{count}</p>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F27D26]"></div>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="bg-white rounded-[32px] p-12 text-center border border-dashed border-gray-200">
          <div className="text-4xl mb-4">📝</div>
          <h3 className="text-lg font-bold text-[#141414]">No hay tareas</h3>
          <p className="text-gray-500">No se encontraron tareas con el filtro seleccionado.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredTasks.map((task) => (
            <Link
              key={task.id}
              to={`/tasks/${task.id}`}
              className="group bg-white p-5 rounded-[24px] border border-gray-100 shadow-sm hover:shadow-md transition-all flex items-center gap-4"
            >
              <div className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center text-xl",
                task.status === "APROBADA" ? "bg-green-50 text-green-600" : "bg-gray-50 text-gray-400"
              )}>
                {task.templateArea === "Cocina" ? "🍳" : task.templateArea === "Caja" ? "💰" : "🍽️"}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-bold text-[#141414] truncate">{task.templateTitle}</h3>
                  <Badge status={task.status} />
                </div>
                <div className="flex items-center gap-4 text-xs text-gray-400 font-medium">
                  <span className="flex items-center gap-1">
                    <Clock size={12} /> {task.templateArea}
                  </span>
                  {task.dueDate && (
                    <span className="flex items-center gap-1">
                      <Calendar size={12} /> {format(task.dueDate.toDate(), "d MMM, HH:mm", { locale: es })}
                    </span>
                  )}
                  <Badge status={task.priority} className="ml-auto" />
                </div>
              </div>

              <ChevronRight className="text-gray-300 group-hover:text-[#F27D26] transition-colors" size={20} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ");
}
