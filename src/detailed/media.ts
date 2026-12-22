const versions: Record<string, [id: string, size: number]> = JSON.parse(
  document.getElementById("lf-media")?.textContent ?? "{}",
);
export function media(name: string) {
  const folder = versions[name] ? versions[name][0] + "/" : "";
  return import.meta.env.BASE_URL + "detailed/" + folder + name;
}
/** Bytes in a file. Unknown during development. */
export const sizeOf = (name: string) => versions[name]?.[1] ?? 0;
