import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { glob, type Loader } from "astro/loaders";

const runGit = promisify(execFile);

async function getPostTimestamp(filePath: string, root: string) {
  if (process.env.CI || process.env.WORKERS_CI) {
    // A CI checkout gives files a new mtime; Git retains the commit timestamp.
    const commit = await runGit(
      "git",
      [
        "--literal-pathspecs",
        "log",
        "-1",
        "--format=%cI",
        "--",
        relative(root, filePath),
      ],
      { cwd: root }
    ).catch(() => undefined);
    const timestamp = Date.parse(commit?.stdout.trim() ?? "");
    if (Number.isFinite(timestamp)) return new Date(timestamp);
  }

  return (await stat(filePath)).mtime;
}

export function loadPosts(base: string): Loader {
  const loader = glob({ pattern: "**/[^_]*.{md,mdx}", base });

  return {
    name: "posts-with-publish-time",
    load(context) {
      const { store } = context;
      const root = fileURLToPath(context.config.root);
      const inferredDates = new WeakMap<object, number>();

      return loader.load({
        ...context,
        store: {
          ...store,
          set(entry) {
            const timestamp = inferredDates.get(entry.data);
            // Refresh automatically dated posts even when only the timestamp changes.
            const digest =
              timestamp === undefined
                ? entry.digest
                : context.generateDigest(`${entry.digest}:${timestamp}`);
            return store.set({ ...entry, digest });
          },
        },
        async parseData(options) {
          const { data, filePath } = options;
          if (data.pubDatetime === undefined && filePath) {
            const pubDatetime = await getPostTimestamp(filePath, root);
            const parsed = await context.parseData({
              ...options,
              data: { ...data, pubDatetime },
            });
            inferredDates.set(parsed, pubDatetime.getTime());
            return parsed;
          }

          return context.parseData(options);
        },
      });
    },
  };
}
