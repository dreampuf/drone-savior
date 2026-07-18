import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, resolve } from 'node:path';

const API_ROOT = 'https://api.meshy.ai/openapi/v1';
const TERMINAL_FAILURES = new Set(['FAILED', 'CANCELED', 'CANCELLED', 'EXPIRED']);

function usage(message) {
  if (message) console.error(`Error: ${message}\n`);
  console.error(`Usage:
  MESHY_API_KEY=... npm run asset:generate -- <image> <output.glb> [options]

Options:
  --kind humanoid|prop   Use A-pose for a humanoid (default: prop)
  --polycount number     Requested remeshed triangle budget (default: 30000)
  --no-pbr               Disable PBR map generation
  --interval seconds     Poll interval (default: 5)
  --timeout seconds      Overall timeout (default: 900)

The source image is sent as a base64 data URI. The downloaded GLB is the raw
AI output; inspect and author the final game asset in Blender before shipping.`);
  process.exit(message ? 1 : 0);
}

function parseArgs(argv) {
  const positionals = [];
  const options = { kind: 'prop', polycount: 30000, pbr: true, interval: 5, timeout: 900 };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') usage();
    if (arg === '--no-pbr') options.pbr = false;
    else if (arg === '--kind') options.kind = argv[++index];
    else if (arg === '--polycount') options.polycount = Number(argv[++index]);
    else if (arg === '--interval') options.interval = Number(argv[++index]);
    else if (arg === '--timeout') options.timeout = Number(argv[++index]);
    else if (arg.startsWith('-')) usage(`unknown option ${arg}`);
    else positionals.push(arg);
  }
  if (positionals.length !== 2) usage('expected an input image and output GLB');
  if (!['humanoid', 'prop'].includes(options.kind)) usage('--kind must be humanoid or prop');
  for (const key of ['polycount', 'interval', 'timeout']) {
    if (!Number.isFinite(options[key]) || options[key] <= 0) usage(`--${key} must be positive`);
  }
  return { input: resolve(positionals[0]), output: resolve(positionals[1]), ...options };
}

function mimeType(path) {
  const extension = extname(path).toLowerCase();
  if (extension === '.png') return 'image/png';
  if (extension === '.jpg' || extension === '.jpeg') return 'image/jpeg';
  if (extension === '.webp') return 'image/webp';
  usage(`unsupported image extension ${extension || '(none)'}`);
}

async function api(path, apiKey, init = {}) {
  const response = await fetch(`${API_ROOT}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Meshy returned non-JSON (${response.status}): ${text.slice(0, 300)}`);
  }
  if (!response.ok) throw new Error(`Meshy API ${response.status}: ${JSON.stringify(body)}`);
  return body;
}

const sleep = (milliseconds) => new Promise((resolvePromise) => setTimeout(resolvePromise, milliseconds));

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const apiKey = process.env.MESHY_API_KEY;
  if (!apiKey) usage('MESHY_API_KEY is not set');

  const image = await readFile(options.input);
  const imageUrl = `data:${mimeType(options.input)};base64,${image.toString('base64')}`;
  console.log(`Submitting ${basename(options.input)} (${Math.ceil(image.length / 1024)} KiB)...`);
  const created = await api('/image-to-3d', apiKey, {
    method: 'POST',
    body: JSON.stringify({
      image_url: imageUrl,
      enable_pbr: options.pbr,
      should_remesh: true,
      target_polycount: Math.round(options.polycount),
      should_texture: true,
      pose_mode: options.kind === 'humanoid' ? 'a-pose' : undefined,
      target_formats: ['glb'],
    }),
  });
  const taskId = created.result;
  if (!taskId) throw new Error(`Meshy did not return a task ID: ${JSON.stringify(created)}`);
  console.log(`Task ${taskId}`);

  const deadline = Date.now() + options.timeout * 1000;
  let task;
  while (Date.now() < deadline) {
    task = await api(`/image-to-3d/${encodeURIComponent(taskId)}`, apiKey);
    const status = String(task.status ?? '').toUpperCase();
    process.stdout.write(`\r${status || 'UNKNOWN'} ${task.progress ?? 0}%   `);
    if (status === 'SUCCEEDED') break;
    if (TERMINAL_FAILURES.has(status)) {
      throw new Error(`generation ${status}: ${task.task_error?.message || 'unknown error'}`);
    }
    await sleep(options.interval * 1000);
  }
  console.log();
  if (String(task?.status).toUpperCase() !== 'SUCCEEDED') throw new Error('generation timed out');

  const modelUrl = task.model_urls?.glb;
  if (!modelUrl) throw new Error('completed task did not include model_urls.glb');
  const modelResponse = await fetch(modelUrl);
  if (!modelResponse.ok) throw new Error(`GLB download failed: HTTP ${modelResponse.status}`);
  const model = new Uint8Array(await modelResponse.arrayBuffer());
  await mkdir(dirname(options.output), { recursive: true });
  await writeFile(options.output, model);
  await writeFile(`${options.output}.task.json`, `${JSON.stringify({ taskId, options }, null, 2)}\n`);
  console.log(`Wrote ${options.output} (${(model.length / 1024 / 1024).toFixed(2)} MiB)`);
  console.log(`Next: import into Blender for inspection/retopology, then run:\n  npm run asset:optimize -- ${options.output} <game-ready.glb>`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
