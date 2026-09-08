export function parsePackRecord(stdout) {
  const output = JSON.parse(stdout);
  if (!output || typeof output !== 'object') {
    throw new Error('npm pack must return exactly one package record');
  }
  // npm 12 keys results by package name; earlier versions return an array.
  const records = Object.values(output);
  if (records.length !== 1) {
    throw new Error('npm pack must return exactly one package record');
  }
  const record = records[0];
  if (!record || !Array.isArray(record.files) || typeof record.filename !== 'string') {
    throw new Error('npm pack returned incomplete package metadata');
  }
  if (!Array.isArray(output) && Object.keys(output)[0] !== record.name) {
    throw new Error('npm pack package key does not match its name');
  }
  return record;
}
