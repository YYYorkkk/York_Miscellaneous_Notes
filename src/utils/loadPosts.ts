import { basename, dirname, extname } from "node:path";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { glob, type Loader } from "astro/loaders";
import config from "@/config";
import { CATEGORIES } from "@/data/categories";
import { resolveTimezone } from "./resolveTimezone";

dayjs.extend(utc);
dayjs.extend(timezone);

function getFilenameDate(filePath: string): Date | undefined {
  const stem = basename(filePath, extname(filePath));
  const match = /^(\d{4})(?:[.-]|_)(\d{1,2})(?:[.-]|_)(\d{1,2})$/.exec(stem);
  if (!match) return undefined;

  const [, year, month, day] = match;
  const date = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const parsed = dayjs.tz(date, resolveTimezone(config.site.timezone));

  return parsed.format("YYYY-MM-DD") === date ? parsed.toDate() : undefined;
}

function getDirectoryCategory(filePath: string): string | undefined {
  const directory = basename(dirname(filePath));
  return CATEGORIES.find(category => category.name === directory)?.name;
}

export function loadPosts(base: string): Loader {
  const loader = glob({ pattern: "**/[^_]*.{md,mdx}", base });

  return {
    name: "posts-with-filename-date",
    load(context) {
      return loader.load({
        ...context,
        async parseData(options) {
          const { data, filePath } = options;
          if (!filePath) return context.parseData(options);

          let inferredData = data;
          if (data.pubDatetime == null) {
            const filenameDate = getFilenameDate(filePath);
            if (filenameDate) {
              inferredData = { ...inferredData, pubDatetime: filenameDate };
            }
          }
          if (data.category == null) {
            const directoryCategory = getDirectoryCategory(filePath);
            if (directoryCategory) {
              inferredData = {
                ...inferredData,
                category: directoryCategory,
              };
            }
          }

          return context.parseData({
            ...options,
            data: inferredData,
          });
        },
      });
    },
  };
}
