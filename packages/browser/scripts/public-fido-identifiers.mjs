/** Recognize only reviewed public FIDO catalogue identifiers in scanner spans. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import ts from 'typescript';

const policy = JSON.parse(readFileSync(new URL('./public-fido-identifiers.json', import.meta.url), 'utf8'));
const sha = value => createHash('sha256').update(value).digest('hex');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function catalogueDigest(object) {
  if (!ts.isObjectLiteralExpression(object) || object.properties.length !== policy.catalogueEntries) return null;
  const pairs = [];
  for (const entry of object.properties) {
    if (!ts.isPropertyAssignment(entry) || !ts.isStringLiteralLike(entry.name) || !uuid.test(entry.name.text) || !ts.isStringLiteralLike(entry.initializer)) return null;
    pairs.push([entry.name.text, entry.initializer.text]);
  }
  pairs.sort((a,b) => a[0].localeCompare(b[0]));
  return sha(JSON.stringify(pairs));
}

export function reviewedFidoSpan({ bytes, ast, finding, manifest, path }) {
  if (finding.RuleID !== policy.rule || finding.StartLine !== finding.EndLine) return false;
  const record = manifest.files?.find(file => file.path === path);
  if (!record || record.sha256 !== sha(bytes)) return false;
  const origin = policy.origin;
  if (!manifest.packages?.some(pkg => pkg.name === origin.name && pkg.version === origin.version && pkg.manifestSha256 === origin.manifestDigest && pkg.integrity === origin.integrity && pkg.sourceFiles?.some(file => file.path === origin.module && file.sha256 === origin.sourceDigest))) return false;
  let lineStart = 0;
  for (let line=1; line<finding.StartLine; line++) { const next=bytes.indexOf(10,lineStart); if(next<0)return false; lineStart=next+1; }
  const start=lineStart+finding.StartColumn-1;
  const end=lineStart+finding.EndColumn;
  if(start<0 || end<=start || end>bytes.length)return false;
  const match=bytes.subarray(start,end);
  const accepted=policy.spans.find(span => span.contextDigest === sha(match));
  if (!accepted) return false;
  const datumStart=start+accepted.offset;
  const datumEnd=datumStart+accepted.length;
  if (datumStart<start || datumEnd>end || sha(bytes.subarray(datumStart,datumEnd))!==accepted.datumDigest) return false;
  const first=bytes.subarray(0,datumStart).toString('utf8').length;
  const last=bytes.subarray(0,datumEnd).toString('utf8').length;
  let literal;
  const visit=node=>{if(node.getStart(ast)<=first && node.end>=last){if(ts.isStringLiteralLike(node))literal=node;ts.forEachChild(node,visit);}};
  visit(ast);
  if (!literal || !uuid.test(literal.text) || sha(literal.text)!==accepted.datumDigest) return false;
  const entry=literal.parent;
  if(!ts.isPropertyAssignment(entry) || entry.name!==literal || !ts.isStringLiteralLike(entry.initializer))return false;
  const object=entry.parent;
  if(!ts.isObjectLiteralExpression(object) || !ts.isVariableDeclaration(object.parent) || object.parent.initializer!==object || !ts.isIdentifier(object.parent.name) || object.parent.name.text!=='p')return false;
  return catalogueDigest(object)===policy.catalogueDigest;
}

export function filterReviewedFidoFindings(directory, findings) {
  const root=resolve(directory);
  const metadataPath=resolve(root,'package.json');
  const inventoryPath=resolve(root,'dist/browser-runtime.json');
  if(!existsSync(metadataPath)||!existsSync(inventoryPath))return findings;
  const metadata=JSON.parse(readFileSync(metadataPath,'utf8'));
  if(metadata.name!=='@xkova/browser')return findings;
  const manifest=JSON.parse(readFileSync(inventoryPath,'utf8'));
  if(manifest.format!==1 || manifest.target!=='browser-es2022')return findings;
  const cache=new Map();
  return findings.filter(finding=>{
    const absolute=resolve(finding.File);
    const dist=resolve(root,'dist');
    if(!absolute.startsWith(dist+sep)||!absolute.endsWith('.js'))return true;
    const path=relative(dist,absolute).split(sep).join('/');
    if(!cache.has(absolute)){const bytes=readFileSync(absolute);cache.set(absolute,{bytes,ast:ts.createSourceFile(absolute,bytes.toString('utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.JS)});}
    return !reviewedFidoSpan({...cache.get(absolute),finding,manifest,path});
  });
}
