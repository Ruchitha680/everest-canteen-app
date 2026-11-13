import { format } from 'node:util';

function write(stream, message, args) {
  stream.write(`${format(message, ...args)}\n`);
}

export function logInfo(message, ...args) {
  write(process.stdout, message, args);
}

export function logWarn(message, ...args) {
  write(process.stderr, message, args);
}

export function logError(message, ...args) {
  write(process.stderr, message, args);
}
