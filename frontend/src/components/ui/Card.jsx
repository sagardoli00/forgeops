import styles from "./Card.module.css";

export function Card({ children, className = "" }) {
  return <section className={`${styles.card} ${className}`}>{children}</section>;
}

export function CardHeader({ title, description, actions }) {
  return (
    <div className={styles.header}>
      <div>
        {title && <h2 className={styles.title}>{title}</h2>}
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {actions && <div>{actions}</div>}
    </div>
  );
}

export function CardBody({ children, className = "" }) {
  return <div className={`${styles.body} ${className}`}>{children}</div>;
}
