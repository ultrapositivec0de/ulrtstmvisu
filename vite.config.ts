import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import fs from 'fs'

function createBundleAnalyzePlugin(): Plugin {
  return {
    name: 'bundle-analyze-report',
    apply: 'build',
    generateBundle(_options, bundle) {
      const report: Record<string, {
        fileName: string
        rawBytes: number
        moduleCount: number
        topModules: Array<{ id: string; renderedBytes: number }>
      }> = {}

      for (const item of Object.values(bundle)) {
        if (item.type !== 'chunk') continue
        const modules = Object.entries(item.modules)
          .map(([id, info]) => ({
            id: id.replace(process.cwd(), '').replace(/^[\\/]/, ''),
            renderedBytes: info.renderedLength,
          }))
          .sort((a, b) => b.renderedBytes - a.renderedBytes)

        report[item.name] = {
          fileName: item.fileName,
          rawBytes: Buffer.byteLength(item.code, 'utf8'),
          moduleCount: modules.length,
          topModules: modules.slice(0, 20),
        }
      }

      const outDir = path.resolve(import.meta.dirname, './fix_test_patcn/roadmap_v6_bundle_pwa_and_props')
      fs.mkdirSync(outDir, { recursive: true })
      fs.writeFileSync(
        path.join(outDir, 'bundle_modules_report.json'),
        JSON.stringify(report, null, 2),
        'utf8',
      )
    },
  }
}

function createSwPrecachePlugin(): Plugin {
  return {
    name: 'sw-precache-manifest',
    apply: 'build',
    closeBundle() {
      const rootDir = import.meta.dirname
      const distDir = path.resolve(rootDir, 'dist')
      if (!fs.existsSync(distDir)) return

      const pkgPath = path.resolve(rootDir, 'package.json')
      const version = fs.existsSync(pkgPath)
        ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version || '0.0.0'
        : '0.0.0'

      const shellCandidates = [
        'index.html',
        'manifest.json',
        'favicon.png',
        'icon-192.png',
        'icon-512.png',
        'apple-touch-icon.png',
        'icon.svg',
      ]
      const shell = ['./']
      for (const file of shellCandidates) {
        if (fs.existsSync(path.join(distDir, file))) {
          shell.push(`./${file}`)
        }
      }

      const indexHtmlPath = path.join(distDir, 'index.html')
      const htmlPreloads = new Set<string>()
      if (fs.existsSync(indexHtmlPath)) {
        const html = fs.readFileSync(indexHtmlPath, 'utf8')
        const attrRegex = /(?:src|href)=["'](\.\/assets\/[^"']+)["']/g
        let match: RegExpExecArray | null
        while ((match = attrRegex.exec(html)) !== null) {
          htmlPreloads.add(match[1])
        }
      }

      const assetsDir = path.join(distDir, 'assets')
      const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : []

      const EXCLUDED_CORE_REGEX =
        /^(vendor-tauri|Reader|HiddenWalletModal|vendor-exif|AudioPresetsModal|presets-|AboutModal|changelog|opendyslexic|atkinson-hyperlegible|lexend)/i
      const LOCALE_REGEX = /^locale-(uk|en|es|ko)-.*\.js$/i
      const CORE_FONT_REGEX = /^(inter|jetbrains-mono)-.*\.woff2$/i
      const OFFLINE_EDITOR_REGEX =
        /^(modals-editor-core|modals-utility|vendor-fflate|VideoEmbedModal|SettingsModal|SettingsGalleryAndVaultTabs|SettingsKeysAndPwaTabs|editorWorker)-.*\.js$/i
      const CORE_ASSET_REGEX =
        /^(index|rolldown-runtime|vendor-react|vendor-markdown|vendor-icons|vendor-motion|vendor-misc|vendor-fflate|app-chrome|app-shared|editorWorker|modals-editor-core|modals-utility|VideoEmbedModal|SettingsModal|SettingsGalleryAndVaultTabs|SettingsKeysAndPwaTabs)-.*\.(js|css)$/i

      const coreSet = new Set<string>([...shell, ...htmlPreloads])
      const fontsSet = new Set<string>()
      const offlineEditorSet = new Set<string>()
      const locales: Record<string, string[]> = { uk: [], en: [], es: [], ko: [] }

      for (const file of assetFiles) {
        const rel = `./assets/${file}`
        const localeMatch = LOCALE_REGEX.exec(file)
        if (localeMatch) {
          const code = localeMatch[1].toLowerCase()
          locales[code]?.push(rel)
          continue
        }
        if (CORE_FONT_REGEX.test(file)) {
          fontsSet.add(rel)
          continue
        }
        if (EXCLUDED_CORE_REGEX.test(file)) {
          continue
        }
        if (OFFLINE_EDITOR_REGEX.test(file)) {
          offlineEditorSet.add(rel)
          coreSet.add(rel)
          continue
        }
        if (CORE_ASSET_REGEX.test(file)) {
          coreSet.add(rel)
        }
      }

      const manifest = {
        version,
        generatedAt: new Date().toISOString(),
        core: Array.from(coreSet).sort(),
        fonts: Array.from(fontsSet).sort(),
        offlineEditor: Array.from(offlineEditorSet).sort(),
        locales,
      }

      fs.writeFileSync(
        path.join(distDir, 'precache-manifest.json'),
        JSON.stringify(manifest, null, 2),
        'utf8',
      )
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ command }) => {
  if (command === 'build' && process.env.NODE_ENV !== 'production') {
    process.env.NODE_ENV = 'production'
  }

  return {
  base: './',
  plugins: [
    react({
      babel: {
        compact: true,
      },
    }),
    tailwindcss(),
    createSwPrecachePlugin(),
    ...(process.env.ANALYZE === 'true' ? [createBundleAnalyzePlugin()] : []),
  ],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      react: path.resolve(import.meta.dirname, './node_modules/react'),
      'react-dom': path.resolve(import.meta.dirname, './node_modules/react-dom'),
    },
  },
  build: {
    minify: 'oxc',
    cssMinify: 'lightningcss',
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 40,
            },
            {
              name: 'vendor-steem',
              test: /[\\/]node_modules[\\/](@blazeapps[\\/]dsteem|buffer|base64-js|ieee754|long|bs58|bytebuffer|elliptic|bn\.js|browserify-|crypto-|secp256k1|create-hash|create-hmac|pbkdf2|ripemd160|sha\.js|cipher-base|evp_bytestokey)[\\/]/,
              priority: 35,
            },
            {
              name: 'vendor-motion',
              test: /[\\/]node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/,
              priority: 30,
              includeDependenciesRecursively: false,
            },
            {
              name: 'vendor-icons',
              test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-exif',
              test: /[\\/]node_modules[\\/]exifreader[\\/]/,
              priority: 35,
            },
            {
              name: 'vendor-fflate',
              test: /[\\/]node_modules[\\/]fflate[\\/]/,
              priority: 35,
            },
            {
              name: 'vendor-markdown',
              test: /[\\/]node_modules[\\/](marked|dompurify|idiomorph)[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-tauri',
              test: /[\\/]node_modules[\\/]@tauri-apps[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-misc',
              test: /[\\/]node_modules[\\/]/,
              priority: 25,
              includeDependenciesRecursively: false,
            },
            {
              name: 'locale-uk',
              test: /[\\/]src[\\/]locales[\\/]uk\.ts$/,
              priority: 30,
            },
            {
              name: 'locale-en',
              test: /[\\/]src[\\/]locales[\\/]en\.ts$/,
              priority: 30,
            },
            {
              name: 'locale-es',
              test: /[\\/]src[\\/]locales[\\/]es\.ts$/,
              priority: 30,
            },
            {
              name: 'locale-ko',
              test: /[\\/]src[\\/]locales[\\/]ko\.ts$/,
              priority: 30,
            },
            {
              name: 'modals-editor-core',
              test: /[\\/]src[\\/]components[\\/]modals[\\/](DraftsModal|TemplatesModal|QueueModal|TagGroupsModal|TagPresetsModal|MentionsModal|SplitPostModal|TableImportModal|VideoEmbedModal)\.tsx$/,
              priority: 28,
              includeDependenciesRecursively: false,
            },
            {
              name: 'modals-utility',
              test: /[\\/]src[\\/]components[\\/]modals[\\/](QuickStyleMenu|AboutModal|PwaInstructionsModal|UnlockPinModal)\.tsx$/,
              priority: 28,
              includeDependenciesRecursively: false,
            },
            {
              name: 'app-chrome',
              test: /[\\/]src[\\/]components[\\/](header|sidebar)[\\/]/,
              priority: 20,
              includeDependenciesRecursively: false,
            },
            {
              name: 'app-shared',
              test: /[\\/]src[\\/](?!data[\\/]changelog\.ts$|services[\\/]audio[\\/]presets(?:[\\/]|\.ts$)|services[\\/]backup[\\/]|services[\\/]security[\\/]activeVaultService\.ts$|services[\\/]steem[\\/]activeWalletService\.ts$|services[\\/]steem[\\/]accountKeygenService\.ts$|components[\\/](Reader\.tsx|reader[\\/]|modals[\\/]|docReader[\\/]|wallet[\\/]))/,
              minShareCount: 2,
              priority: 10,
              includeDependenciesRecursively: false,
            },
          ],
        },
      },
    },
  },
  optimizeDeps: {
    entries: ['index.html'],
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    strictPort: true,
    watch: {
      ignored: [
        '**/neutralino-build/**',
        '**/dev-neu/**',
        '**/src-tauri/**',
        '**/fix_test_patcn/**',
      ],
    },
  },
  }
})
