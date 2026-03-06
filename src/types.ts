import { Timestamp } from "firebase/firestore";

export type UserRole = "ADMIN" | "MANAGER" | "EMPLOYEE";

export type TaskStatus = "PENDIENTE" | "EN_PROCESO" | "EN_REVISION" | "APROBADA" | "DEVUELTA";

export type EvidenceType = "NONE" | "FOTO" | "NOTA" | "AMBAS";

export type Area = "Cocina" | "Caja" | "Salón" | "Área de Lavado" | "Administración";

export type Priority = "ALTA" | "MEDIA" | "BAJA";

export interface UserProfile {
  uid: string;
  role: UserRole;
  displayName?: string;
  area?: Area;
  photoUrl?: string;
  email: string;
}

export interface TaskStep {
  order: number;
  title: string;
  description: string;
}

export interface TaskTemplate {
  id: string;
  title: string;
  description: string;
  area: Area;
  priorityDefault?: Priority;
  evidenceType: EvidenceType;
  steps: TaskStep[];
  sopId?: string;
}

export interface TaskInstance {
  id: string;
  templateId: string;
  assignedTo: string;
  assignedBy?: string;
  status: TaskStatus;
  priority: Priority;
  dueDate?: Timestamp;
  evidence: {
    photoUrl: string | null;
    note: string | null;
    completedSteps?: number[];
  };
  submittedAt?: Timestamp;
  approvedAt?: Timestamp;
  rejectedReason?: string | null;
  rejectedComment?: string | null;
  steps?: TaskStep[];
  // Denormalized for easy display
  templateTitle?: string;
  templateArea?: Area;
}

export interface Notification {
  id: string;
  userId: string;
  type: "TASK_APPROVED" | "TASK_REJECTED" | "TASK_IN_REVIEW";
  message: string;
  read: boolean;
  createdAt: Timestamp;
  taskInstanceId?: string;
}

// --- Finance Types ---

export type CashClosureStatus = "BORRADOR" | "CERRADO" | "APROBADO";
export type ExpenseStatus = "PENDIENTE" | "APROBADO" | "RECHAZADO";
export type PaymentMethod = "EFECTIVO" | "DAVIPLATA" | "NEQUI";

export interface AccountBalance {
  id: string; // Account name (EFECTIVO, NEQUI, DAVIPLATA)
  initialBalance: number;
  updatedAt: Timestamp;
}

export interface CashClosure {
  id: string;
  dateKey: string; // YYYY-MM-DD
  period: "DIA" | "TURNO";
  shift: "AM" | "PM" | null;
  openingCash: number;
  sales: {
    cash: number;
    daviplata: number;
    nequi: number;
  };
  cashOut: {
    supplies: number;
    deliveries: number;
    other: number;
  };
  expectedCash: number;
  countedCash: number;
  difference: number;
  notes: string;
  evidence: {
    photoUrl: string | null;
  };
  status: CashClosureStatus;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Expense {
  id: string;
  dateKey: string; // YYYY-MM-DD
  date: Timestamp;
  categoryId: string;
  categoryName: string;
  vendor: string;
  amount: number;
  paymentMethod: PaymentMethod;
  receiptUrl: string | null;
  notes: string;
  status: ExpenseStatus;
  source?: {
    type: "PAYROLL_ENTRY";
    entryId: string;
    periodId: string;
  };
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AccountPayable {
  id: string;
  vendor: string;
  amount: number;
  dueDate: Timestamp;
  status: "PENDIENTE" | "PAGADO";
  paymentMethod: string | null;
  paidAt: Timestamp | null;
  receiptUrl: string | null;
  notes: string;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface FinanceCategory {
  id: string;
  name: string;
  type: "EXPENSE" | "INCOME";
}

// --- Payroll Types ---

export type PayrollPeriodType = "SEMANAL" | "QUINCENAL" | "MENSUAL";
export type PayrollStatus = "BORRADOR" | "CERRADO";
export type PayrollEntryStatus = "PENDIENTE" | "PAGADO";

export interface PayrollPeriod {
  id: string;
  periodType: PayrollPeriodType;
  startDate: Timestamp;
  endDate: Timestamp;
  status: PayrollStatus;
  notes: string;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PayrollEntry {
  id: string;
  periodId: string;
  employeeUid: string;
  employeeName: string;
  basePay: number;
  bonuses: number;
  deductions: number;
  netPay: number;
  status: PayrollEntryStatus;
  paidAt: Timestamp | null;
  paymentMethod: PaymentMethod | "OTRO" | null;
  notes: string;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface EmployeeDebt {
  id: string;
  employeeUid: string;
  employeeName: string;
  type: "PRESTAMO" | "DEUDA";
  reason: string;
  principal: number;
  balance: number;
  status: "ACTIVA" | "SALDADA" | "ANULADA";
  startDate: Timestamp;
  dueDate: Timestamp | null;
  notes: string;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface DebtPayment {
  id: string;
  debtId: string;
  employeeUid: string;
  amount: number;
  date: Timestamp;
  method: PaymentMethod | "DESCUENTO_NOMINA" | "OTRO";
  periodId: string | null;
  notes: string;
  createdBy: string;
  createdAt: Timestamp;
}

// --- BPM Types ---

export type BPMType = "RESIDUOS" | "TEMP_NEVERAS" | "CHECKLIST_LIMPIEZA" | "INSPECCION" | "TEMP_COMIDA";
export type BPMStatus = "OK" | "CON_HALLAZGOS" | "CRITICO";

export interface BPMTemplate {
  id: string;
  name: string;
  type: BPMType;
  active: boolean;
  allowedRoles: UserRole[];
  restaurantId: string;
  createdBy: string;
  createdAt: Timestamp;
}

export interface BPMRecord {
  id: string;
  templateId: string;
  type: BPMType;
  date: string; // YYYY-MM-DD
  payload: any; // Specific to each type
  status: BPMStatus;
  createdBy: string;
  createdAt: Timestamp;
  restaurantId: string;
  creatorName?: string;
}

export interface BPMFinding {
  id: string;
  recordId: string;
  severity: "LEVE" | "GRAVE";
  description: string;
  action: string;
  responsibleUid?: string;
  dueDate?: Timestamp;
  closed: boolean;
  restaurantId: string;
  createdBy: string;
  createdAt: Timestamp;
}
