import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../..");
const outputPath = path.join(repoRoot, "packages/site/src/data/api-model.json");

export interface DocParam {
  description: string;
  name: string;
  optional?: boolean;
  type?: string;
}

export interface DocMember {
  description: string;
  name: string;
  signature: string;
}

export interface LibExportEntry {
  anchor: string;
  examples: string[];
  group: string;
  kind: "class" | "const" | "function" | "interface";
  members: DocMember[];
  name: string;
  params: DocParam[];
  returnType?: string;
  returns?: string;
  signature: string;
  source: { file: string; line: number };
  summary: string;
  throws?: string;
  valueType?: string;
}

export interface WcAttributeEntry {
  anchor: string;
  defaultValue?: string;
  description: string;
  name: string;
  type: string;
}

export interface WcNamedEntry {
  anchor: string;
  description: string;
  name: string;
  params?: DocParam[];
  returnType?: string;
  signature?: string;
}

export interface ApiModel {
  lib: {
    exports: LibExportEntry[];
    package: "@social-embed/lib";
  };
  wc: {
    attributes: WcAttributeEntry[];
    className: "OEmbedElement";
    cssProps: WcNamedEntry[];
    examples: string[];
    methods: WcNamedEntry[];
    package: "@social-embed/wc";
    properties: WcNamedEntry[];
    slots: WcNamedEntry[];
    source: { file: string; line: number };
    staticDefaults: WcNamedEntry[];
    summary: string;
    tagName: "o-embed";
  };
}

function relSource(decl: ts.Node): { file: string; line: number } {
  const sf = decl.getSourceFile();
  const { line } = sf.getLineAndCharacterOfPosition(decl.getStart(sf));
  return {
    file: path.relative(repoRoot, sf.fileName).replaceAll("\\", "/"),
    line: line + 1,
  };
}

function extractExamplesFromTags(tags: readonly ts.JSDocTagInfo[]): string[] {
  const examples: string[] = [];
  for (const tag of tags) {
    if (tag.name !== "example") continue;
    const text = ts.displayPartsToString(tag.text).trim();
    if (!text) continue;
    const fence = /```[a-zA-Z]*\n([\s\S]*?)```/.exec(text);
    examples.push((fence ? fence[1] : text).trim());
  }
  return examples;
}

function tagText(
  tags: readonly ts.JSDocTagInfo[],
  name: string,
): string | undefined {
  const tag = tags.find((t) => t.name === name);
  const text = tag ? ts.displayPartsToString(tag.text).trim() : "";
  return text || undefined;
}

function rawJsDocTags(node: ts.Node): Array<{ name: string; text: string }> {
  const docs = ts.getJSDocTags(node);
  return docs.map((tag) => ({
    name: tag.tagName.text,
    text: (typeof tag.comment === "string"
      ? tag.comment
      : (ts.getTextOfJSDocComment(tag.comment) ?? "")
    ).trim(),
  }));
}

function groupForSource(relFile: string, name: string): string {
  if (relFile.endsWith("/youtube.ts")) return "YouTube";
  if (relFile.endsWith("/spotify.ts")) return "Spotify";
  if (relFile.endsWith("/vimeo.ts")) return "Vimeo";
  if (relFile.endsWith("/dailymotion.ts")) return "DailyMotion";
  if (relFile.endsWith("/loom.ts")) return "Loom";
  if (relFile.endsWith("/edpuzzle.ts")) return "EdPuzzle";
  if (relFile.endsWith("/wistia.ts")) return "Wistia";
  if (
    name === "convertUrlToEmbedUrl" ||
    name === "getProviderFromUrl" ||
    name === "isValidUrl"
  ) {
    return "Universal";
  }
  return "Registry & Types";
}

function inferLibKind(
  sym: ts.Symbol,
  decl: ts.Declaration | undefined,
  checker: ts.TypeChecker,
): LibExportEntry["kind"] {
  if (decl && ts.isInterfaceDeclaration(decl)) return "interface";
  if (decl && ts.isClassDeclaration(decl)) return "class";
  if (decl && ts.isFunctionDeclaration(decl)) return "function";
  if (decl && ts.isVariableDeclaration(decl) && decl.initializer) {
    if (
      ts.isArrowFunction(decl.initializer) ||
      ts.isFunctionExpression(decl.initializer)
    ) {
      return "function";
    }
  }
  const type = checker.getTypeOfSymbol(sym);
  if (type.getCallSignatures().length > 0) return "function";
  return "const";
}

function extractMembers(
  type: ts.Type,
  checker: ts.TypeChecker,
  node: ts.Node,
): DocMember[] {
  const members: DocMember[] = [];
  for (const prop of type.getProperties()) {
    const propDecl = prop.valueDeclaration ?? prop.declarations?.[0];
    if (!propDecl) continue;
    const modifiers = ts.canHaveModifiers(propDecl)
      ? ts.getModifiers(propDecl)
      : undefined;
    if (
      modifiers?.some(
        (m) =>
          m.kind === ts.SyntaxKind.PrivateKeyword ||
          m.kind === ts.SyntaxKind.ProtectedKeyword,
      )
    ) {
      continue;
    }
    const propType = checker.getTypeOfSymbolAtLocation(prop, node);
    const sig = checker.typeToString(propType, node);
    const doc = ts
      .displayPartsToString(prop.getDocumentationComment(checker))
      .trim();
    members.push({
      description: doc,
      name: prop.getName(),
      signature: `${prop.getName()}: ${sig}`,
    });
  }
  return members.sort((a, b) => a.name.localeCompare(b.name));
}

function extractLibModel(): ApiModel["lib"] {
  const entryPath = path.join(repoRoot, "packages/lib/src/index.ts");
  const program = ts.createProgram([entryPath], {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    target: ts.ScriptTarget.ES2022,
  });
  const checker = program.getTypeChecker();
  const sourceFile = program.getSourceFile(entryPath);
  if (!sourceFile) {
    throw new Error(`Could not load ${entryPath}`);
  }
  const moduleSymbol = checker.getSymbolAtLocation(sourceFile);
  if (!moduleSymbol) {
    throw new Error(`Could not resolve module symbol for ${entryPath}`);
  }

  const exportedSymbols = checker.getExportsOfModule(moduleSymbol);
  const exports: LibExportEntry[] = [];

  for (const exported of exportedSymbols) {
    const sym =
      exported.flags & ts.SymbolFlags.Alias
        ? checker.getAliasedSymbol(exported)
        : exported;
    const name = exported.getName();
    const decl = sym.valueDeclaration ?? sym.declarations?.[0];
    if (!decl) continue;

    const kind = inferLibKind(sym, decl, checker);
    const source = relSource(decl);
    const summary = ts
      .displayPartsToString(sym.getDocumentationComment(checker))
      .trim();
    const tags = sym.getJsDocTags(checker);
    const type =
      kind === "interface"
        ? checker.getDeclaredTypeOfSymbol(sym)
        : checker.getTypeOfSymbolAtLocation(sym, decl);

    let signature = "";
    let returnType: string | undefined;
    let valueType: string | undefined;
    const params: DocParam[] = [];
    if (kind === "function") {
      const callSig = type.getCallSignatures()[0];
      if (callSig) {
        signature = `function ${name}${checker.signatureToString(callSig, decl)}`;
        returnType = checker.typeToString(callSig.getReturnType(), decl);
        const paramDocs = new Map<string, string>();
        for (const tag of tags) {
          if (tag.name !== "param") continue;
          const raw = ts.displayPartsToString(tag.text).trim();
          const match = /^([A-Za-z0-9_$]+)\s*(?:-\s*)?([\s\S]*)$/.exec(raw);
          if (match) {
            paramDocs.set(match[1], match[2].trim());
          }
        }
        for (const param of callSig.getParameters()) {
          const pName = param.getName();
          const pDecl = param.valueDeclaration;
          const optional = Boolean(
            pDecl &&
            ts.isParameter(pDecl) &&
            (pDecl.questionToken || pDecl.initializer),
          );
          const pType = checker.typeToString(
            checker.getTypeOfSymbolAtLocation(param, decl),
            decl,
          );
          params.push({
            description: paramDocs.get(pName) ?? "",
            name: pName,
            ...(optional ? { optional: true } : {}),
            type: pType,
          });
        }
      } else {
        signature = `function ${name}: ${checker.typeToString(type, decl)}`;
      }
    } else if (kind === "interface") {
      signature = `interface ${name}`;
    } else if (kind === "class") {
      signature = `class ${name}`;
    } else {
      const typeStr = checker.typeToString(
        type,
        decl,
        ts.TypeFormatFlags.NoTruncation,
      );
      valueType = typeStr;
      signature = `const ${name}: ${typeStr}`;
    }

    const members =
      kind === "interface" || kind === "class"
        ? extractMembers(
            kind === "class" ? checker.getDeclaredTypeOfSymbol(sym) : type,
            checker,
            decl,
          )
        : [];

    exports.push({
      anchor: name,
      examples: extractExamplesFromTags(tags),
      group: groupForSource(source.file, name),
      kind,
      members,
      name,
      params,
      ...(returnType ? { returnType } : {}),
      returns: tagText(tags, "returns"),
      signature,
      source,
      summary,
      throws: tagText(tags, "throws"),
      ...(valueType ? { valueType } : {}),
    });
  }

  exports.sort((a, b) => {
    const groupOrder = [
      "Universal",
      "Registry & Types",
      "YouTube",
      "Spotify",
      "Vimeo",
      "DailyMotion",
      "Loom",
      "EdPuzzle",
      "Wistia",
    ];
    const gDiff = groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group);
    if (gDiff !== 0) return gDiff;
    return a.name.localeCompare(b.name);
  });

  return { exports, package: "@social-embed/lib" };
}

function parseNamedTag(raw: string): { description: string; name: string } {
  const match = /^(\S+)\s*-\s*([\s\S]*)$/.exec(raw.trim());
  if (match) {
    return { description: match[2].trim(), name: match[1] };
  }
  const clean = raw.replace(/^-\s*/, "").trim();
  return { description: clean, name: "default" };
}

function extractWcModel(): ApiModel["wc"] {
  const entryPath = path.join(repoRoot, "packages/wc/src/OEmbedElement.ts");
  const program = ts.createProgram([entryPath], {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    target: ts.ScriptTarget.ES2022,
  });
  const checker = program.getTypeChecker();
  const sourceFile = program.getSourceFile(entryPath);
  if (!sourceFile) {
    throw new Error(`Could not load ${entryPath}`);
  }
  const moduleSymbol = checker.getSymbolAtLocation(sourceFile);
  if (!moduleSymbol) {
    throw new Error(`Could not resolve module symbol for ${entryPath}`);
  }
  const classExport = checker
    .getExportsOfModule(moduleSymbol)
    .find((s) => s.getName() === "OEmbedElement");
  const classDecl = classExport?.valueDeclaration;
  if (!classDecl || !ts.isClassDeclaration(classDecl)) {
    throw new Error("Could not find OEmbedElement class declaration");
  }

  const summary = ts
    .displayPartsToString(classExport.getDocumentationComment(checker))
    .trim();
  const classTags = classExport.getJsDocTags(checker);
  const rawTags = rawJsDocTags(classDecl);

  const attrNames = new Set<string>();
  for (const member of classDecl.members) {
    if (
      ts.isPropertyDeclaration(member) &&
      ts
        .getModifiers(member)
        ?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword) &&
      ts.isIdentifier(member.name) &&
      member.name.text === "properties" &&
      member.initializer &&
      ts.isObjectLiteralExpression(member.initializer)
    ) {
      for (const prop of member.initializer.properties) {
        if (ts.isPropertyAssignment(prop) && ts.isIdentifier(prop.name)) {
          attrNames.add(prop.name.text);
        }
      }
    }
  }

  const attributes: WcAttributeEntry[] = [];
  const properties: WcNamedEntry[] = [];
  const staticDefaults: WcNamedEntry[] = [];
  const methods: WcNamedEntry[] = [];

  for (const member of classDecl.members) {
    const mods = ts.canHaveModifiers(member)
      ? ts.getModifiers(member)
      : undefined;
    if (
      mods?.some(
        (m) =>
          m.kind === ts.SyntaxKind.PrivateKeyword ||
          m.kind === ts.SyntaxKind.ProtectedKeyword,
      )
    ) {
      continue;
    }
    const isStatic =
      mods?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword) ?? false;
    if (!member.name || !ts.isIdentifier(member.name)) continue;
    const name = member.name.text;
    const sym = checker.getSymbolAtLocation(member.name);
    const description = sym
      ? ts.displayPartsToString(sym.getDocumentationComment(checker)).trim()
      : "";

    if (ts.isPropertyDeclaration(member)) {
      const type = sym
        ? checker.typeToString(
            checker.getTypeOfSymbolAtLocation(sym, member),
            member,
          )
        : "unknown";
      const defaultValue = member.initializer?.getText(sourceFile);
      if (isStatic && name.endsWith("DefaultDimensions")) {
        staticDefaults.push({
          anchor: `default-${name}`,
          description,
          name,
          signature: defaultValue
            ? `static ${name} = ${defaultValue}`
            : `static ${name}: ${type}`,
        });
      } else if (!isStatic && attrNames.has(name)) {
        attributes.push({
          anchor: `attr-${name}`,
          defaultValue,
          description,
          name,
          type,
        });
      } else if (!isStatic) {
        properties.push({
          anchor: `prop-${name}`,
          description,
          name,
          signature: `${name}: ${type}`,
        });
      }
    } else if (ts.isMethodDeclaration(member) && !isStatic) {
      const sig = checker.getSignatureFromDeclaration(member);
      const signature = sig
        ? `${name}${checker.signatureToString(sig, member)}`
        : `${name}()`;
      const methodReturnType = sig
        ? checker.typeToString(sig.getReturnType(), member)
        : undefined;
      const methodParams: DocParam[] = sig
        ? sig.getParameters().map((param) => {
            const pDecl = param.valueDeclaration;
            const optional = Boolean(
              pDecl &&
              ts.isParameter(pDecl) &&
              (pDecl.questionToken || pDecl.initializer),
            );
            return {
              description: "",
              name: param.getName(),
              ...(optional ? { optional: true } : {}),
              type: checker.typeToString(
                checker.getTypeOfSymbolAtLocation(param, member),
                member,
              ),
            };
          })
        : [];
      methods.push({
        anchor: `method-${name}`,
        description,
        name,
        ...(methodParams.length > 0 ? { params: methodParams } : {}),
        ...(methodReturnType ? { returnType: methodReturnType } : {}),
        signature,
      });
    }
  }

  const slots: WcNamedEntry[] = rawTags
    .filter((t) => t.name === "slot")
    .map((t) => {
      const parsed = parseNamedTag(t.text);
      return {
        anchor: `slot-${parsed.name}`,
        description: parsed.description,
        name: parsed.name,
      };
    });

  const cssProps: WcNamedEntry[] = rawTags
    .filter((t) => t.name === "cssprop")
    .map((t) => {
      const parsed = parseNamedTag(t.text);
      return {
        anchor: `css-${parsed.name.replace(/^--/, "")}`,
        description: parsed.description,
        name: parsed.name,
      };
    });

  attributes.sort((a, b) => a.name.localeCompare(b.name));
  properties.sort((a, b) => a.name.localeCompare(b.name));
  staticDefaults.sort((a, b) => a.name.localeCompare(b.name));
  methods.sort((a, b) => a.name.localeCompare(b.name));

  return {
    attributes,
    className: "OEmbedElement",
    cssProps,
    examples: extractExamplesFromTags(classTags),
    methods,
    package: "@social-embed/wc",
    properties,
    slots,
    source: relSource(classDecl),
    staticDefaults,
    summary,
    tagName: "o-embed",
  };
}

const model: ApiModel = {
  lib: extractLibModel(),
  wc: extractWcModel(),
};

const serialized = `${JSON.stringify(model, null, 2)}\n`;
const checkOnly = process.argv.includes("--check");

if (checkOnly) {
  const existing = readFileSync(outputPath, "utf8");
  const normalizedExisting = JSON.stringify(JSON.parse(existing));
  const normalizedModel = JSON.stringify(model);
  if (normalizedExisting !== normalizedModel) {
    console.error(
      "api-model.json is out of date. Run: node scripts/api-docs/extract.ts",
    );
    process.exit(1);
  }
  console.log(
    `api-model check: ok (${model.lib.exports.length} lib exports, ${model.wc.attributes.length} wc attrs, ${model.wc.cssProps.length} css props)`,
  );
} else {
  mkdirSync(path.dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, serialized);
  console.log(
    `Wrote ${path.relative(repoRoot, outputPath)} (${model.lib.exports.length} lib exports, ${model.wc.attributes.length} wc attrs, ${model.wc.cssProps.length} css props)`,
  );
}
