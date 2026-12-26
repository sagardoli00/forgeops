import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
} from "lucide-react";
import styles from "./Alert.module.css";

const ICONS = {
  error: AlertCircle,
  warning: AlertTriangle,
  success: CheckCircle2,
  info: Info,
};

export function Alert({
  variant = "info",
  title,
  message,
  children,
  className = "",
}) {
  const Icon = ICONS[variant] || Info;
  const role = variant === "error" || variant === "warning" ? "alert" : "status";

  return (
    <div
      role={role}
      className={`${styles.alert} ${styles[variant]} ${className}`}
    >
      <Icon size={18} className={styles.icon} aria-hidden="true" />
      <div className={styles.content}>
        {title && <div className={styles.title}>{title}</div>}
        {message && <div className={styles.message}>{message}</div>}
        {children && <div className={styles.actions}>{children}</div>}
      </div>
    </div>
  );
}
