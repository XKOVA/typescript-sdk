/**
 * Pure renderers for the generated customer SDK modules.
 *
 * Every function here takes reviewed public inputs (the customer API schema, the public
 * lifecycle metadata, the customer error catalog and the webhook event catalog) and returns
 * file contents. Nothing here reads files, so the canonical source tree and the public source
 * repository run the same code over the same inputs and produce byte-identical output:
 *
 * - `renderCustomerTypes`: the SDK's `src/generated/types.ts`
 * - `renderWebhookTypes`: the SDK's `src/generated/webhook-events.ts`
 * - `renderErrorTypes`: the SDK's `src/generated/errors.ts`
 * - `renderPublicLifecycles`: the SDK's `src/generated/lifecycles.ts` and the browser
 *   package's `src/lifecycles.generated.ts`, before the Prettier pass
 *
 * Response status fields and webhook enum fields are typed `Known | (string & {})`, and generated
 * objects keep an index signature, because XKOVA may add a value or a field in a minor release.
 */
import openapiTS, { astToString } from 'openapi-typescript';
import ts from 'typescript';

// ---------------------------------------------------------------------------------------------
// JSON pointers
// ---------------------------------------------------------------------------------------------

const unescapePointer = (s) => s.replace(/~1/g, '/').replace(/~0/g, '~');
const escapePointer = (s) => String(s).replace(/~/g, '~0').replace(/\//g, '~1');

export function pointerSegments(pointer) {
  return pointer.replace(/^#\//, '').split('/').map(unescapePointer);
}

export function pointerOf(segments) {
  return `#/${segments.map(escapePointer).join('/')}`;
}

export function resolvePointer(spec, pointer) {
  return pointerSegments(pointer).reduce((node, key) => node?.[key], spec);
}

// ---------------------------------------------------------------------------------------------
// Response-status sites
// ---------------------------------------------------------------------------------------------

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace'];
const SCHEMA_REF = /^#\/components\/schemas\/([^/]+)$/;

function collectRefs(node, into) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectRefs(item, into);
    return;
  }
  if (typeof node.$ref === 'string') into.add(node.$ref);
  for (const value of Object.values(node)) collectRefs(value, into);
}

/** Component schema names reachable from the given roots, following $ref transitively. */
function reachableSchemas(spec, roots) {
  const pending = new Set();
  collectRefs(roots, pending);
  const visited = new Set();
  const schemas = new Set();
  const queue = [...pending];
  while (queue.length) {
    const ref = queue.shift();
    if (visited.has(ref) || !ref.startsWith('#/components/')) continue;
    visited.add(ref);
    const schema = SCHEMA_REF.exec(ref)?.[1];
    if (schema !== undefined) schemas.add(unescapePointer(schema));
    // Schemas, parameters, request bodies, responses and headers are all followed through.
    const next = new Set();
    collectRefs(resolvePointer(spec, ref), next);
    queue.push(...next);
  }
  return schemas;
}

function operationParts(spec) {
  const requests = [];
  const responses = [];
  for (const item of Object.values(spec.paths ?? {})) {
    if (item.parameters) requests.push(item.parameters);
    for (const method of HTTP_METHODS) {
      const op = item[method];
      if (!op) continue;
      if (op.parameters) requests.push(op.parameters);
      if (op.requestBody) requests.push(op.requestBody);
      if (op.responses) responses.push(op.responses);
    }
  }
  return { requests, responses };
}

/**
 * JSON pointers of every response-side schema node that carries a public lifecycle's status, so
 * the type generator can type it `KnownStatus | (string & {})`. Request inputs stay closed: a node
 * is opened only when it sits under an operation's responses, or inside a component schema that
 * no request body or parameter reaches.
 *
 * A site is:
 *   - the lifecycle's own pointer, when it addresses a property;
 *   - every `$ref` to the lifecycle's pointer, when the pointer is a whole component (the named
 *     component itself stays closed, so filters that reference it stay closed);
 *   - any other `status`/`state`-named string enum whose non-null values equal a public
 *     lifecycle's state set exactly (an inline copy of the same lifecycle).
 *
 * `lifecycles` is the public lifecycle list: `{ key, pointer, states }` per entry.
 */
export function statusSites(spec, lifecycles) {
  const { requests, responses } = operationParts(spec);
  const requestSchemas = reachableSchemas(spec, requests);
  const responseSchemas = reachableSchemas(spec, responses);
  const componentPointers = new Map();
  const propertyPointers = new Set();
  const stateSets = new Map();
  for (const l of lifecycles) {
    const seg = pointerSegments(l.pointer);
    if (seg[0] === 'components' && seg[1] === 'schemas' && seg.length === 3)
      componentPointers.set(l.pointer, l.key);
    else propertyPointers.add(l.pointer);
    stateSets.set([...l.states].sort().join('|'), l.key);
  }

  const sites = new Map();
  const responseOnly = (seg) => {
    if (seg[0] === 'paths') {
      const at = seg.indexOf('responses');
      return at > 0 && !seg.slice(0, at).includes('requestBody') && !seg.includes('parameters');
    }
    if (seg[0] === 'components' && seg[1] === 'schemas')
      return responseSchemas.has(seg[2]) && !requestSchemas.has(seg[2]);
    if (seg[0] === 'components' && seg[1] === 'responses') return true;
    return false;
  };
  const statusKey = (k) => typeof k === 'string' && /(^|_)(status|state)(_canonical)?$/.test(k);

  const visit = (node, seg) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((item, i) => visit(item, [...seg, String(i)]));
      return;
    }
    const pointer = pointerOf(seg);
    if (responseOnly(seg)) {
      if (typeof node.$ref === 'string' && componentPointers.has(node.$ref))
        sites.set(pointer, componentPointers.get(node.$ref));
      else if (propertyPointers.has(pointer) && Array.isArray(node.enum))
        sites.set(pointer, lifecycles.find((l) => l.pointer === pointer).key);
      else if (
        Array.isArray(node.enum) &&
        seg[seg.length - 2] === 'properties' &&
        statusKey(seg[seg.length - 1])
      ) {
        const values = node.enum.filter((v) => v !== null);
        const key = values.every((v) => typeof v === 'string')
          ? stateSets.get([...values].sort().join('|'))
          : undefined;
        if (key) sites.set(pointer, key);
      }
    }
    for (const [k, v] of Object.entries(node)) visit(v, [...seg, k]);
  };
  visit(spec.paths, ['paths']);
  visit(spec.components, ['components']);
  return sites;
}

// ---------------------------------------------------------------------------------------------
// API types (generated/types.ts)
// ---------------------------------------------------------------------------------------------

export const TYPES_BANNER = `/** Generated from the XKOVA customer API schema. Do not edit directly. */
/* eslint-disable */

`;

/**
 * openapi-typescript names a property by its schema path without `properties` or `schema`. A
 * site inside a nullable union (`oneOf: [{ $ref: Status }, { type: 'null' }]`) opens the property
 * that holds the union, so the field becomes `Status | null | (string & {})`.
 */
function typegenPath(pointer) {
  const seg = pointerSegments(pointer);
  while (seg.length > 2 && /^(oneOf|anyOf)$/.test(seg[seg.length - 2]) && /^\d+$/.test(seg[seg.length - 1]))
    seg.splice(-2, 2);
  const out = [];
  for (let i = 0; i < seg.length; i++) {
    if (seg[i] === 'properties' && i + 1 < seg.length) continue;
    if (seg[i] === 'schema' && seg[i - 2] === 'content') continue;
    // openapi-typescript names an array element's properties without the `items` segment.
    if (seg[i] === 'items' && i + 1 < seg.length) continue;
    out.push(seg[i]);
  }
  return pointerOf(out);
}

/** `(string & {})`: any string, without collapsing the known literals into `string`. */
function openString() {
  return ts.factory.createParenthesizedType(
    ts.factory.createIntersectionTypeNode([
      ts.factory.createKeywordTypeNode(ts.SyntaxKind.StringKeyword),
      ts.factory.createTypeLiteralNode([]),
    ]),
  );
}

/** The customer API types module, with response status fields opened. */
export async function renderCustomerTypes(spec, lifecycles) {
  const sites = new Map(
    [...statusSites(spec, lifecycles)].map(([pointer, key]) => [typegenPath(pointer), key]),
  );
  const opened = new Set();
  const ast = await openapiTS(spec, {
    transformProperty(property, _schema, options) {
      if (!sites.has(options.path) || !property.type) return undefined;
      opened.add(options.path);
      return ts.factory.updatePropertySignature(
        property,
        property.modifiers,
        property.name,
        property.questionToken,
        ts.factory.createUnionTypeNode([property.type, openString()]),
      );
    },
  });
  const missed = [...sites.keys()].filter((path) => !opened.has(path));
  if (missed.length > 0)
    throw new Error(
      `response status site(s) not found by the type generator:\n  ${missed.join('\n  ')}`,
    );
  return { contents: TYPES_BANNER + astToString(ast), openStatusSites: opened.size };
}

// ---------------------------------------------------------------------------------------------
// Webhook event types (generated/webhook-events.ts)
// ---------------------------------------------------------------------------------------------

const OPEN = '(string & {})';
const lit = (v) => (v === null ? 'null' : JSON.stringify(v));
const webhookDoc = (text, indent = '') =>
  text ? `${indent}/** ${String(text).replace(/\*\//g, '*\\/').replace(/\s+/g, ' ').trim()} */\n` : '';

function webhookType(schema) {
  if (!schema) return 'unknown';
  if (schema.$ref) return schema.$ref.split('/').pop();
  if (Array.isArray(schema.enum)) {
    const values = schema.enum.filter((v) => v !== null);
    const nullable = schema.enum.includes(null);
    return [...values.map(lit), OPEN, ...(nullable ? ['null'] : [])].join(' | ');
  }
  const types = Array.isArray(schema.type) ? schema.type : [schema.type];
  return types
    .map((t) => (t === 'integer' || t === 'number' ? 'number' : t === 'null' ? 'null' : t === 'boolean' ? 'boolean' : 'string'))
    .join(' | ');
}

/** Only the schema keywords the webhook renderer reads. */
function webhookSchemaProjection(schema, withProperties) {
  const out = {};
  for (const key of ['description', '$ref', 'enum', 'type']) if (schema[key] !== undefined) out[key] = schema[key];
  if (withProperties) {
    if (schema.required !== undefined) out.required = schema.required;
    if (schema.properties !== undefined)
      out.properties = Object.fromEntries(
        Object.entries(schema.properties).map(([name, child]) => [name, webhookSchemaProjection(child, false)]),
      );
  }
  return out;
}

/**
 * The webhook event catalog from an OpenAPI document's `webhooks` map: each event's name and data
 * component, plus the data components and the shared components they reference, reduced to the
 * keywords the renderer reads.
 */
export function webhookCatalog(spec) {
  const components = spec.components?.schemas ?? {};
  const events = [];
  for (const [event, item] of Object.entries(spec.webhooks ?? {})) {
    const dataRef = item.post?.requestBody?.content?.['application/json']?.schema?.allOf?.[1]?.properties?.data?.$ref;
    if (typeof dataRef !== 'string') throw new Error(`webhook ${event} has no typed data schema`);
    events.push({ event, data: dataRef.split('/').pop() });
  }
  events.sort((a, b) => a.event.localeCompare(b.event));
  const shared = new Set();
  const collect = (node) => {
    if (!node || typeof node !== 'object') return;
    if (typeof node.$ref === 'string') shared.add(node.$ref.split('/').pop());
    for (const v of Object.values(node)) collect(v);
  };
  for (const e of events) collect(components[e.data]?.properties);
  const sharedSchemas = {};
  for (const name of [...shared].sort()) {
    const s = components[name];
    if (!s) throw new Error(`webhook data references missing component ${name}`);
    sharedSchemas[name] = webhookSchemaProjection({ ...s, $ref: undefined }, false);
  }
  const dataSchemas = {};
  for (const e of events) {
    const s = components[e.data];
    if (!s) throw new Error(`missing component ${e.data}`);
    dataSchemas[e.data] = webhookSchemaProjection(s, true);
  }
  return { events, shared: sharedSchemas, data: dataSchemas };
}

/** The typed webhook events module from a webhook event catalog. */
export function renderWebhookTypes(catalog) {
  let out = `/** Generated from the XKOVA webhook catalog (openapi.yaml webhooks). Do not edit directly. */
/* eslint-disable */

`;
  for (const [name, s] of Object.entries(catalog.shared)) {
    out += webhookDoc(s.description) + `export type ${name} = ${webhookType(s)};\n\n`;
  }
  for (const e of catalog.events) {
    const s = catalog.data[e.data];
    if (!s) throw new Error(`missing component ${e.data}`);
    const required = new Set(s.required ?? []);
    out += webhookDoc(s.description) + `export interface ${e.data} {\n`;
    for (const [prop, ps] of Object.entries(s.properties ?? {})) {
      out += webhookDoc(ps.description, '  ');
      out += `  readonly ${prop}${required.has(prop) ? '' : '?'}: ${webhookType(ps)};\n`;
    }
    out += `  /** Fields added in a later minor release. */\n  readonly [field: string]: unknown;\n}\n\n`;
  }
  out += `/** Event-name to \`data\` type map. */\nexport interface WebhookEventDataMap {\n`;
  for (const e of catalog.events) out += `  ${JSON.stringify(e.event)}: ${e.data};\n`;
  out += `}\n\n/** A webhook event name in this SDK release's catalog. */\nexport type WebhookEventType = keyof WebhookEventDataMap;\n\n`;
  out += `/** The \`data\` of a webhook event by name. */\nexport type WebhookEventData<T extends WebhookEventType> = WebhookEventDataMap[T];\n\n`;
  out += `/** The webhook envelope fields shared by every event. */
export interface WebhookEnvelopeBase {
  /** Stable event id (constant across delivery retries). */
  readonly id: string;
  /** The registered schema version for this event type. */
  readonly version: string;
  readonly created_at: string;
  /** The originating workspace's mode, for workspace-scoped events. */
  readonly environment?: 'sandbox' | 'production' | ${OPEN};
  readonly resource_type: string;
  readonly resource_id: string;
  readonly actor: { readonly type: string };
}

/** A parsed webhook body, discriminated on \`type\`. Verify the raw body with verifyWebhookSignature before parsing. */
export type WebhookEvent = {
  [T in WebhookEventType]: WebhookEnvelopeBase & { readonly type: T; readonly data: WebhookEventDataMap[T] };
}[WebhookEventType];
`;
  return out;
}

// ---------------------------------------------------------------------------------------------
// Customer error types (generated/errors.ts)
// ---------------------------------------------------------------------------------------------

function pascal(code) {
  return code
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

function errorDoc(text, indent) {
  if (!text) return '';
  const clean = String(text).replace(/\*\//g, '*\\/').replace(/\s+/g, ' ').trim();
  return `${indent}/** ${clean} */\n`;
}

function typesOf(schema) {
  if (schema.type === undefined) return [];
  return Array.isArray(schema.type) ? schema.type : [schema.type];
}

function errorType(schema, indent) {
  const types = typesOf(schema);
  if (types.length === 0) return 'unknown';
  const parts = types.map((type) => {
    switch (type) {
      case 'string':
        return Array.isArray(schema.enum)
          ? [...schema.enum.map((v) => JSON.stringify(v)), OPEN].join(' | ')
          : 'string';
      case 'integer':
      case 'number':
        return 'number';
      case 'boolean':
        return 'boolean';
      case 'null':
        return 'null';
      case 'array': {
        const item = schema.items ? errorType(schema.items, indent) : 'unknown';
        return `Array<${item}>`;
      }
      case 'object':
        return schema.properties ? objectType(schema, indent) : 'Record<string, unknown>';
      default:
        throw new Error(`unsupported details schema type ${type}`);
    }
  });
  return parts.join(' | ');
}

function objectType(schema, indent) {
  const inner = `${indent}  `;
  const required = new Set(schema.required ?? []);
  let out = '{\n';
  for (const [name, child] of Object.entries(schema.properties ?? {})) {
    out += errorDoc(child.description, inner);
    out += `${inner}${name}${required.has(name) ? '' : '?'}: ${errorType(child, inner)};\n`;
  }
  out += `${inner}[key: string]: unknown;\n`;
  out += `${indent}}`;
  return out;
}

/** The structural schema the runtime guard checks: no prose, no enums. */
function runtimeSchema(schema) {
  const out = {};
  const types = typesOf(schema);
  if (types.length > 0) out.type = types;
  if (Array.isArray(schema.required) && schema.required.length > 0) out.required = [...schema.required];
  if (schema.properties) {
    out.properties = {};
    for (const [name, child] of Object.entries(schema.properties)) out.properties[name] = runtimeSchema(child);
  }
  if (schema.items) out.items = runtimeSchema(schema.items);
  return out;
}

/**
 * The typed customer errors module from the customer error catalog: one entry per reviewed code,
 * `{ code, description, httpStatus, details }`, where `details` is the published details schema
 * or null.
 */
export function renderErrorTypes(catalog) {
  const codes = catalog.map(({ code }) => code);
  const typed = catalog.filter(({ details }) => details !== null);

  let out = '/** Generated from the XKOVA customer error catalog. Do not edit directly. */\n/* eslint-disable */\n\n';
  out +=
    '/**\n * Every reviewed customer error code this SDK release knows. The API may add a code in a\n' +
    ' * minor release, so `XKOVAApiError.code` remains a string.\n */\n';
  out += 'export const XKOVA_ERROR_CODES = [\n';
  for (const code of codes) out += `  ${JSON.stringify(code)},\n`;
  out += '] as const;\n\n';
  out += 'export type XKOVAErrorCode = (typeof XKOVA_ERROR_CODES)[number];\n\n';

  const seen = new Map();
  for (const error of typed) {
    const name = `${pascal(error.code)}Details`;
    const key = JSON.stringify(error.details);
    out += `/** \`details\` of \`${error.code}\` (HTTP ${error.httpStatus}). ${error.description.replace(/\*\//g, '*\\/')} */\n`;
    if (seen.has(key)) {
      out += `export type ${name} = ${seen.get(key)};\n\n`;
      continue;
    }
    seen.set(key, name);
    out += `export interface ${name} ${objectType(error.details, '')}\n\n`;
  }

  out += '/** The details type of every code with a published details schema. */\n';
  out += 'export interface XKOVAErrorDetailsByCode {\n';
  for (const error of typed) out += `  ${error.code}: ${pascal(error.code)}Details;\n`;
  out += '}\n\n';
  out += 'export type XKOVATypedErrorCode = keyof XKOVAErrorDetailsByCode;\n\n';

  out +=
    '/** Structural shape of a published details schema, checked at runtime by the SDK guards. */\n' +
    'export interface XKOVAErrorDetailSchema {\n' +
    '  readonly type?: readonly string[];\n' +
    '  readonly required?: readonly string[];\n' +
    '  readonly properties?: { readonly [name: string]: XKOVAErrorDetailSchema };\n' +
    '  readonly items?: XKOVAErrorDetailSchema;\n' +
    '}\n\n';
  out += 'export const XKOVA_ERROR_DETAIL_SCHEMAS: {\n  readonly [C in XKOVATypedErrorCode]: XKOVAErrorDetailSchema;\n} = {\n';
  for (const error of typed) {
    out += `  ${error.code}: ${JSON.stringify(runtimeSchema(error.details))},\n`;
  }
  out += '};\n';
  return out;
}

// ---------------------------------------------------------------------------------------------
// Public lifecycle module (generated/lifecycles.ts and lifecycles.generated.ts)
// ---------------------------------------------------------------------------------------------

/**
 * The public lifecycle module shipped in @xkova/sdk and @xkova/browser, before the Prettier pass.
 * Pure data and pure functions, no imports. Both packages receive byte-identical content.
 */
export function renderPublicLifecycles(lifecycles) {
  const json = (v) => JSON.stringify(v);
  const entry = (l) => [
    `  /** \`${l.key}\` */`,
    `  ${json(l.key)}: {`,
    `    states: ${json(l.states)},`,
    `    terminal: ${json(l.terminal)},`,
    `    success: ${json(l.success)},`,
    `    halted: ${json(l.halted)},`,
    `    presentation: ${json(l.presentation)},`,
    `  },`,
  ];
  return [
    `// Generated from the XKOVA lifecycle declarations. Do not edit directly.`,
    `/**`,
    ` * Public lifecycle metadata for XKOVA API status fields, with helpers that read it.`,
    ` *`,
    ` * Each entry is keyed by the status enum's name in the API reference, for example`,
    ` * \`PaymentStatus\` or \`StatusCanonical\`, and lists:`,
    ` * - \`states\`: every status value this release knows;`,
    ` * - \`terminal\`: values the resource never leaves on its own;`,
    ` * - \`success\`: values that mean the operation succeeded. A success value that is not terminal is`,
    ` *   provisional: the resource can still leave it (a confirmed payment can become reorg_detected);`,
    ` * - \`halted\`: non-terminal values from which the resource does not progress without an outside`,
    ` *   action, such as a staff review or recovery;`,
    ` * - \`presentation\`: a Title Case label, a tone and a short description for status badges.`,
    ` *`,
    ` * Versioning policy: adding a status value is a minor release; removing or renaming one is a`,
    ` * major release. Response status fields are typed \`KnownStatus | (string & {})\`, so a newer API`,
    ` * can return a value this release does not know. An unknown value is never success and never`,
    ` * terminal; handle it as "still in progress, check again", not as a failure or a completion.`,
    ` */`,
    ``,
    `export type LifecycleTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';`,
    ``,
    `export interface LifecyclePresentation {`,
    `  readonly label: string;`,
    `  readonly tone: LifecycleTone;`,
    `  readonly description?: string;`,
    `}`,
    ``,
    `export interface LifecycleMetadata {`,
    `  readonly states: readonly string[];`,
    `  readonly terminal: readonly string[];`,
    `  readonly success: readonly string[];`,
    `  readonly halted: readonly string[];`,
    `  readonly presentation: { readonly [state: string]: LifecyclePresentation };`,
    `}`,
    ``,
    `export const LIFECYCLES = {`,
    ...lifecycles.flatMap(entry),
    `} as const satisfies { readonly [name: string]: LifecycleMetadata };`,
    ``,
    `/** A lifecycle key, for example \`'PaymentStatus'\`. */`,
    `export type LifecycleName = keyof typeof LIFECYCLES;`,
    `/** The status values this release knows for one lifecycle. */`,
    `export type KnownStatus<L extends LifecycleName> = (typeof LIFECYCLES)[L]['states'][number];`,
    `/** A response status: a known value, or a value added by a newer API release. */`,
    `export type LifecycleStatus<L extends LifecycleName> = KnownStatus<L> | (string & {});`,
    `/**`,
    ` * How a status value reads for a caller waiting on the resource:`,
    ` * \`succeeded\` (a success value; check isTerminal for whether it is final), \`failed\` (terminal`,
    ` * without success), \`halted\` (needs an outside action), \`in_progress\`, or \`unknown\` (a value this`,
    ` * release does not know, never success and never terminal).`,
    ` */`,
    `export type StatusOutcome = 'succeeded' | 'failed' | 'halted' | 'in_progress' | 'unknown';`,
    ``,
    `function lifecycleMetadata(lifecycle: LifecycleName): LifecycleMetadata {`,
    `  if (typeof lifecycle !== 'string' || !Object.prototype.hasOwnProperty.call(LIFECYCLES, lifecycle))`,
    `    throw new TypeError(\`Unknown XKOVA lifecycle: \${String(lifecycle)}\`);`,
    `  return LIFECYCLES[lifecycle];`,
    `}`,
    ``,
    `function includes(values: readonly string[], value: unknown): value is string {`,
    `  return typeof value === 'string' && values.includes(value);`,
    `}`,
    ``,
    `/** True when this release knows the value for the lifecycle. */`,
    `export function isKnownStatus<L extends LifecycleName>(`,
    `  lifecycle: L,`,
    `  value: unknown,`,
    `): value is KnownStatus<L> {`,
    `  return includes(lifecycleMetadata(lifecycle).states, value);`,
    `}`,
    ``,
    `/** True for a known terminal value. An unknown value is never terminal. */`,
    `export function isTerminal(lifecycle: LifecycleName, value: unknown): boolean {`,
    `  return includes(lifecycleMetadata(lifecycle).terminal, value);`,
    `}`,
    ``,
    `/** True for a known success value, final or provisional. An unknown value is never success. */`,
    `export function isSuccess(lifecycle: LifecycleName, value: unknown): boolean {`,
    `  return includes(lifecycleMetadata(lifecycle).success, value);`,
    `}`,
    ``,
    `/**`,
    ` * True for a success value the resource can still leave, for example a confirmed payment that a`,
    ` * chain reorganization moves to reorg_detected. Treat it as success that is not yet final.`,
    ` */`,
    `export function isProvisionalSuccess(lifecycle: LifecycleName, value: unknown): boolean {`,
    `  const metadata = lifecycleMetadata(lifecycle);`,
    `  return includes(metadata.success, value) && !includes(metadata.terminal, value);`,
    `}`,
    ``,
    `/** True for a known non-terminal value that does not progress without an outside action. */`,
    `export function isHalted(lifecycle: LifecycleName, value: unknown): boolean {`,
    `  return includes(lifecycleMetadata(lifecycle).halted, value);`,
    `}`,
    ``,
    `/** Classify a status value for a caller waiting on the resource. */`,
    `export function statusOutcome(lifecycle: LifecycleName, value: unknown): StatusOutcome {`,
    `  const metadata = lifecycleMetadata(lifecycle);`,
    `  if (!includes(metadata.states, value)) return 'unknown';`,
    `  if (includes(metadata.success, value)) return 'succeeded';`,
    `  if (includes(metadata.terminal, value)) return 'failed';`,
    `  if (includes(metadata.halted, value)) return 'halted';`,
    `  return 'in_progress';`,
    `}`,
    ``,
    `/** The badge label, tone and description for a known value, or undefined for an unknown one. */`,
    `export function statusPresentation(`,
    `  lifecycle: LifecycleName,`,
    `  value: unknown,`,
    `): LifecyclePresentation | undefined {`,
    `  const metadata = lifecycleMetadata(lifecycle);`,
    `  return includes(metadata.states, value) &&`,
    `    Object.prototype.hasOwnProperty.call(metadata.presentation, value)`,
    `    ? metadata.presentation[value]`,
    `    : undefined;`,
    `}`,
    ``,
  ].join('\n');
}
