// Lightweight runtime zod shim for ESP32 Flash < 88% (preserves schema metadata + zodResolver compatibility)
function makeSchema(kind: string, extra: Record<string, any> = {}): any {
  const s: any = {
    _def: { typeName: kind, ...extra },
    ...extra,
    parse: (v: any) => v,
    safeParse: (v: any) => ({ success: true, data: v }),
    parseAsync: async (v: any) => v,
    safeParseAsync: async (v: any) => ({ success: true, data: v }),
  };
  const chain = () => s;
  for (const m of [
    "optional", "nullable", "nullish", "passthrough", "strict", "strip",
    "partial", "required", "deepPartial", "default", "describe", "brand",
    "int", "finite", "positive", "nonnegative", "negative", "nonpositive",
    "gte", "lte", "gt", "lt", "min", "max", "length", "regex", "email",
    "url", "trim", "toLowerCase", "toUpperCase", "refine", "superRefine",
    "transform", "catch", "pipe", "readonly", "merge", "extend", "pick", "omit",
  ]) {
    s[m] = chain;
  }
  s.or = () => makeSchema("ZodUnion");
  s.and = () => makeSchema("ZodIntersection");
  s.array = () => makeSchema("ZodArray");
  s.isOptional = () => true;
  s.isNullable = () => true;
  return s;
}

export const z: any = {
  string: () => makeSchema("ZodString"),
  number: () => makeSchema("ZodNumber"),
  boolean: () => makeSchema("ZodBoolean"),
  void: () => makeSchema("ZodVoid"),
  any: () => makeSchema("ZodAny"),
  unknown: () => makeSchema("ZodUnknown"),
  never: () => makeSchema("ZodNever"),
  null: () => makeSchema("ZodNull"),
  undefined: () => makeSchema("ZodUndefined"),
  literal: (v: any) => makeSchema("ZodLiteral", { value: v }),
  instanceof: (cls: any) => makeSchema("ZodAny", { cls }),
  array: (el?: any) => makeSchema("ZodArray", { element: el }),
  tuple: (items?: any) => makeSchema("ZodTuple", { items }),
  record: (k?: any, v?: any) => makeSchema("ZodRecord", { keyType: k, valueType: v }),
  union: (opts?: any) => makeSchema("ZodUnion", { options: opts }),
  discriminatedUnion: (_d?: any, opts?: any) => makeSchema("ZodUnion", { options: opts }),
  object: (shape: Record<string, any> = {}) => makeSchema("ZodObject", { shape }),
  enum: (vals: readonly string[]) => {
    const Values: Record<string, string> = {};
    for (const v of vals || []) Values[v] = v;
    return makeSchema("ZodEnum", { options: vals, Values, Enum: Values });
  },
  nativeEnum: (e: Record<string, any>) => makeSchema("ZodNativeEnum", { enum: e, Values: e }),
  coerce: {
    string: () => makeSchema("ZodString"),
    number: () => makeSchema("ZodNumber"),
    boolean: () => makeSchema("ZodBoolean"),
  },
  ZodIssueCode: { custom: "custom" },
};
export type ZodType<T = any> = any;
export type ZodTypeAny = any;
export type infer<T = any> = any;
export default z;
