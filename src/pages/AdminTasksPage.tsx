import React, { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { FirebaseError } from "firebase/app";
import { db, auth } from "../firebase";
import {
  Priority,
  TaskInstance,
  TaskStatus,
  TaskTemplate,
  UserProfile,
} from "../types";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { Card } from "../components/Card";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Edit2,
  Filter,
  History,
  ListTodo,
  Plus,
  Search,
  Trash2,
  User as UserIcon,
  X,
  Calendar,
  MoreVertical,
  ChevronRight,
  LayoutGrid,
  List,
  CheckSquare
} from "lucide-react";
import { format, isSameDay } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "../utils/cn";
import { motion, AnimatePresence } from "motion/react";

type TabType = "Asignadas" | "Sin Asignar" | "Completadas";

function isUnassigned(value?: string | null) {
  return !value || value.trim().length === 0;
}

function normalizeErr(err: unknown) {
  if (err instanceof FirebaseError) {
    return `FirebaseError: ${err.code} — ${err.message}`;
  }
  if (err instanceof Error) return err.message;
  return String(err);
}

export const AdminTasksPage: React.FC = () => {
  const [tasks, setTasks] = useState<TaskInstance[]>([]);
  const [templates, setTemplates] = useState<TaskTemplate[]>([]);
  const [employees, setEmployees] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<TabType>("Asignadas");
  const [viewMode, setViewMode] = useState<"TODAY" | "HISTORY">("TODAY");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "TODOS">(
    "TODOS"
  );
  const [employeeFilter, setEmployeeFilter] = useState<string>("TODOS");

  // Modal State
  const [editingTask, setEditingTask] = useState<TaskInstance | null>(null);
  const [assigningTemplate, setAssigningTemplate] =
    useState<TaskTemplate | null>(null);

  const [editForm, setEditForm] = useState({
    assignedTo: "",
    dueDate: "",
    dueTime: "",
    priority: "MEDIA" as Priority,
  });

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const qTasks = query(collection(db, "taskInstances"), orderBy("createdAt", "desc"));
    const unsubTasks = onSnapshot(
      qTasks,
      (snapshot) => {
        setTasks(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as TaskInstance)));
        setLoading(false);
      },
      (err) => {
        console.error("Snapshot tasks error:", err);
        setLoading(false);
      }
    );

    const unsubTemplates = onSnapshot(
      collection(db, "taskTemplates"),
      (snapshot) => {
        setTemplates(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as TaskTemplate)));
      }
    );

    const qEmployees = query(collection(db, "users"), where("role", "==", "EMPLOYEE"));
    const unsubEmployees = onSnapshot(
      qEmployees,
      (snapshot) => {
        setEmployees(snapshot.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile)));
      }
    );

    return () => {
      unsubTasks();
      unsubTemplates();
      unsubEmployees();
    };
  }, []);

  const handleEditClick = (task: TaskInstance) => {
    setEditingTask(task);
    setAssigningTemplate(null);

    const date = task.dueDate?.toDate();
    setEditForm({
      assignedTo: task.assignedTo || "",
      dueDate: date ? format(date, "yyyy-MM-dd") : "",
      dueTime: date ? format(date, "HH:mm") : "",
      priority: task.priority,
    });
  };

  const handleLaunchAll = async () => {
    const user = auth.currentUser;
    if (!user) return;

    const todayStr = format(new Date(), "yyyy-MM-dd");
    const availableTemplates = templates.filter((template) => {
      return !tasks.some((t) => {
        if (t.templateId !== template.id) return false;
        const taskDate = t.createdAt?.toDate();
        return taskDate && format(taskDate, "yyyy-MM-dd") === todayStr;
      });
    });

    if (availableTemplates.length === 0) return;

    setSaving(true);
    try {
      await Promise.all(
        availableTemplates.map((template) =>
          addDoc(collection(db, "taskInstances"), {
            templateId: template.id,
            templateTitle: template.title,
            templateArea: template.area,
            assignedTo: "",
            assignedBy: user.uid,
            status: "PENDIENTE",
            priority: template.priorityDefault || "MEDIA",
            dueDate: null,
            evidence: { photoUrl: null, note: null, completedSteps: [] },
            steps: template.steps,
            createdAt: Timestamp.now(),
          })
        )
      );
    } catch (err) {
      console.error("Error launching tasks:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (!window.confirm("¿Seguro que deseas eliminar esta tarea?")) return;
    try {
      await deleteDoc(doc(db, "taskInstances", id));
    } catch (err) {
      console.error("DELETE ERROR:", err);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingTask && !assigningTemplate) return;

    const user = auth.currentUser;
    if (!user) return;

    setSaving(true);
    try {
      let finalDueDate: Timestamp | null = null;
      if (editForm.dueDate && editForm.dueTime) {
        finalDueDate = Timestamp.fromDate(
          new Date(`${editForm.dueDate}T${editForm.dueTime}`)
        );
      }

      if (editingTask) {
        await updateDoc(doc(db, "taskInstances", editingTask.id), {
          assignedTo: editForm.assignedTo,
          dueDate: finalDueDate,
          priority: editForm.priority,
        });
      }

      setEditingTask(null);
      setAssigningTemplate(null);
    } catch (err) {
      console.error("Error saving:", err);
    } finally {
      setSaving(false);
    }
  };

  const filteredTasks = useMemo(() => {
    const today = new Date();
    let result = tasks.filter((t) => t.templateId && t.templateId.trim() !== "");

    result = result.filter((t) => {
      const date = t.createdAt?.toDate() || t.dueDate?.toDate();
      const isToday = date && isSameDay(date, today);
      return viewMode === "TODAY" ? isToday : !isToday;
    });

    result = result.filter((t) => {
      const unassigned = isUnassigned(t.assignedTo);
      const completed = t.status === "APROBADA";

      if (activeTab === "Sin Asignar") return unassigned && !completed;
      if (activeTab === "Asignadas") return !unassigned && !completed;
      return completed;
    });

    if (statusFilter !== "TODOS") result = result.filter((t) => t.status === statusFilter);
    if (employeeFilter !== "TODOS" && activeTab !== "Sin Asignar") {
      result = result.filter((t) => t.assignedTo === employeeFilter);
    }

    const term = searchTerm.trim().toLowerCase();
    if (term) {
      result = result.filter((t) => {
        const employee = employees.find((e) => e.uid === t.assignedTo);
        const employeeName = (employee?.displayName || "").toLowerCase();
        const title = (t.templateTitle || "").toLowerCase();
        const area = (t.templateArea || "").toLowerCase();
        return title.includes(term) || area.includes(term) || employeeName.includes(term);
      });
    }

    return result;
  }, [tasks, employees, activeTab, searchTerm, statusFilter, employeeFilter, viewMode]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="w-12 h-12 border-4 border-[#F27D26]/20 border-t-[#F27D26] rounded-full"
        />
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-10 pb-24 max-w-[1200px] mx-auto"
    >
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 rounded-[24px] bg-[#F27D26]/10 flex items-center justify-center text-[#F27D26] shadow-inner">
            <CheckSquare size={32} />
          </div>
          <div>
            <h1 className="text-4xl font-black text-[#0F172A] tracking-tighter">Gestión de Tareas</h1>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mt-1">Control operativo y seguimiento</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3 bg-white p-1.5 rounded-2xl border border-slate-100 shadow-sm">
          <button
            onClick={() => setViewMode("TODAY")}
            className={cn(
              "flex items-center gap-2 px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
              viewMode === "TODAY" ? "bg-[#0F172A] text-white shadow-lg shadow-[#0F172A]/20" : "text-slate-400 hover:text-slate-600"
            )}
          >
            <ListTodo size={14} />
            Hoy
          </button>
          <button
            onClick={() => setViewMode("HISTORY")}
            className={cn(
              "flex items-center gap-2 px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
              viewMode === "HISTORY" ? "bg-[#0F172A] text-white shadow-lg shadow-[#0F172A]/20" : "text-slate-400 hover:text-slate-600"
            )}
          >
            <History size={14} />
            Historial
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-white/50 backdrop-blur-sm p-1.5 rounded-[28px] border border-slate-100 flex shadow-sm">
        {(["Asignadas", "Sin Asignar", "Completadas"] as TabType[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "flex-1 py-4 rounded-[22px] text-xs font-black uppercase tracking-widest transition-all duration-300",
              activeTab === tab
                ? "bg-white text-[#F27D26] shadow-xl shadow-slate-200/50"
                : "text-slate-400 hover:text-slate-600"
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Filters Section */}
      <Card className="p-8 space-y-6">
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-1 relative group">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-[#F27D26] transition-colors" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por tarea, área o empleado..."
              className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-medium outline-none focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all"
            />
          </div>

          <div className="flex flex-wrap gap-4 items-center">
            <div className="flex items-center gap-2 px-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl">
              <Filter size={14} className="text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="bg-transparent text-[10px] font-black uppercase tracking-widest text-slate-500 outline-none cursor-pointer"
              >
                <option value="TODOS">Todos los estados</option>
                <option value="PENDIENTE">Pendiente</option>
                <option value="EN_PROCESO">En Proceso</option>
                <option value="EN_REVISION">En Revisión</option>
                <option value="DEVUELTA">Devuelta</option>
                <option value="APROBADA">Aprobada</option>
              </select>
            </div>

            {activeTab !== "Sin Asignar" && (
              <div className="flex items-center gap-2 px-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl">
                <UserIcon size={14} className="text-slate-400" />
                <select
                  value={employeeFilter}
                  onChange={(e) => setEmployeeFilter(e.target.value)}
                  className="bg-transparent text-[10px] font-black uppercase tracking-widest text-slate-500 outline-none cursor-pointer"
                >
                  <option value="TODOS">Todos los empleados</option>
                  {employees.map((e) => (
                    <option key={e.uid} value={e.uid}>
                      {e.displayName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(statusFilter !== "TODOS" || (activeTab !== "Sin Asignar" && employeeFilter !== "TODOS") || searchTerm) && (
              <Button
                variant="ghost"
                onClick={() => {
                  setStatusFilter("TODOS");
                  setEmployeeFilter("TODOS");
                  setSearchTerm("");
                }}
                className="text-rose-500 hover:bg-rose-50 rounded-2xl px-6 h-14 font-black uppercase tracking-widest text-[10px]"
              >
                Limpiar Filtros
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Task List */}
      <div className="space-y-6">
        <div className="flex items-center justify-between px-4">
          <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">
            {activeTab === "Completadas"
              ? "TAREAS FINALIZADAS"
              : activeTab === "Sin Asignar"
              ? "TAREAS PENDIENTES DE ASIGNAR"
              : `TAREAS ACTIVAS (${filteredTasks.length})`}
          </h2>
          <div className="flex items-center gap-2">
            <button className="p-2 text-slate-300 hover:text-slate-600 transition-colors"><LayoutGrid size={18} /></button>
            <button className="p-2 text-[#0F172A]"><List size={18} /></button>
          </div>
        </div>

        {activeTab === "Sin Asignar" && viewMode === "TODAY" && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="px-4"
          >
            <Button
              onClick={handleLaunchAll}
              isLoading={saving}
              className="w-full py-6 bg-[#F27D26] hover:bg-[#E06A1B] text-white rounded-[28px] flex items-center justify-center gap-3 shadow-xl shadow-[#F27D26]/20 font-black uppercase tracking-[0.2em] text-xs"
            >
              <Plus size={20} />
              Lanzar todas las tareas del día
            </Button>
          </motion.div>
        )}

        <div className="grid grid-cols-1 gap-4">
          <AnimatePresence mode="popLayout">
            {filteredTasks.map((task, index) => {
              const employee = employees.find((e) => e.uid === task.assignedTo);
              return (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card 
                    hoverable 
                    className={cn(
                      "p-6 flex items-center gap-6 group",
                      task.priority === "ALTA" && "border-rose-100 bg-rose-50/10"
                    )}
                  >
                    <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-500",
                      task.status === "APROBADA" ? "bg-emerald-50 text-emerald-500" : "bg-slate-50 text-slate-300 group-hover:bg-slate-100 group-hover:text-slate-400"
                    )}>
                      {task.status === "APROBADA" ? <CheckCircle2 size={24} /> : <Clock size={24} />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-black text-lg text-[#0F172A] truncate tracking-tight">
                          {task.templateTitle}
                        </h3>
                        {task.priority === "ALTA" && (
                          <span className="px-2 py-0.5 bg-rose-500 text-white text-[8px] font-black rounded-lg uppercase tracking-widest shadow-sm shadow-rose-500/20">
                            URGENTE
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-[11px] font-black uppercase tracking-widest text-slate-400">
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                            <UserIcon size={10} />
                          </div>
                          <span>
                            {isUnassigned(task.assignedTo)
                              ? "Sin asignar"
                              : employee?.displayName || "Cargando..."}
                          </span>
                        </div>

                        {task.dueDate && (
                          <div className="flex items-center gap-2">
                            <Calendar size={12} className="text-[#F27D26]" />
                            <span>
                              {format(task.dueDate.toDate(), "HH:mm", { locale: es })}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <LayoutGrid size={12} className="text-slate-300" />
                          <span>{task.templateArea || "General"}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <Badge status={task.status} />
                      
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-x-4 group-hover:translate-x-0">
                        {activeTab !== "Completadas" && (
                          <button
                            onClick={() => handleEditClick(task)}
                            className="p-3 text-slate-400 hover:text-[#F27D26] hover:bg-[#F27D26]/5 rounded-xl transition-all"
                          >
                            <Edit2 size={18} />
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteTask(task.id)}
                          className="p-3 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                        >
                          <Trash2 size={18} />
                        </button>
                        <div className="w-px h-6 bg-slate-100 mx-1" />
                        <button className="p-3 text-slate-300 hover:text-[#0F172A] transition-colors">
                          <ChevronRight size={20} />
                        </button>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {filteredTasks.length === 0 && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-24 text-center space-y-4"
            >
              <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-200">
                <Search size={40} />
              </div>
              <div>
                <p className="text-slate-400 font-black uppercase tracking-widest text-xs">No se encontraron tareas</p>
                <p className="text-slate-300 text-[10px] mt-1">Intenta ajustar los filtros de búsqueda</p>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Modal Edit */}
      <AnimatePresence>
        {editingTask && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingTask(null)}
              className="absolute inset-0 bg-[#0F172A]/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-lg rounded-[48px] p-12 relative shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-[#F27D26]" />
              
              <div className="flex items-center justify-between mb-10">
                <div>
                  <h3 className="text-3xl font-black text-[#0F172A] tracking-tighter">Editar Tarea</h3>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Ajustar parámetros de asignación</p>
                </div>
                <button
                  onClick={() => setEditingTask(null)}
                  className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-400 hover:text-[#0F172A] flex items-center justify-center transition-colors"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="space-y-8">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">
                    Responsable
                  </label>
                  <select
                    value={editForm.assignedTo}
                    onChange={(e) => setEditForm({ ...editForm, assignedTo: e.target.value })}
                    className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold outline-none focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all appearance-none cursor-pointer"
                  >
                    <option value="">Sin asignar</option>
                    {employees.map((e) => (
                      <option key={e.uid} value={e.uid}>
                        {e.displayName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">
                    Prioridad
                  </label>
                  <div className="flex gap-3">
                    {(["BAJA", "MEDIA", "ALTA"] as Priority[]).map((p) => (
                      <button
                        key={p}
                        onClick={() => setEditForm({ ...editForm, priority: p })}
                        className={cn(
                          "flex-1 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border-2",
                          editForm.priority === p
                            ? "bg-[#0F172A] text-white border-[#0F172A] shadow-xl shadow-[#0F172A]/20"
                            : "bg-white text-slate-400 border-slate-100 hover:border-slate-200"
                        )}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <Input 
                    label="Fecha Límite"
                    type="date"
                    value={editForm.dueDate}
                    onChange={(e) => setEditForm({ ...editForm, dueDate: e.target.value })}
                  />
                  <Input 
                    label="Hora Límite"
                    type="time"
                    value={editForm.dueTime}
                    onChange={(e) => setEditForm({ ...editForm, dueTime: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-4 mt-12">
                <Button 
                  onClick={handleSaveEdit} 
                  isLoading={saving} 
                  className="w-full h-16 rounded-3xl font-black uppercase tracking-[0.2em] text-xs shadow-2xl shadow-[#F27D26]/20"
                >
                  Guardar Cambios
                </Button>

                <div className="flex gap-4">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      handleDeleteTask(editingTask.id);
                      setEditingTask(null);
                    }}
                    className="flex-1 h-14 rounded-2xl text-rose-500 hover:bg-rose-50 font-black uppercase tracking-widest text-[10px]"
                  >
                    <Trash2 size={16} className="mr-2" /> Eliminar
                  </Button>
                  <Button 
                    variant="ghost" 
                    onClick={() => setEditingTask(null)} 
                    className="flex-1 h-14 rounded-2xl font-black uppercase tracking-widest text-[10px]"
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
