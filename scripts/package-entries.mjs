export function getPackedPackage(output, packageName) {
  const result = JSON.parse(output);
  // npm <= 11 returns an array; npm 12 returns an object keyed by package name.
  const packed = Array.isArray(result)
    ? result.find(item => item.name === packageName)
    : result[packageName];
  if (!packed || !Array.isArray(packed.files)) {
    throw new Error(`${packageName}: npm pack did not return a file list`);
  }
  return packed;
}

export function assertPackageEntries(manifest, files) {
  const packedPaths = new Set(files.map(file => file.path));
  if (manifest.license && !packedPaths.has('LICENSE')) {
    throw new Error(`${manifest.name}: LICENSE is missing from npm pack`);
  }
  if (
    manifest.name === 'prismui-framework' &&
    !packedPaths.has('sdk/LICENSE')
  ) {
    throw new Error(`${manifest.name}: sdk/LICENSE is missing from npm pack`);
  }
  const entries = ['main', 'module', 'types'].filter(field => manifest[field]);

  for (const field of entries) {
    const target = manifest[field].replace(/^\.\//, '');
    if (!packedPaths.has(target)) {
      throw new Error(
        `${manifest.name}: ${field} entry "${target}" is missing from npm pack`
      );
    }
  }

  const binaries =
    typeof manifest.bin === 'string'
      ? {[manifest.name]: manifest.bin}
      : manifest.bin || {};
  for (const [name, target] of Object.entries(binaries)) {
    if (!packedPaths.has(target.replace(/^\.\//, ''))) {
      throw new Error(
        `${manifest.name}: bin "${name}" entry "${target}" is missing from npm pack`
      );
    }
  }

  function checkExports(value, field = 'exports') {
    if (typeof value === 'string') {
      const target = value.replace(/^\.\//, '');
      const pattern = new RegExp(
        `^${target
          .split('*')
          .map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          .join('.*')}$`
      );
      const exists = value.includes('*')
        ? [...packedPaths].some(file => pattern.test(file))
        : value.endsWith('/')
        ? [...packedPaths].some(file => file.startsWith(target))
        : packedPaths.has(target);
      if (!exists) {
        throw new Error(
          `${manifest.name}: ${field} entry "${value}" is missing from npm pack`
        );
      }
    } else if (value && typeof value === 'object') {
      for (const [condition, target] of Object.entries(value)) {
        checkExports(target, `${field}.${condition}`);
      }
    }
  }
  checkExports(manifest.exports);
}
