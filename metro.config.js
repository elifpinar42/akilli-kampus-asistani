const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

/**
 * expo-sqlite'in web sürümü WebAssembly (wa-sqlite) kullanır.
 * Metro'nun .wasm dosyalarını asset olarak tanıması ve geliştirme
 * sunucusunun SharedArrayBuffer için gerekli COOP/COEP başlıklarını
 * göndermesi gerekir. Android/iOS (Expo Go) tarafında bu yapılandırma
 * hiçbir etkiye sahip değildir.
 */
config.resolver.assetExts.push('wasm');

config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    middleware(req, res, next);
  };
};

module.exports = config;
