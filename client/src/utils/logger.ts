function write(method: 'info' | 'warn' | 'error', args: unknown[]): void {
  if (!__DEV__ && method === 'info') {
    return;
  }
  console[method](...args);
}

export const logger = {
  info: (...args: unknown[]) => write('info', args),
  warn: (...args: unknown[]) => write('warn', args),
  error: (...args: unknown[]) => write('error', args),
};
