import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { transform } from 'lightningcss'
import { defineConfig } from 'tsdown'

/** Loader id of this bundle; it must equal the package name. */
const manifest = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { name: string }
const PACKAGE_ID = manifest.name
const CSS_PREFIX = '\0workspace-context-digest-css:'
const CSS_SUFFIX = '.mjs'
const STYLE_RUNTIME = resolve('src/client/style-lifecycle.ts')

/**
 * Compile CSS Modules with Lightning CSS and inline them into the client
 * bundle. The generated module registers the stylesheet once and exports the
 * hashed class names, mirroring the shipped DSH client preset.
 */
function inlineCssModules() {
  const files = new Map<string, string>()
  return {
    name: 'workspace-context-digest-css-modules',
    resolveId(source: string, importer: string | undefined) {
      if (!source.endsWith('.module.css') || importer === undefined) return null
      const id = `${CSS_PREFIX}${basename(source)}${CSS_SUFFIX}`
      files.set(id, resolve(dirname(importer), source))
      return id
    },
    async load(id: string) {
      if (!id.startsWith(CSS_PREFIX)) return null
      const file = files.get(id)
      if (file === undefined) return null
      const { code, exports } = transform({
        filename: file,
        code: await readFile(file),
        cssModules: { pattern: 'wcd_[local]_[hash]' },
        minify: true,
      })
      const classes = Object.fromEntries(
        Object.entries(exports ?? {}).map(([key, value]) => [key, value.name]),
      )
      return [
        `import { upsertDigestStyle } from ${JSON.stringify(STYLE_RUNTIME)};`,
        `const css = ${JSON.stringify(code.toString())};`,
        'if (typeof document !== "undefined") upsertDigestStyle(css);',
        `export default ${JSON.stringify(classes)};`,
      ].join('\n')
    },
  }
}

export default defineConfig([
  {
    name: 'workspace-context-digest',
    entry: { index: 'src/host/index.ts' },
    outDir: 'lib',
    format: 'esm',
    platform: 'node',
    target: 'es2024',
    dts: true,
    fixedExtension: false,
    clean: true,
  },
  {
    name: 'workspace-context-digest/client',
    entry: { client: 'src/client/index.tsx' },
    outDir: 'lib',
    format: 'cjs',
    platform: 'neutral',
    inputOptions: { platform: 'browser' },
    target: 'es2022',
    dts: false,
    fixedExtension: false,
    clean: false,
    deps: {
      neverBundle: ['react', 'react/jsx-runtime'],
      onlyBundle: false,
    },
    outputOptions: {
      entryFileNames: 'client.js',
      banner: `window.__ModuleLoader__.load({ id: ${JSON.stringify(PACKAGE_ID)}, factory: (require) => {`,
      footer: 'return module.exports; } });',
      intro: 'var module = { exports: {} }; var exports = module.exports;',
    },
    plugins: [inlineCssModules()],
  },
])
