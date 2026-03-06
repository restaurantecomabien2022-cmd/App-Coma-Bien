import React, { useState, useEffect } from "react";
import { collection, query, where, onSnapshot, updateDoc, doc, orderBy } from "firebase/firestore";
import { db, auth } from "../firebase";
import { Notification } from "../types";
import { Bell, CheckCircle2, AlertCircle, Clock, Check, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Link } from "react-router-dom";
import { cn } from "../utils/cn";

export const NotificationsPage: React.FC = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, "notifications"),
      where("userId", "==", auth.currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Notification));
      setNotifications(list.sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis()));
      setLoading(false);
    }, (error) => {
      console.error("Error fetching notifications:", error);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const markAsRead = async (id: string) => {
    await updateDoc(doc(db, "notifications", id), { read: true });
  };

  const markAllAsRead = async () => {
    const unread = notifications.filter(n => !n.read);
    for (const n of unread) {
      await markAsRead(n.id);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "TASK_APPROVED": return <CheckCircle2 className="text-green-500" />;
      case "TASK_REJECTED": return <AlertCircle className="text-red-500" />;
      case "TASK_IN_REVIEW": return <Clock className="text-yellow-500" />;
      default: return <Bell className="text-gray-400" />;
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[#141414]">Notificaciones</h1>
          <p className="text-gray-500">Mantente al tanto de tus tareas</p>
        </div>
        {notifications.some(n => !n.read) && (
          <button 
            onClick={markAllAsRead}
            className="text-sm font-bold text-[#F27D26] hover:underline flex items-center gap-2"
          >
            <Check size={16} /> Marcar todas como leídas
          </button>
        )}
      </header>

      {loading ? (
        <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F27D26]"></div></div>
      ) : notifications.length === 0 ? (
        <div className="bg-white rounded-[32px] p-12 text-center border border-dashed border-gray-200">
          <div className="text-4xl mb-4">🔔</div>
          <h3 className="text-lg font-bold text-[#141414]">Sin notificaciones</h3>
          <p className="text-gray-500">Te avisaremos cuando haya novedades.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div 
              key={n.id}
              className={cn(
                "bg-white p-6 rounded-[24px] border transition-all flex items-start gap-4",
                n.read ? "border-gray-100 opacity-75" : "border-[#F27D26]/20 shadow-sm"
              )}
            >
              <div className="p-3 rounded-xl bg-gray-50 shrink-0">
                {getIcon(n.type)}
              </div>
              
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between">
                  <p className={cn("text-sm font-bold", n.read ? "text-gray-500" : "text-[#141414]")}>
                    {n.message}
                  </p>
                  {!n.read && <div className="w-2 h-2 rounded-full bg-[#F27D26]"></div>}
                </div>
                <p className="text-xs text-gray-400 font-medium">
                  {format(n.createdAt.toDate(), "d MMM, HH:mm", { locale: es })}
                </p>
                
                {n.taskInstanceId && (
                  <div className="pt-3">
                    <Link 
                      to={auth.currentUser?.uid === n.userId ? `/tasks/${n.taskInstanceId}` : `/admin/review/${n.taskInstanceId}`}
                      onClick={() => markAsRead(n.id)}
                      className="text-xs font-bold text-[#F27D26] hover:underline"
                    >
                      Ver detalle de la tarea →
                    </Link>
                  </div>
                )}
              </div>

              {!n.read && (
                <button 
                  onClick={() => markAsRead(n.id)}
                  className="p-2 text-gray-300 hover:text-gray-500"
                  title="Marcar como leída"
                >
                  <Check size={18} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
