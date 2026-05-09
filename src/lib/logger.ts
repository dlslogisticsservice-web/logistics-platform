/**
 * Simple structured logger for production-grade logging.
 * In a real environment, this might transport to Datadog, AWS CloudWatch, etc.
 */
function safeSerialize(payload: Record<string, unknown>) {
  try {
    return JSON.stringify(payload);
  } catch {
    const fallback: Record<string, unknown> = {};
    Object.keys(payload).forEach((key) => {
      const value = payload[key];
      if (
        value === null ||
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean'
      ) {
        fallback[key] = value;
        return;
      }

      fallback[key] = '[unserializable]';
    });

    return JSON.stringify(fallback);
  }
}

function write(level: 'INFO' | 'WARN' | 'ERROR', message: string, context?: Record<string, unknown>) {
  const payload = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...(context || {}),
  };

  const line = safeSerialize(payload);
  if (level === 'ERROR') {
    console.error(line);
    return;
  }

  if (level === 'WARN') {
    console.warn(line);
    return;
  }

  console.info(line);
}

export const logger = {
  info: (message: string, context?: Record<string, unknown>) => {
    write('INFO', message, context);
  },
  warn: (message: string, context?: Record<string, unknown>) => {
    write('WARN', message, context);
  },
  error: (message: string, context?: Record<string, unknown>) => {
    write('ERROR', message, context);
  },
};
