import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    react({
      babel: {
        compact: true,
      },
    }),
    tailwindcss(),
  ],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      react: path.resolve(import.meta.dirname, './node_modules/react'),
      'react-dom': path.resolve(import.meta.dirname, './node_modules/react-dom'),
    },
  },
  build: {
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
              test: /[\\/]node_modules[\\/](@blazeapps[\\/]dsteem|buffer|long|bs58|bytebuffer|elliptic|bn\.js|browserify-|crypto-|secp256k1|create-hash|create-hmac|pbkdf2|ripemd160|sha\.js|cipher-base|evp_bytestokey)[\\/]/,
              priority: 35,
            },
            {
              name: 'vendor-genai',
              test: /[\\/]node_modules[\\/]@google[\\/]genai[\\/]/,
              priority: 35,
            },
            {
              name: 'vendor-motion',
              test: /[\\/]node_modules[\\/](motion|framer-motion)[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-icons',
              test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-markdown',
              test: /[\\/]node_modules[\\/](marked|dompurify|idiomorph|fflate|exifreader)[\\/]/,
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
              priority: 10,
            },
            {
              name: 'locales',
              test: /[\\/]src[\\/]locales[\\/]/,
              priority: 25,
            },
            {
              name: 'audio-presets',
              test: /[\\/]src[\\/]services[\\/]audio[\\/]/,
              priority: 25,
            },
            {
              name: 'app-services',
              test: /[\\/]src[\\/](services|utils)[\\/]/,
              priority: 20,
            },
            {
              name: 'app-chrome',
              test: /[\\/]src[\\/]components[\\/](header|sidebar)[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    strictPort: true,
  },
})
