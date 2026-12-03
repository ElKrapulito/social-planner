import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const IMPORT_PATTERN = /\bfrom\s+['"]([^'"]+)['"]/g;

interface SourceFile {
  absolutePath: string;
  relativePath: string;
  layer: 'domain' | 'application' | 'infrastructure' | 'adapters' | 'other';
  imports: string[];
}

function walk(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function layerOf(relativePath: string): SourceFile['layer'] {
  const parts = relativePath.split(sep);
  const layer = parts.find((part) =>
    ['domain', 'application', 'infrastructure', 'adapters'].includes(part),
  );
  return (layer as SourceFile['layer']) ?? 'other';
}

function importsOf(source: string): string[] {
  return [...source.matchAll(IMPORT_PATTERN)].map((match) => match[1]);
}

function isInfrastructureImport(path: string): boolean {
  return /(^|\/)infrastructure(\/|$)/.test(path);
}

function isHttpAdapterImport(path: string): boolean {
  return /(^|\/)adapters(\/|$)/.test(path);
}

function isApplicationImport(path: string): boolean {
  return /(^|\/)application(\/|$)/.test(path);
}

const files: SourceFile[] = walk(SRC)
  .filter((path) => path.endsWith('.ts') && !path.endsWith('.spec.ts'))
  .map((absolutePath) => {
    const relativePath = relative(SRC, absolutePath);
    return {
      absolutePath,
      relativePath,
      layer: layerOf(relativePath),
      imports: importsOf(readFileSync(absolutePath, 'utf8')),
    };
  });

describe('architecture dependency direction', () => {
  it('keeps domain framework-free and independent of adapters/infrastructure', () => {
    const violations = files
      .filter((file) => file.layer === 'domain')
      .flatMap((file) =>
        file.imports
          .filter(
            (path) =>
              path.startsWith('@nestjs/') ||
              path === 'mongoose' ||
              path.startsWith('mongoose/') ||
              path === 'express' ||
              path.startsWith('express/') ||
              isInfrastructureImport(path) ||
              isHttpAdapterImport(path) ||
              isApplicationImport(path),
          )
          .map((path) => `${file.relativePath} -> ${path}`),
      );

    expect(violations).toEqual([]);
  });

  it('keeps application independent of HTTP adapters and infrastructure', () => {
    const violations = files
      .filter((file) => file.layer === 'application')
      .flatMap((file) =>
        file.imports
          .filter(
            (path) =>
              isHttpAdapterImport(path) ||
              isInfrastructureImport(path) ||
              path === 'mongoose' ||
              path.startsWith('mongoose/') ||
              path.startsWith('@nestjs/mongoose') ||
              path === 'express' ||
              path.startsWith('express/') ||
              path.startsWith('@nestjs/platform-express') ||
              path.startsWith('@nestjs/swagger') ||
              path === '@nestjs/schedule' ||
              path.startsWith('@nestjs/schedule/'),
          )
          .map((path) => `${file.relativePath} -> ${path}`),
      );

    expect(violations).toEqual([]);
  });

  it('keeps scheduling outside the application layer', () => {
    const scheduler = files.find(
      (file) =>
        file.relativePath.endsWith('post.scheduler.ts') &&
        file.layer !== 'infrastructure',
    );
    expect(scheduler).toBeUndefined();
    expect(
      files.some(
        (file) =>
          file.relativePath ===
          [
            'modules',
            'posts',
            'infrastructure',
            'scheduling',
            'post.scheduler.ts',
          ].join(sep),
      ),
    ).toBe(true);
  });
});
