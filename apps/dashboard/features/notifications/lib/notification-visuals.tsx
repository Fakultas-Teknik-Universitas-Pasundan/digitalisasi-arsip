import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
} from "lucide-react";
import type { NotificationType } from "../services/notifications.service";

export const NOTIFICATION_LABELS: Record<NotificationType, string> = {
  info: "Info",
  success: "Sukses",
  warning: "Peringatan",
  danger: "Bahaya",
};

export const NOTIFICATION_BADGE_CLASSES: Record<NotificationType, string> = {
  info: "bg-blue-100 text-blue-700 border-blue-200",
  success: "bg-emerald-100 text-emerald-700 border-emerald-200",
  warning: "bg-amber-100 text-amber-700 border-amber-200",
  danger: "bg-rose-100 text-rose-700 border-rose-200",
};

export const NotificationIcon = ({
  type,
  className = "w-4 h-4",
}: {
  type: NotificationType;
  className?: string;
}) => {
  if (type === "danger") {
    return <AlertTriangle className={`${className} text-rose-500`} />;
  }

  if (type === "warning") {
    return <AlertCircle className={`${className} text-amber-500`} />;
  }

  if (type === "success") {
    return <CheckCircle2 className={`${className} text-emerald-500`} />;
  }

  return <Info className={`${className} text-blue-500`} />;
};
