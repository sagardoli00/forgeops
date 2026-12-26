import styles from "./Avatar.module.css";

function getInitials(name, email) {
  const source = (name || email || "?").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function Avatar({ src, name, email, size = "md" }) {
  const initials = getInitials(name, email);

  return (
    <span className={`${styles.avatar} ${styles[size]}`} aria-hidden={!src}>
      {src ? <img src={src} alt={name ? `${name} avatar` : "User avatar"} /> : initials}
    </span>
  );
}
