/**
 * Runtime lookup for EXPO_PUBLIC_* variables.
 *
 * babel-preset-expo inlines dotted AND statically-computable
 * `process.env.EXPO_PUBLIC_*` reads at bundle time. Reading through a
 * variable key keeps the lookup live so jest suites and dev-server
 * overrides can set values at runtime.
 */
export function readEnvString(key: string): string | undefined {
  const value = typeof process !== 'undefined' ? process.env?.[key] : undefined;
  return typeof value === 'string' ? value : undefined;
}
