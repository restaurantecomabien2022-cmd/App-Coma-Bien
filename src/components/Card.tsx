import React from "react";
import { cn } from "../utils/cn";
import { motion, HTMLMotionProps } from "motion/react";

interface CardProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
  className?: string;
  hoverable?: boolean;
}

export const Card: React.FC<CardProps> = ({ 
  children, 
  className, 
  hoverable = false,
  ...props 
}) => {
  return (
    <motion.div
      whileHover={hoverable ? { y: -4, shadow: "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)" } : undefined}
      className={cn(
        "bg-white border border-slate-100 rounded-[32px] p-6 shadow-sm transition-all duration-300",
        hoverable && "hover:border-slate-200",
        className
      )}
      {...props}
    >
      {children}
    </motion.div>
  );
};
