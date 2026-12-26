/** The field names of each kind of object, and the data with only the values. */
interface Compact {
  shapes: string[][];
  data: unknown;
}

/**
 * JSON that writes the field names of similar objects only once. A list becomes `[0, ...items]`
 * and an object `[number of its shape, ...values]`, counted from 1.
 */
export const toCompactJson = (value: unknown): string => {
  const shapes: string[][] = [];
  const numbers = new Map<string, number>();
  const pack = (v: unknown): unknown => {
    if (Array.isArray(v)) return [0, ...v.map(pack)];
    if (v === null || typeof v !== 'object') return v;
    const fields = Object.entries(v).filter(([, x]) => x !== undefined);
    const names = fields.map(([name]) => name);
    const key = JSON.stringify(names);
    let number = numbers.get(key);
    if (!number) {
      number = shapes.push(names);
      numbers.set(key, number);
    }
    return [number, ...fields.map(([, x]) => pack(x))];
  };
  const data = pack(value);
  return JSON.stringify({ shapes, data } satisfies Compact);
};

/** Also reads plain JSON, which earlier versions of the demo saved. */
export const fromCompactJson = (text: string): unknown => {
  const saved = JSON.parse(text);
  if (!saved?.shapes) return saved;
  const { shapes, data } = saved as Compact;
  const unpack = (v: unknown): unknown => {
    if (!Array.isArray(v)) return v;
    const [number, ...values] = v as [number, ...unknown[]];
    if (number === 0) return values.map(unpack);
    return Object.fromEntries(shapes[number - 1].map((name, i) => [name, unpack(values[i])]));
  };
  return unpack(data);
};
