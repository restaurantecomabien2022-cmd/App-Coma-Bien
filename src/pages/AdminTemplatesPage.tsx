import React, { useState, useEffect } from "react";
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc } from "firebase/firestore";
import { db } from "../firebase";
import { TaskTemplate, Area, EvidenceType, Priority, TaskStep } from "../types";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { Badge } from "../components/Badge";
import { Plus, Trash2, ChevronUp, ChevronDown, Edit2, X } from "lucide-react";

export const AdminTemplatesPage: React.FC = () => {
  const [templates, setTemplates] = useState<TaskTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [area, setArea] = useState<Area>("Cocina");
  const [priority, setPriority] = useState<Priority>("MEDIA");
  const [evidenceType, setEvidenceType] = useState<EvidenceType>("FOTO");
  const [steps, setSteps] = useState<TaskStep[]>([]);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "taskTemplates"), (snapshot) => {
      setTemplates(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as TaskTemplate)));
      setLoading(false);
    }, (error) => {
      console.error("Error fetching templates:", error);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setArea("Cocina");
    setPriority("MEDIA");
    setEvidenceType("FOTO");
    setSteps([]);
    setEditingId(null);
  };

  const handleAddStep = () => {
    const newStep: TaskStep = {
      order: steps.length + 1,
      title: "",
      description: ""
    };
    setSteps([...steps, newStep]);
  };

  const updateStep = (index: number, field: keyof TaskStep, value: any) => {
    const newSteps = [...steps];
    newSteps[index] = { ...newSteps[index], [field]: value };
    setSteps(newSteps);
  };

  const removeStep = (index: number) => {
    const newSteps = steps.filter((_, i) => i !== index).map((s, i) => ({ ...s, order: i + 1 }));
    setSteps(newSteps);
  };

  const moveStep = (index: number, direction: "up" | "down") => {
    if (direction === "up" && index === 0) return;
    if (direction === "down" && index === steps.length - 1) return;

    const newSteps = [...steps];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    [newSteps[index], newSteps[targetIndex]] = [newSteps[targetIndex], newSteps[index]];
    
    setSteps(newSteps.map((s, i) => ({ ...s, order: i + 1 })));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = { title, description, area, priorityDefault: priority, evidenceType, steps };
    
    try {
      if (editingId) {
        await updateDoc(doc(db, "taskTemplates", editingId), data);
      } else {
        await addDoc(collection(db, "taskTemplates"), data);
      }
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error(err);
    }
  };

  const handleEdit = (t: TaskTemplate) => {
    setEditingId(t.id);
    setTitle(t.title);
    setDescription(t.description);
    setArea(t.area);
    setPriority(t.priorityDefault || "MEDIA");
    setEvidenceType(t.evidenceType);
    setSteps(t.steps);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("¿Estás seguro de eliminar esta plantilla?")) {
      await deleteDoc(doc(db, "taskTemplates", id));
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[#141414]">Plantillas de Tareas</h1>
          <p className="text-gray-500">Define los estándares operativos</p>
        </div>
        <Button onClick={() => { resetForm(); setIsModalOpen(true); }}>
          <Plus size={18} className="mr-2" /> Nueva Plantilla
        </Button>
      </header>

      {loading ? (
        <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F27D26]"></div></div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {templates.map((t) => (
            <div key={t.id} className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-md transition-all group">
              <div className="flex justify-between items-start mb-4">
                <Badge status={t.priorityDefault || "MEDIA"} />
                <div className="flex gap-2">
                  <button onClick={() => handleEdit(t)} className="p-2 text-gray-400 hover:text-[#F27D26] hover:bg-gray-50 rounded-lg transition-colors">
                    <Edit2 size={16} />
                  </button>
                  <button onClick={() => handleDelete(t.id)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <h3 className="text-xl font-bold text-[#141414] mb-2">{t.title}</h3>
              <p className="text-sm text-gray-500 line-clamp-2 mb-4">{t.description}</p>
              <div className="flex items-center justify-between pt-4 border-t border-gray-50">
                <div className="flex items-center gap-4 text-xs font-bold text-gray-400 uppercase tracking-widest">
                  <span>📍 {t.area}</span>
                  <span>📋 {t.steps.length} pasos</span>
                </div>
                <div className="text-xs font-bold text-[#F27D26] bg-[#F27D26]/10 px-3 py-1 rounded-full">
                  Evidencia: {t.evidenceType}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Template Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl max-h-[90vh] rounded-[32px] overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in duration-200">
            <header className="p-8 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-[#141414]">{editingId ? "Editar Plantilla" : "Nueva Plantilla"}</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-2 text-gray-400 hover:text-[#141414]"><X size={24} /></button>
            </header>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-8 space-y-8">
              <div className="grid md:grid-cols-2 gap-6">
                <Input label="Nombre de la Tarea" value={title} onChange={e => setTitle(e.target.value)} required placeholder="Ej: Apertura de Salón" />
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Área / Categoría</label>
                  <select value={area} onChange={e => setArea(e.target.value as Area)} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#F27D26]">
                    <option value="Cocina">Cocina</option>
                    <option value="Caja">Caja</option>
                    <option value="Salón">Salón</option>
                    <option value="Área de Lavado">Área de Lavado</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Descripción General</label>
                <textarea value={description} onChange={e => setDescription(e.target.value)} className="w-full h-24 p-4 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#F27D26]" placeholder="Describe el objetivo de esta tarea..." />
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Prioridad por Defecto</label>
                  <select value={priority} onChange={e => setPriority(e.target.value as Priority)} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#F27D26]">
                    <option value="ALTA">Alta</option>
                    <option value="MEDIA">Media</option>
                    <option value="BAJA">Baja</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Tipo de Evidencia</label>
                  <select value={evidenceType} onChange={e => setEvidenceType(e.target.value as EvidenceType)} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#F27D26]">
                    <option value="NONE">Ninguna</option>
                    <option value="FOTO">Solo Foto</option>
                    <option value="NOTA">Solo Nota</option>
                    <option value="AMBAS">Foto y Nota</option>
                  </select>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#141414]">Guía de Pasos</h3>
                  <Badge status="MEDIA" className="bg-[#F27D26]/10 text-[#F27D26]">{steps.length} Pasos</Badge>
                </div>
                
                <div className="space-y-3">
                  {steps.map((step, index) => (
                    <div key={index} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-3 relative group/step">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-[#141414] text-white text-[10px] flex items-center justify-center font-bold">{step.order}</span>
                        <input 
                          value={step.title} 
                          onChange={e => updateStep(index, "title", e.target.value)}
                          placeholder="Título del paso..."
                          className="flex-1 bg-transparent border-none p-0 text-sm font-bold focus:ring-0"
                        />
                        <div className="flex gap-1">
                          <button type="button" onClick={() => moveStep(index, "up")} className="p-1 text-gray-400 hover:text-[#141414]"><ChevronUp size={16} /></button>
                          <button type="button" onClick={() => moveStep(index, "down")} className="p-1 text-gray-400 hover:text-[#141414]"><ChevronDown size={16} /></button>
                          <button type="button" onClick={() => removeStep(index)} className="p-1 text-gray-400 hover:text-red-500"><Trash2 size={16} /></button>
                        </div>
                      </div>
                      <textarea 
                        value={step.description} 
                        onChange={e => updateStep(index, "description", e.target.value)}
                        placeholder="Descripción detallada del paso..."
                        className="w-full bg-transparent border-none p-0 text-xs text-gray-500 focus:ring-0 resize-none h-12"
                      />
                    </div>
                  ))}
                  <button 
                    type="button" 
                    onClick={handleAddStep}
                    className="w-full py-4 border-2 border-dashed border-gray-200 rounded-2xl text-gray-400 hover:border-[#F27D26] hover:text-[#F27D26] transition-all flex items-center justify-center gap-2 font-bold text-sm"
                  >
                    <Plus size={18} /> Agregar Paso
                  </button>
                </div>
              </div>
            </form>

            <footer className="p-8 border-t border-gray-100 bg-gray-50 flex gap-4">
              {editingId && (
                <Button 
                  onClick={() => { handleDelete(editingId); setIsModalOpen(false); }} 
                  variant="ghost" 
                  className="text-red-500 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={18} className="mr-2" /> Eliminar
                </Button>
              )}
              <div className="flex-1 flex gap-4">
                <Button onClick={() => setIsModalOpen(false)} variant="ghost" className="flex-1">Cancelar</Button>
                <Button onClick={handleSubmit} className="flex-1">Guardar Plantilla</Button>
              </div>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};
