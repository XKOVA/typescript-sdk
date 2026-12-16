/** Exact browser runtime inventory, shared by both producers and artifact gates. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import ts from 'typescript';

export const BROWSER_WASM_SHA256 = '9ef0a025046bf7d87b7cdb8eac3f73a5c8fea2f1adb848cc9768345573fcd8a9';
const sha = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const within = (root,path) => path.startsWith(resolve(root)+sep);
const names = {'.':'index.js','./server':'server.js','./wallet':'wallet.js','./wallet-policy':'wallet-ceremony-policy.js'};
const safe = path => typeof path === 'string' && /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(path) && path.split('/').every(part=>part && part!=='.' && part!=='..');
const walk = root => readdirSync(root,{withFileTypes:true}).flatMap(entry=>{
  const path=resolve(root,entry.name);assert.ok(!entry.isSymbolicLink(),'Symlink in browser runtime');
  return entry.isDirectory()?walk(path):[path];
});
const runtimeFile = path => /^(?:[\w.-]+\/)*[\w.-]+\.js$/.test(path) ||
  /^assets\/brotli_wasm_bg-[A-Za-z0-9]+\.wasm$/.test(path) ||
  /^(?:[\w.-]+\/)*[\w.-]+\.js\.LEGAL\.txt$/.test(path) ||
  /^third-party\/(?:inventory\.json|THIRD_PARTY_NOTICES\.txt|licenses\/(?:[a-f0-9]{64}|Apache-2\.0-full)\.txt|metadata\/[a-f0-9]{64}\.json|source-notices\/[a-f0-9]{64}\.txt)$/.test(path);

export function writeBrowserRuntimeInventory(dist, { packages, sharedPolicyOutput, inputLockSha256 }) {
  assert.match(inputLockSha256,/^[a-f0-9]{64}$/,'Runtime needs exact input lock evidence');
  const files=walk(dist).map(path=>({path:relative(dist,path).split(sep).join('/'),sha256:sha(path),bytes:readFileSync(path).length})).sort((a,b)=>a.path.localeCompare(b.path));
  assert.ok(files.every(file=>safe(file.path) && runtimeFile(file.path)),'Unexpected runtime inventory path');
  const publicPackages=packages.map(pkg=>({name:pkg.name,version:pkg.version,license:pkg.license,integrity:pkg.integrity,manifestSha256:pkg.manifestSha256,
    sourceFiles:pkg.inputFiles.map(input=>({path:relative(pkg.location,input.path).split(sep).join('/'),sha256:input.sha256}))}));
  assert.ok(publicPackages.every(pkg=>/^sha512-[A-Za-z0-9+/=]+$/.test(pkg.integrity)),'Runtime SBOM needs lock-bound npm integrity');
  const manifest={format:1,target:'browser-es2022',entries:names,sharedPolicyOutput,inputLockSha256,files,packages:publicPackages};
  writeFileSync(resolve(dist,'browser-runtime.json'),JSON.stringify(manifest,null,2)+'\n');
  return verifyBrowserRuntimeInventory(dist);
}

export function verifyBrowserRuntimeInventory(dist) {
  const root=resolve(dist);const manifest=JSON.parse(readFileSync(resolve(root,'browser-runtime.json'),'utf8'));
  assert.equal(manifest.format,1);assert.equal(manifest.target,'browser-es2022');assert.deepEqual(manifest.entries,names);
  assert.match(manifest.inputLockSha256,/^[a-f0-9]{64}$/);
  const records=new Map();
  for(const file of manifest.files){
    assert.ok(safe(file.path)&&runtimeFile(file.path),'Unreviewed runtime path');assert.ok(!records.has(file.path),'Duplicate runtime path');
    const path=resolve(root,file.path);assert.ok(within(root,path)&&lstatSync(path).isFile(),'Unsafe or absent runtime file');
    assert.equal(sha(path),file.sha256,'Runtime file hash differs: '+file.path);assert.equal(readFileSync(path).length,file.bytes);records.set(file.path,file);
  }
  const actual=walk(root).map(path=>relative(root,path).split(sep).join('/')).filter(path=>path!=='browser-runtime.json'&&!path.endsWith('.d.ts')).sort();
  assert.deepEqual(actual,[...records.keys()].sort(),'Runtime inventory differs from complete distribution');
  const edges=new Map();let dynamics=0;let active=0;const constructors=new Map();const wasm=[];
  for(const [path,file] of records){
    const full=resolve(root,path);const bytes=readFileSync(full);
    if(path.endsWith('.wasm')){assert.equal(file.sha256,BROWSER_WASM_SHA256);assert.ok(bytes.subarray(0,4).equals(Buffer.from([0,97,115,109])));wasm.push(path);continue;}
    assert.ok(Buffer.from(bytes.toString('utf8'),'utf8').equals(bytes),'Runtime text must be valid UTF-8');
    if(!path.endsWith('.js'))continue;
    const ast=ts.createSourceFile(path,bytes.toString('utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);const variables=new Map();const targets=[];
    const add=(specifier,kind)=>{assert.ok(specifier?.startsWith('.'),'Computed or external runtime loader');const target=relative(root,resolve(dirname(full),specifier)).split(sep).join('/');assert.ok(records.has(target),'Unresolved runtime target '+specifier);targets.push(target);if(kind==='dynamic')dynamics++;};
    const scan=node=>{
      if(ts.isVariableDeclaration(node)&&ts.isIdentifier(node.name)){if(node.name.text==='activeCeremony')active++;if(['ThirdwebCeremonyTimeoutError','ThirdwebCeremonyBudget'].includes(node.name.text)&&node.initializer&&ts.isClassExpression(node.initializer)){const locations=constructors.get(node.name.text)??[];locations.push(path);constructors.set(node.name.text,locations);}if(node.initializer&&ts.isStringLiteralLike(node.initializer))variables.set(node.name.text,node.initializer.text);}
      if((ts.isImportDeclaration(node)||ts.isExportDeclaration(node))&&node.moduleSpecifier){assert.ok(ts.isStringLiteralLike(node.moduleSpecifier));add(node.moduleSpecifier.text,'static');}
      if(ts.isCallExpression(node)&&node.expression.kind===ts.SyntaxKind.ImportKeyword){assert.equal(node.arguments.length,1);assert.ok(ts.isStringLiteralLike(node.arguments[0]),'Computed import');add(node.arguments[0].text,'dynamic');}
      if(ts.isCallExpression(node)&&((ts.isIdentifier(node.expression)&&['require','importScripts'].includes(node.expression.text))||(ts.isPropertyAccessExpression(node.expression)&&node.expression.name.text==='importScripts')))throw new Error('Unresolved runtime loader');
      if(ts.isNewExpression(node)&&ts.isIdentifier(node.expression)&&['Worker','SharedWorker'].includes(node.expression.text)){const target=node.arguments?.[0];assert.ok(target&&ts.isStringLiteralLike(target),'Computed worker loader');add(target.text,'asset');}
      if(ts.isNewExpression(node)&&ts.isIdentifier(node.expression)&&node.expression.text==='URL'&&node.arguments?.[1]?.getText(ast)==='import.meta.url'){
        const arg=node.arguments[0];const target=ts.isStringLiteralLike(arg)?arg.text:ts.isIdentifier(arg)?variables.get(arg.text):undefined;add(target,'asset');
      }
      ts.forEachChild(node,scan);
    };scan(ast);edges.set(path,targets);
    const legal=path+'.LEGAL.txt';if(bytes.includes(Buffer.from('.LEGAL.txt')))assert.ok(records.has(legal),'Missing linked legal sidecar');
  }
  assert.ok(wasm.length<=1,'Unexpected additional WASM asset');assert.equal(active,1,'Realm ceremony state duplicated');
  const closure=entry=>{const seen=new Set();const todo=[entry];while(todo.length){const path=todo.pop();if(seen.has(path))continue;assert.ok(records.has(path));seen.add(path);todo.push(...edges.get(path)??[]);}return seen;};
  const reachable=new Set(Object.values(names).flatMap(entry=>[...closure(entry)]));
  for(const path of records.keys())if(path.endsWith('.js')||path.endsWith('.wasm'))assert.ok(reachable.has(path),'Orphan runtime module or asset');
  assert.ok(safe(manifest.sharedPolicyOutput));assert.ok(closure(names['./wallet']).has(manifest.sharedPolicyOutput)&&closure(names['./wallet-policy']).has(manifest.sharedPolicyOutput),'Wallet/policy identity split');
  for(const name of ['ThirdwebCeremonyTimeoutError','ThirdwebCeremonyBudget'])assert.deepEqual(constructors.get(name),[manifest.sharedPolicyOutput],'Policy constructor is absent, duplicated or split');
  const noticeInventory=JSON.parse(readFileSync(resolve(root,'third-party/inventory.json'),'utf8'));
  assert.equal(noticeInventory.packages.length,manifest.packages.length);
  assert.equal(records.get('third-party/licenses/Apache-2.0-full.txt')?.sha256,'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30');
  for(const pkg of manifest.packages){
    assert.ok(typeof pkg.name==='string'&&typeof pkg.version==='string');assert.match(pkg.integrity,/^sha512-[A-Za-z0-9+/=]+$/);assert.match(pkg.manifestSha256,/^[a-f0-9]{64}$/);
    const metadata=JSON.parse(readFileSync(resolve(root,'third-party/metadata',pkg.manifestSha256+'.json'),'utf8'));assert.equal(metadata.name,pkg.name);assert.equal(metadata.version,pkg.version);assert.equal(metadata.license,pkg.license);
    const notice=noticeInventory.packages.find(item=>item.name===pkg.name&&item.version===pkg.version&&item.manifestSha256===pkg.manifestSha256);assert.ok(notice,'Runtime notice record missing');
    const simple=new Set(['MIT','Apache-2.0','ISC','BSD-3-Clause','0BSD','MPL-2.0','PSF-2.0']).has(pkg.license);
    const compound=pkg.name==='multiformats'&&pkg.version==='9.9.0'&&pkg.license==='(Apache-2.0 AND MIT)'&&pkg.manifestSha256==='32a4dacdf286f393fb0371a1d5e46a37639e418d2fb4baeaaed0202ac0a11adf'&&notice.notices.some(n=>n.path==='LICENSE-APACHE'&&n.sha256==='b41dcb3b39cb28279a67949b10d522356ca5c58260eb1983f7aad8b61e928b42')&&notice.notices.some(n=>n.path==='LICENSE-MIT'&&n.sha256==='4b3beb461923c080edc76faa2bd79c61295f3d354cd79ee205f427ce52dc6d66');
    assert.ok(simple||compound,'Missing or unreviewed runtime license declaration');
    for(const file of [...notice.notices,...notice.suppliedSourceNotices])assert.equal(records.get('third-party/'+file.file)?.sha256,file.sha256,'Notice inventory hash differs');
    for(const source of pkg.sourceFiles){assert.ok(typeof source.path==='string'&&/^[A-Za-z0-9_][A-Za-z0-9._/-]*$/.test(source.path)&&source.path.split('/').every(part=>part&&part!=='.'&&part!=='..'));assert.match(source.sha256,/^[a-f0-9]{64}$/);}
  }
  for(const path of records.keys()){
    const match=/^third-party\/(?:licenses|metadata|source-notices)\/([a-f0-9]{64})\.(?:txt|json)$/.exec(path);if(match)assert.equal(records.get(path).sha256,match[1],'Content addressed notice differs');
  }
  return {status:'PASS',runtimeFilePaths:new Set(['dist/browser-runtime.json',...records.keys()].map(path=>path.startsWith('dist/')?path:'dist/'+path)),wasmPath:wasm.length?'dist/'+wasm[0]:null,wasmSha256:wasm.length?BROWSER_WASM_SHA256:null,dynamicImports:dynamics,packageLocations:manifest.packages.length,inputLockSha256:manifest.inputLockSha256};
}

export function browserRuntimeForPackage(directory) {
  const metadata=resolve(directory,'package.json');if(!existsSync(metadata))return null;
  const pkg=JSON.parse(readFileSync(metadata,'utf8'));if(pkg.name!=='@xkova/browser'||!existsSync(resolve(directory,'dist/browser-runtime.json')))return null;
  assert.ok(!pkg.dependencies&&!pkg.peerDependencies&&!pkg.optionalDependencies,'Prebundled browser retains vendor install dependency');
  return verifyBrowserRuntimeInventory(resolve(directory,'dist'));
}
