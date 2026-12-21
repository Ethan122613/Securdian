
import { defineConfig } from "vite";
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import { scramjetPath } from "@mercuryworkshop/scramjet/path";
import { server as wisp } from "@mercuryworkshop/wisp-js/server";

const require = createRequire(import.meta.url);

const controllerPath = require(
  "@mercuryworkshop/scramjet-controller/path"
).controllerPath;

const utilsPath = path.dirname(
  require.resolve("@mercuryworkshop/scramjet-utils")
);

const assetDirectories = [
  ["/scram/", scramjetPath],
  ["/controller/", controllerPath],
  ["/utils/", utilsPath]
];

const mimeTypes = {
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".wasm": "application/wasm",
  ".map": "application/json"
};

function serveAssets(server) {
  for (const [prefix, directory] of assetDirectories) {
    server.middlewares.use((req, res, next) => {
      const pathname = new URL(
        req.url || "/",
        "http://localhost"
      ).pathname;

      if (!pathname.startsWith(prefix)) return next();

      const relativePath = decodeURIComponent(
        pathname.slice(prefix.length)
      );

      const filePath = path.resolve(directory, relativePath);

      if (
        filePath !== directory &&
        !filePath.startsWith(directory + path.sep)
      ) {
        res.statusCode = 403;
        return res.end("Forbidden");
      }

      fs.stat(filePath, (error, stats) => {
        if (error || !stats.isFile()) return next();

        res.setHeader(
          "Content-Type",
          mimeTypes[path.extname(filePath)] ||
            "application/octet-stream"
        );

        res.setHeader("Cache-Control", "no-cache");

        if (pathname === "/controller/controller.sw.js") {
          res.setHeader("Service-Worker-Allowed", "/");
        }

        fs.createReadStream(filePath).pipe(res);
      });
    });
  }
}

function securdianProxy() {
  return {
    name: "securdian-proxy-backend",

    configureServer(server) {
      serveAssets(server);

      server.httpServer?.on("upgrade", (req, socket, head) => {
        const pathname = new URL(
          req.url || "/",
          "http://localhost"
        ).pathname;

        if (pathname === "/wisp/") {
          wisp.routeRequest(req, socket, head);
        }
      });
    },

    closeBundle() {
      const outputDirectory = path.resolve("dist");

      for (const [prefix, sourceDirectory] of assetDirectories) {
        const folderName = prefix.replace(/^\/|\/$/g, "");
        const destination = path.join(
          outputDirectory,
          folderName
        );

        fs.mkdirSync(destination, { recursive: true });

        fs.cpSync(sourceDirectory, destination, {
          recursive: true,
          force: true
        });

        console.log(`Copied ${folderName} into dist.`);
      }
    }
  };
}

export default defineConfig({
  plugins: [securdianProxy()],

  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true
  },

  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        proxy: "proxy.html"
      }
    }
  }
});
