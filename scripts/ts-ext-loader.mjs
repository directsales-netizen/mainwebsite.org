import { pathToFileURL } from 'node:url';
import path from 'node:path';

const SRC_ROOT = path.resolve(import.meta.dirname, '..', 'src');

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const mapped = pathToFileURL(path.join(SRC_ROOT, specifier.slice(2))).href;
    return resolve(mapped, context, nextResolve);
  }

  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    const isRelative = specifier.startsWith('./') || specifier.startsWith('../') || specifier.startsWith('file:');
    const hasExtension = /\.[a-zA-Z0-9]+$/.test(specifier);
    if (isRelative && !hasExtension) {
      return nextResolve(`${specifier}.ts`, context);
    }
    throw error;
  }
}
