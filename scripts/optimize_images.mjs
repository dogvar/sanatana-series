import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const manifestPath = path.join(root, 'scripts/image-optimization-manifest.json');
const checking = process.argv.includes('--check');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const hash = data => createHash('sha256').update(data).digest('hex');
const failures = [];
let manifestChanged = false;

for (const asset of manifest.assets) {
  if (!asset.source.startsWith('images/') || asset.source.startsWith('images/optimized/')) {
    throw new Error(`Optimization source must be an original under images/: ${asset.source}`);
  }
  if (asset.format !== 'webp' || asset.quality < 80 || asset.quality > 88) {
    throw new Error(`Use reviewed WebP quality 80–88 for ${asset.id}`);
  }
  const sourcePath = path.join(root, asset.source);
  const sourceBytes = await readFile(sourcePath);
  const sourceHash = hash(sourceBytes);
  const sourceMeta = await sharp(sourcePath).metadata();
  const priorByWidth = new Map((asset.outputs || []).map(item => [item.width, item]));
  const outputs = [];

  for (const width of asset.widths) {
    if (!Number.isInteger(width) || width <= 0 || width >= sourceMeta.width) {
      throw new Error(`Responsive width ${width} must be below original ${sourceMeta.width} for ${asset.id}`);
    }
    const output = `images/optimized/${asset.id}-${width}.webp`;
    const outputPath = path.join(root, output);
    const prior = priorByWidth.get(width);
    let outputBytes;
    let outputMeta;

    if (checking) {
      try {
        outputBytes = await readFile(outputPath);
        outputMeta = await sharp(outputPath).metadata();
      } catch {
        failures.push(`${output}: missing or unreadable; run pnpm images:optimize`);
        continue;
      }
      if (asset.source_sha256 !== sourceHash) failures.push(`${asset.source}: source hash changed; regenerate and review derivatives`);
      if (!prior || prior.path !== output || prior.sha256 !== hash(outputBytes) || prior.bytes !== outputBytes.length || prior.width !== outputMeta.width || prior.height !== outputMeta.height) {
        failures.push(`${output}: derivative is stale or manifest metadata does not match; run pnpm images:optimize`);
      }
    } else {
      const reusable = asset.source_sha256 === sourceHash && prior?.path === output && prior?.sha256;
      if (reusable) {
        try {
          outputBytes = await readFile(outputPath);
          if (hash(outputBytes) !== prior.sha256) outputBytes = undefined;
        } catch { /* Regenerate a missing derivative below. */ }
      }
      if (!outputBytes) {
        await mkdir(path.dirname(outputPath), { recursive: true });
        await sharp(sourcePath)
          .resize({ width, withoutEnlargement: true, fit: 'inside' })
          .webp({ quality: asset.quality, effort: asset.effort, smartSubsample: true })
          .toFile(outputPath);
        outputBytes = await readFile(outputPath);
      }
      outputMeta = await sharp(outputPath).metadata();
    }

    if (outputMeta.width !== width || outputMeta.width > sourceMeta.width || outputMeta.height > sourceMeta.height || outputMeta.format !== 'webp') {
      failures.push(`${output}: unexpected format or dimensions ${outputMeta.width}x${outputMeta.height} (${outputMeta.format})`);
      continue;
    }
    outputs.push({ path: output, width: outputMeta.width, height: outputMeta.height, bytes: outputBytes.length, sha256: hash(outputBytes) });
    if (!checking) console.log(`${output}: ${outputMeta.width}x${outputMeta.height}, ${(outputBytes.length / 1024).toFixed(1)} KiB`);
  }

  if (!checking) {
    if (asset.source_sha256 !== sourceHash || JSON.stringify(asset.outputs) !== JSON.stringify(outputs)) manifestChanged = true;
    asset.source_sha256 = sourceHash;
    asset.outputs = outputs;
    const sourceBytesOnDisk = (await stat(sourcePath)).size;
    console.log(`${asset.source}: ${(sourceBytesOnDisk / 1024).toFixed(1)} KiB original retained`);
  }
}

if (checking) {
  if (failures.length) {
    for (const failure of failures) console.error(`ERROR: ${failure}`);
    process.exitCode = 1;
  } else {
    console.log(`Validated ${manifest.assets.length} manifest asset(s); generated files match their source hashes and dimensions.`);
  }
} else if (manifestChanged) {
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}
