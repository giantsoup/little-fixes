const versions: Record<string, string> = JSON.parse(
  document.getElementById("lf-media")?.textContent ?? "{}",
);
export function media(name: string) {
  const folder = versions[name] ? versions[name] + "/" : "";
  return import.meta.env.BASE_URL + "detailed/" + folder + name;
}
