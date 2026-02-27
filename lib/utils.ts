export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function formatIST(date: string | number | Date) {
  const d = new Date(date);
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatRelativeMinutes(minutes: number) {
  if (minutes <= 0) return "now";
  if (minutes === 1) return "1 min";
  return `${minutes} mins`;
}

