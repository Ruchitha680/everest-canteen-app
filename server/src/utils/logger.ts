
function write(
  method: 'debug' | 'info' | 'warn' | 'error',
  args: unknown[],
): void {
  console[method](...args);
}

export const logger = {
  debug: (...args: unknown[]) => write('debug', args),
  info: (...args: unknown[]) => write('info', args),
  warn: (...args: unknown[]) => write('warn', args),
  error: (...args: unknown[]) => write('error', args),
};
