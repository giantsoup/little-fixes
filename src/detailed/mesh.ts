import * as T from "three";

type Head = {
  name: string;
  origin: number[];
  span: number;
  bits: number;
  normals: number;
  uvs: number;
  vertices: number;
  indices: number;
};

/** Reads the models written by art/mesh.mjs. */
export async function unpack(res: Response) {
  const raw = await new Response(
    res.body!.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
  const bytes = new Uint8Array(raw),
    size = new DataView(raw).getUint32(0, true);
  const heads: Head[] = JSON.parse(
    new TextDecoder().decode(bytes.subarray(4, 4 + size)),
  );
  const low = bytes.subarray(4 + size),
    high = low.subarray(low.length / 2);
  let at = 0;
  const word = () => low[at] | (high[at++] << 8);
  return heads.map((h) => {
    const column = (scale: number) => {
      const out = new Uint16Array(h.vertices);
      let last = 0;
      for (let i = 0; i < h.vertices; i++) {
        const d = word();
        last += d & 1 ? -(d + 1) / 2 : d / 2;
        out[i] = last * scale;
      }
      return out;
    };
    const geo = new T.BufferGeometry();
    const weave = (columns: Uint16Array[]) => {
      const n = columns.length,
        out = new Uint16Array(h.vertices * n);
      columns.forEach((c, k) => {
        for (let i = 0; i < c.length; i++) out[i * n + k] = c[i];
      });
      return new T.BufferAttribute(out, n, true);
    };
    const full = 65535 / (2 ** h.bits - 1);
    geo.setAttribute(
      "position",
      weave([column(full), column(full), column(full)]),
    );
    if (h.normals) {
      const a = column(1),
        b = column(1),
        out = new Int16Array(h.vertices * 3);
      for (let i = 0; i < h.vertices; i++) {
        let x = (a[i] / 1023) * 2 - 1,
          y = (b[i] / 1023) * 2 - 1;
        const z = 1 - Math.abs(x) - Math.abs(y);
        if (z < 0)
          [x, y] = [
            (1 - Math.abs(y)) * (x < 0 ? -1 : 1),
            (1 - Math.abs(x)) * (y < 0 ? -1 : 1),
          ];
        const k = 32767 / Math.hypot(x, y, z);
        out[i * 3] = x * k;
        out[i * 3 + 1] = y * k;
        out[i * 3 + 2] = z * k;
      }
      geo.setAttribute("normal", new T.BufferAttribute(out, 3, true));
    }
    if (h.uvs)
      geo.setAttribute(
        "uv",
        weave([column(65535 / 8191), column(65535 / 8191)]),
      );
    const index = new Uint16Array(h.indices);
    let next = 0;
    for (let i = 0; i < index.length; i++) {
      index[i] = next - word();
      if (index[i] === next) next++;
    }
    geo.setIndex(new T.BufferAttribute(index, 1));
    return {
      name: h.name,
      geometry: geo,
      origin: new T.Vector3().fromArray(h.origin),
      scale: h.span,
    };
  });
}
