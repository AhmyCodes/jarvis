import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, writeFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const runFile = promisify(execFile);
const root = fileURLToPath(new URL("../.runtime/speech/", import.meta.url));
const cli = join(root, "build/bin/whisper-cli");
const model = join(root, "base.en.bin");
export function speechReady() {
  return (
    existsSync(cli) && existsSync(model) && existsSync("/usr/bin/afconvert")
  );
}

// Fixed executables, private filenames, no shell, no inherited credentials.
export async function transcribeLocal(
  data: Buffer,
  signal: AbortSignal,
  seconds: number,
) {
  if (
    data.toString("ascii", 0, 4) !== "OggS" ||
    !data.subarray(0, 100).includes("OpusHead")
  )
    throw Error();
  const dir = await mkdtemp(join(tmpdir(), "jarvis-voice-"));
  try {
    const input = join(dir, "note.ogg"),
      output = join(dir, "speech.wav");
    await writeFile(input, data, { mode: 0o600 });
    const options = {
      signal,
      killSignal: "SIGKILL" as const,
      maxBuffer: 16384,
      env: {
        VECLIB_MAXIMUM_THREADS: "2",
        OMP_NUM_THREADS: "2",
        PATH: "/usr/bin:/bin",
      },
    };
    await runFile(
      "/usr/bin/afconvert",
      ["-f", "WAVE", "-d", "LEI16@16000", "-c", "1", input, output],
      { ...options, timeout: 5000 },
    );
    const size = (await stat(output)).size;
    if (size < 3200 || size > 32000 * Math.min(30.1, seconds + 1.1) + 4096)
      throw Error();
    const result = await runFile(
      "/usr/bin/nice",
      [
        "-n",
        "10",
        cli,
        "-m",
        model,
        "-t",
        "2",
        "-ng",
        "-bs",
        "1",
        "-bo",
        "1",
        "-np",
        "-nt",
        "-d",
        "30000",
        "-f",
        output,
      ],
      { ...options, timeout: 30000 },
    );
    return result.stdout.trim().replace(/\s+/g, " ");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
