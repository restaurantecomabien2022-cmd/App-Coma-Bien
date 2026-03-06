import { format } from "date-fns";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../firebase";

/**
 * Returns a date key in YYYY-MM-DD format.
 */
export const getDateKey = (date: Date = new Date()): string => {
  return format(date, "yyyy-MM-dd");
};

/**
 * Formats a number as currency.
 */
export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

/**
 * Calculates the expected cash for a closure.
 */
export const calculateExpectedCash = (
  openingCash: number,
  sales: { cash: number },
  cashOut: { supplies: number; deliveries: number; other: number }
): number => {
  return openingCash + sales.cash - (cashOut.supplies + cashOut.deliveries + cashOut.other);
};

/**
 * Parses a YYYY-MM-DD string into a local Date object.
 */
export const parseLocalDate = (dateStr: string): Date => {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
};

/**
 * Uploads a receipt file to Firebase Storage and returns the URL.
 */
export const uploadReceipt = async (file: File, folder: string): Promise<string> => {
  const fileExtension = file.name.split('.').pop();
  const fileName = `${Date.now()}.${fileExtension}`;
  const storageRef = ref(storage, `evidence/finance/${folder}/${fileName}`);
  
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
};
