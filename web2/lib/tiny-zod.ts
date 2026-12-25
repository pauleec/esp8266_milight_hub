// Lightweight runtime zod shim to minimize ESP32 web2 bundle size
// Implements instanceof support for Zod* classes + unwrap/removeDefault/description metadata
function makeZodClass(typeName: string) {
  return class {
    static [Symbol.hasInstance](v: any): boolean {
      return Boolean(v && v._def && v._def.typeName === typeName);
    }
  };
}

export class ZodType {
  static [Symbol.hasInstance](v: any): boolean {
    return Boolean(v && v._def && typeof v._def.typeName === "string");
  }
}

export const ZodString = makeZodClass("ZodString");
export const ZodNumber = makeZodClass("ZodNumber");
export const ZodBoolean = makeZodClass("ZodBoolean");
export const ZodEnum = makeZodClass("ZodEnum");
export const ZodNativeEnum = makeZodClass("ZodNativeEnum");
export const ZodArray = makeZodClass("ZodArray");
export const ZodObject = makeZodClass("ZodObject");
export const ZodUnion = makeZodClass("ZodUnion");
export const ZodIntersection = makeZodClass("ZodIntersection");
export const ZodLiteral = makeZodClass("ZodLiteral");
export const ZodOptional = makeZodClass("ZodOptional");
export const ZodNullable = makeZodClass("ZodNullable");
export const ZodDefault = makeZodClass("ZodDefault");
export const ZodAny = makeZodClass("ZodAny");
export const ZodUnknown = makeZodClass("ZodUnknown");
export const ZodVoid = makeZodClass("ZodVoid");
export const ZodNull = makeZodClass("ZodNull");
export const ZodUndefined = makeZodClass("ZodUndefined");
export const ZodTuple = makeZodClass("ZodTuple");
export const ZodRecord = makeZodClass("ZodRecord");
export const ZodEffects = makeZodClass("ZodEffects");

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
    "nullish", "passthrough", "strict", "strip",
    "partial", "required", "deepPartial", "brand",
    "int", "finite", "positive", "nonnegative", "negative", "nonpositive",
    "gte", "lte", "gt", "lt", "min", "max", "length", "regex", "email",
    "url", "trim", "toLowerCase", "toUpperCase", "refine", "superRefine",
    "transform", "catch", "pipe", "readonly", "merge", "extend", "pick", "omit",
  ]) {
    s[m] = chain;
  }
  s.optional = () =>
    makeSchema("ZodOptional", {
      innerType: s,
      description: s.description,
      unwrap: () => s,
    });
  s.nullable = () =>
    makeSchema("ZodNullable", {
      innerType: s,
      description: s.description,
      unwrap: () => s,
    });
  s.default = (val: any) =>
    makeSchema("ZodDefault", {
      innerType: s,
      defaultValue: typeof val === "function" ? val : () => val,
      description: s.description,
      removeDefault: () => s,
    });
  s.describe = (text: string) =>
    makeSchema(kind, {
      ...extra,
      description: text,
      unwrap: s.unwrap,
      removeDefault: s.removeDefault,
      innerType: s.innerType,
      defaultValue: s.defaultValue,
    });
  s.or = (other?: any) => makeSchema("ZodUnion", { options: [s, other].filter(Boolean) });
  s.and = (other?: any) => makeSchema("ZodIntersection", { left: s, right: other });
  s.array = () => makeSchema("ZodArray", { element: s });
  s.unwrap = s.unwrap || (() => s);
  s.removeDefault = s.removeDefault || (() => s);
  s.isOptional = () => kind === "ZodOptional" || kind === "ZodDefault" || kind === "ZodAny" || kind === "ZodUnknown";
  s.isNullable = () => kind === "ZodNullable" || kind === "ZodAny" || kind === "ZodUnknown";
  return s;
}

export const z: any = {
  ZodType,
  ZodString,
  ZodNumber,
  ZodBoolean,
  ZodEnum,
  ZodNativeEnum,
  ZodArray,
  ZodObject,
  ZodUnion,
  ZodIntersection,
  ZodLiteral,
  ZodOptional,
  ZodNullable,
  ZodDefault,
  ZodAny,
  ZodUnknown,
  ZodVoid,
  ZodNull,
  ZodUndefined,
  ZodTuple,
  ZodRecord,
  ZodEffects,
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
  union: (opts?: any) => makeSchema("ZodUnion", { options: Array.isArray(opts) ? opts : [] }),
  discriminatedUnion: (_d?: any, opts?: any) => makeSchema("ZodUnion", { options: Array.isArray(opts) ? opts : [] }),
  object: (shape: Record<string, any> = {}) => makeSchema("ZodObject", { shape }),
  enum: (vals: readonly string[]) => {
    const Values: Record<string, string> = {};
    for (const v of vals || []) Values[v] = v;
    return makeSchema("ZodEnum", { options: Array.from(vals || []), Values, Enum: Values });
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
