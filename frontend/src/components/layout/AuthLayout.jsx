import { Link } from "react-router-dom";
import styles from "./AuthLayout.module.css";

export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className={styles.page}>
      <div className={styles.wrapper}>
        <Link to="/" className={styles.brand} style={{ textDecoration: "none" }}>
          <img src="/favicon.svg" alt="" width={28} height={28} />
          <span className={styles.brandName}>ForgeOps</span>
        </Link>

        <main className={styles.card}>
          <h1 className={styles.heading}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          <div className={styles.content}>{children}</div>
        </main>

        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>
  );
}
