import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc, updateDoc, Timestamp } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { httpsCallable } from "firebase/functions";
import { db, storage, functions } from "../firebase";
import { TaskInstance, TaskTemplate, TaskStatus } from "../types";
import { Button } from "../components/Button";
import { Badge } from "../components/Badge";
import { ArrowLeft, Camera, FileText, CheckCircle2, AlertCircle, Info, Clock } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "../utils/cn";

export const TaskDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [task, setTask] = useState<TaskInstance | null>(null);
  const [template, setTemplate] = useState<TaskTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  useEffect(() => {
    if (!id) return;

    const fetchData = async () => {
      const tDoc = await getDoc(doc(db, "taskInstances", id));
      if (tDoc.exists()) {
        const tData = tDoc.id ? { id: tDoc.id, ...tDoc.data() } as TaskInstance : null;
        setTask(tData);
        setNote(tData?.evidence.note || "");
        setCompletedSteps(tData?.evidence.completedSteps || []);

        if (tData) {
          const tempDoc = await getDoc(doc(db, "taskTemplates", tData.templateId));
          if (tempDoc.exists()) {
            setTemplate({ id: tempDoc.id, ...tempDoc.data() } as TaskTemplate);
          }
        }
      }
      setLoading(false);
    };

    fetchData();
  }, [id]);

  const toggleStep = async (order: number) => {
    if (!id || !canEdit) return;
    
    const newCompleted = completedSteps.includes(order)
      ? completedSteps.filter(o => o !== order)
      : [...completedSteps, order];
    
    setCompletedSteps(newCompleted);
    
    try {
      await updateDoc(doc(db, "taskInstances", id), {
        "evidence.completedSteps": newCompleted
      });
    } catch (err) {
      console.error("Error updating steps:", err);
    }
  };

  const handleStart = async () => {
    if (!id) return;
    setActionLoading(true);
    try {
      await updateDoc(doc(db, "taskInstances", id), {
        status: "EN_PROCESO"
      });
      setTask(prev => prev ? { ...prev, status: "EN_PROCESO" } : null);
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setPhoto(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async () => {
    if (!id || !task || !template) return;
    setActionLoading(true);
    try {
      let photoUrl = task.evidence.photoUrl;

      if (photo) {
        const storageRef = ref(storage, `evidence/${id}/${photo.name}`);
        const snapshot = await uploadBytes(storageRef, photo);
        photoUrl = await getDownloadURL(snapshot.ref);
      }

      // Update local evidence first
      await updateDoc(doc(db, "taskInstances", id), {
        "evidence.note": note,
        "evidence.photoUrl": photoUrl,
      });

      // Call Cloud Function
      const submitTaskForReview = httpsCallable(functions, "submitTaskForReview");
      await submitTaskForReview({ taskInstanceId: id });

      navigate("/tasks");
    } catch (err: any) {
      console.error(err);
      alert("Error al enviar la tarea: " + (err.message || "Error desconocido"));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F27D26]"></div></div>;
  if (!task || !template) return <div className="text-center py-20">Tarea no encontrada</div>;

  const canEdit = task.status === "EN_PROCESO" || task.status === "DEVUELTA";

  return (
    <div className="space-y-6 pb-20">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-500 hover:text-[#141414] transition-colors font-semibold">
        <ArrowLeft size={20} /> Volver
      </button>

      <div className="bg-white rounded-[32px] p-8 border border-gray-100 shadow-sm space-y-6">
        <header className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Badge status={task.status} />
              <Badge status={task.priority} />
            </div>
            <h1 className="text-3xl font-bold text-[#141414]">{template.title}</h1>
            <div className="flex items-center gap-4 text-sm text-gray-400 font-medium">
              <span>📍 {template.area}</span>
              {task.dueDate && <span>⏰ {format(task.dueDate.toDate(), "HH:mm", { locale: es })}</span>}
            </div>
          </div>
          {task.status === "PENDIENTE" && (
            <Button onClick={handleStart} isLoading={actionLoading} size="lg" className="w-full md:w-auto">
              INICIAR TAREA
            </Button>
          )}
        </header>

        <div className="prose prose-sm max-w-none text-gray-600">
          <p>{template.description}</p>
        </div>

        {task.status === "DEVUELTA" && (
          <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex gap-3">
            <AlertCircle className="text-red-500 shrink-0" size={20} />
            <div>
              <p className="text-xs font-bold text-red-700 uppercase tracking-wider mb-1">Tarea Devuelta</p>
              <p className="text-sm font-bold text-red-600">{task.rejectedReason}</p>
              {task.rejectedComment && <p className="text-sm text-red-500 mt-1 italic">"{task.rejectedComment}"</p>}
            </div>
          </div>
        )}

        <section className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-gray-400">Guía Paso a Paso</h3>
          <div className="space-y-3">
            {(task.steps || template.steps).sort((a, b) => a.order - b.order).map((step) => (
              <div 
                key={step.order} 
                onClick={() => toggleStep(step.order)}
                className={cn(
                  "flex gap-4 p-4 rounded-2xl border transition-all cursor-pointer",
                  completedSteps.includes(step.order) 
                    ? "bg-green-50 border-green-100" 
                    : "bg-[#F5F5F0] border-gray-100"
                )}
              >
                <div className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center font-bold shrink-0 transition-colors",
                  completedSteps.includes(step.order) 
                    ? "bg-green-500 text-white" 
                    : "bg-[#F27D26] text-white"
                )}>
                  {completedSteps.includes(step.order) ? <CheckCircle2 size={16} /> : step.order}
                </div>
                <div className="flex-1">
                  <h4 className={cn(
                    "font-bold transition-colors",
                    completedSteps.includes(step.order) ? "text-green-800" : "text-[#141414]"
                  )}>{step.title}</h4>
                  <p className={cn(
                    "text-sm transition-colors",
                    completedSteps.includes(step.order) ? "text-green-600/70" : "text-gray-500"
                  )}>{step.description}</p>
                </div>
                {canEdit && (
                  <div className={cn(
                    "w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all",
                    completedSteps.includes(step.order)
                      ? "bg-green-500 border-green-500 text-white"
                      : "border-gray-300 bg-white"
                  )}>
                    {completedSteps.includes(step.order) && <CheckCircle2 size={14} />}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {(template.evidenceType !== "NONE") && (
          <section className="space-y-6 pt-6 border-t border-gray-100">
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-gray-400">Cargar Evidencia</h3>
            
            <div className="grid md:grid-cols-2 gap-6">
              {(template.evidenceType === "FOTO" || template.evidenceType === "AMBAS") && (
                <div className="space-y-3">
                  <label className="text-sm font-bold text-[#141414] flex items-center gap-2">
                    <Camera size={18} /> Fotografía del resultado
                  </label>
                  <div className="relative aspect-video rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 overflow-hidden flex flex-col items-center justify-center group">
                    {photoPreview || task.evidence.photoUrl ? (
                      <img src={photoPreview || task.evidence.photoUrl!} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-center p-6">
                        <Camera className="mx-auto text-gray-300 mb-2" size={32} />
                        <p className="text-xs text-gray-400 font-medium">Click para subir foto</p>
                      </div>
                    )}
                    {canEdit && (
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              )}

              {(template.evidenceType === "NOTA" || template.evidenceType === "AMBAS") && (
                <div className="space-y-3">
                  <label className="text-sm font-bold text-[#141414] flex items-center gap-2">
                    <FileText size={18} /> Notas adicionales
                  </label>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    disabled={!canEdit}
                    placeholder="Describe cualquier detalle relevante..."
                    className="w-full h-32 p-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-[#F27D26] disabled:opacity-50"
                  />
                </div>
              )}
            </div>

            {canEdit && (
              <div className="pt-6">
                <Button 
                  onClick={handleSubmit} 
                  isLoading={actionLoading} 
                  className="w-full py-4 text-lg"
                  disabled={
                    completedSteps.length < (task.steps || template.steps).length ||
                    ((template.evidenceType === "FOTO" || template.evidenceType === "AMBAS") && !photo && !task.evidence.photoUrl) ||
                    ((template.evidenceType === "NOTA" || template.evidenceType === "AMBAS") && !note.trim())
                  }
                >
                  ENVIAR A REVISIÓN
                </Button>
                <p className="text-center text-[10px] text-gray-400 mt-4 font-bold uppercase tracking-widest">
                  {completedSteps.length < (task.steps || template.steps).length 
                    ? `Completa todos los pasos (${completedSteps.length}/${(task.steps || template.steps).length})`
                    : "Asegúrate de que la evidencia sea correcta antes de enviar"
                  }
                </p>
              </div>
            )}
          </section>
        )}

        {task.status === "EN_REVISION" && (
          <div className="bg-yellow-50 border border-yellow-100 rounded-[24px] p-8 text-center space-y-4">
            <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto text-yellow-600">
              <Clock size={32} />
            </div>
            <h3 className="text-xl font-bold text-yellow-800">En revisión por Gerencia</h3>
            <p className="text-sm text-yellow-700 max-w-sm mx-auto">
              Tu tarea ha sido enviada correctamente. Recibirás una notificación cuando el gerente la apruebe o devuelva.
            </p>
          </div>
        )}

        {task.status === "APROBADA" && (
          <div className="bg-green-50 border border-green-100 rounded-[24px] p-8 text-center space-y-4">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto text-green-600">
              <CheckCircle2 size={32} />
            </div>
            <h3 className="text-xl font-bold text-green-800">Tarea Completada</h3>
            <p className="text-sm text-green-700">
              Esta tarea fue aprobada el {task.approvedAt ? format(task.approvedAt.toDate(), "d 'de' MMMM, HH:mm", { locale: es }) : "recientemente"}.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
