export const statuses = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];
export const priorities = ["LOW", "MEDIUM", "HIGH", "URGENT"];
export const roles = ["USER", "SUPPORT_AGENT", "ADMIN"];

export function label(value) {
  return value.toLowerCase().split("_").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ");
}

export const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function errorMessage(error, fallback) {
  const data = error.response?.data;
  return typeof data?.detail === "string" ? data.detail : fallback;
}
