import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../firebase";
import { TaskInstance, TaskTemplate } from "../types";
import { Button } from "../components/Button";
import { Badge } from "../components/Badge";
import { ArrowLeft, CheckCircle2, XCircle, Info, MessageSquare, Sparkles, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { GoogleGenAI } from "@google/genai";

export const AdminReviewDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [task, setTask] = useState<TaskInstance | null>(null);
  const [template, setTemplate] = useState<TaskTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectComment, setRejectComment] = useState("");
  
  // AI State
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    const fetchData = async () => {
      const tDoc = await getDoc(doc(db, "taskInstances", id));
      if (tDoc.exists()) {
        const tData = { id: tDoc.id, ...tDoc.data() } as TaskInstance;
        setTask(tData);
        const tempDoc = await getDoc(doc(db, "taskTemplates", tData.templateId));
        if (tempDoc.exists()) {
          setTemplate({ id: tempDoc.id, ...tempDoc.data() } as TaskTemplate);
        }
      }
      setLoading(false);
    };
    fetchData();
  }, [id]);

  const handleReview = async (action: "APPROVE" | "REJECT") => {
    if (!id) return;
    setActionLoading(true);
    try {
      const reviewTask = httpsCallable(functions, "reviewTask");
      await reviewTask({
        taskInstanceId: id,
        action,
        reason: action === "REJECT" ? rejectReason : null,
        comment: action === "REJECT" ? rejectComment : null,
      });
      navigate("/admin/review");
    } catch (err: any) {
      console.error(err);
      alert("Error al procesar la revisión: " + (err.message || "Error desconocido"));
    } finally {
      setActionLoading(false);
    }
  };

  const analyzeWithAI = async () => {
    if (!task?.evidence.photoUrl || !template) return;
    setAiLoading(true);
    setAiAnalysis(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      // Fetch image and convert to base64
      const imageResponse = await fetch(task.evidence.photoUrl);
      const blob = await imageResponse.blob();
      const reader = new FileReader();
      
      const base64Promise = new Promise<string>((resolve) => {
        reader.onloadend = () => {
          const base64String = (reader.result as string).split(',')[1];
          resolve(base64String);
        };
        reader.readAsDataURL(blob);
      });

      const base64Data = await base64Promise;

      const prompt = `Analiza esta imagen como evidencia para la tarea: "${template.title}".
      Descripción de la tarea: ${template.description}
      Pasos requeridos: ${template.steps.map(s => s.title).join(', ')}
      Nota del empleado: ${task.evidence.note || 'Ninguna'}
      
      Por favor, evalúa si la imagen cumple con los estándares de la tarea. 
      Sé breve y directo. Indica si parece aprobable o si hay algo que corregir. 
      Responde en español.`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: blob.type,
                  data: base64Data
                }
              }
            ]
          }
        ]
      });

      setAiAnalysis(response.text || "No se pudo generar un análisis.");
    } catch (err) {
      console.error("AI Analysis Error:", err);
      setAiAnalysis("Error al realizar el análisis con IA. Por favor, revisa manualmente.");
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F27D26]"></div></div>;
  if (!task || !template) return <div className="text-center py-20">Tarea no encontrada</div>;

  return (
    <div className="space-y-6 pb-20">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-500 hover:text-[#141414] transition-colors font-semibold">
        <ArrowLeft size={20} /> Volver a revisión
      </button>

      <div className="bg-white rounded-[32px] p-8 border border-gray-100 shadow-sm space-y-8">
        <header className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Badge status={task.status} />
              <Badge status={task.priority} />
            </div>
            <h1 className="text-3xl font-bold text-[#141414]">{template.title}</h1>
            <p className="text-gray-500 font-medium">Asignada a: <span className="text-[#141414]">{task.assignedTo}</span></p>
          </div>
        </header>

        <div className="grid lg:grid-cols-2 gap-10">
          {/* Evidence Section */}
          <div className="space-y-6">
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-gray-400">Evidencia Presentada</h3>
            
            {task.evidence.photoUrl ? (
              <div className="space-y-2">
                <p className="text-sm font-bold text-[#141414]">Fotografía</p>
                <div className="rounded-[24px] overflow-hidden border border-gray-100 shadow-sm aspect-video bg-gray-50">
                  <img src={task.evidence.photoUrl} alt="Evidencia" className="w-full h-full object-cover" />
                </div>
              </div>
            ) : (
              <div className="p-6 bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-center text-gray-400">
                No se incluyó fotografía
              </div>
            )}

            {task.evidence.note ? (
              <div className="space-y-2">
                <p className="text-sm font-bold text-[#141414]">Nota del empleado</p>
                <div className="p-6 bg-[#F5F5F0] rounded-[24px] border border-gray-100 italic text-gray-600">
                  "{task.evidence.note}"
                </div>
              </div>
            ) : (
              <div className="p-6 bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-center text-gray-400">
                No se incluyeron notas
              </div>
            )}

            {/* AI Analysis Section */}
            {task.evidence.photoUrl && (
              <div className="pt-4 border-t border-gray-100">
                <div className="bg-gradient-to-br from-[#F27D26]/5 to-orange-50 rounded-[24px] border border-[#F27D26]/10 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[#F27D26]">
                      <Sparkles size={18} />
                      <h4 className="text-sm font-bold uppercase tracking-wider">Asistente IA</h4>
                    </div>
                    {!aiAnalysis && !aiLoading && (
                      <Button 
                        onClick={analyzeWithAI} 
                        size="sm" 
                        variant="outline"
                        className="text-[#F27D26] border-[#F27D26]/20 hover:bg-[#F27D26]/5"
                      >
                        Analizar Evidencia
                      </Button>
                    )}
                  </div>

                  {aiLoading && (
                    <div className="flex items-center gap-3 text-gray-500 py-2">
                      <Loader2 className="animate-spin" size={18} />
                      <p className="text-sm font-medium italic">Analizando imagen y pasos...</p>
                    </div>
                  )}

                  {aiAnalysis && (
                    <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                      <div className="text-sm text-gray-700 leading-relaxed bg-white/50 p-4 rounded-xl border border-white/50">
                        {aiAnalysis}
                      </div>
                      <button 
                        onClick={analyzeWithAI}
                        className="text-[10px] font-bold uppercase tracking-widest text-[#F27D26] hover:underline"
                      >
                        Volver a analizar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Details & Actions */}
          <div className="space-y-8">
            <div className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-gray-400">Detalles de la Tarea</h3>
              <div className="bg-gray-50 rounded-2xl p-6 space-y-4">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Área</span>
                  <span className="font-bold text-[#141414]">{template.area}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Enviada el</span>
                  <span className="font-bold text-[#141414]">
                    {task.submittedAt ? format(task.submittedAt.toDate(), "d MMM, HH:mm", { locale: es }) : "N/A"}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Pasos completados</span>
                  <span className="font-bold text-[#141414]">{(task.evidence.completedSteps || []).length} / {(task.steps || template.steps).length}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <Button 
                onClick={() => handleReview("APPROVE")} 
                isLoading={actionLoading} 
                className="w-full py-4 bg-green-600 hover:bg-green-700"
              >
                <CheckCircle2 className="mr-2" size={20} /> APROBAR TAREA
              </Button>
              <Button 
                onClick={() => setShowRejectModal(true)} 
                variant="outline" 
                className="w-full py-4 text-red-600 border-red-200 hover:bg-red-50"
              >
                <XCircle className="mr-2" size={20} /> DEVOLVER PARA CORRECCIÓN
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
          <div className="bg-white w-full max-w-md rounded-[32px] p-8 space-y-6 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="text-center space-y-2">
              <h3 className="text-2xl font-bold text-[#141414]">Devolver Tarea</h3>
              <p className="text-sm text-gray-500">Explica al empleado qué debe corregir.</p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Motivo principal</label>
                <select 
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#F27D26]"
                >
                  <option value="">Selecciona un motivo...</option>
                  <option value="Limpieza incompleta">Limpieza incompleta</option>
                  <option value="Mala calidad de foto">Mala calidad de foto</option>
                  <option value="Área incorrecta">Área incorrecta</option>
                  <option value="Falta de insumos">Falta de insumos</option>
                  <option value="No cumple estándar">No cumple estándar</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Comentarios adicionales</label>
                <textarea 
                  value={rejectComment}
                  onChange={(e) => setRejectComment(e.target.value)}
                  placeholder="Instrucciones detalladas..."
                  className="w-full h-32 p-4 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#F27D26]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <Button 
                onClick={() => handleReview("REJECT")} 
                isLoading={actionLoading} 
                className="w-full py-4"
                disabled={!rejectReason}
              >
                CONFIRMAR DEVOLUCIÓN
              </Button>
              <Button 
                variant="ghost" 
                onClick={() => setShowRejectModal(false)}
                className="w-full"
              >
                Cancelar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
