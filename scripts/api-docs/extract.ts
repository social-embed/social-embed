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

export interface DocExample {
  code: string;
  lang?: string;
}

export interface DocMember {
  description: string;
  examples: DocExample[];
  kind: "method" | "property";
  name: string;
  params: DocParam[];
  remarks?: string;
  returnType?: string;
  returns?: string;
  signature: string;
  source: { file: string; line: number };
  throws?: string;
  valueType?: string;
}

export interface LibExportEntry {
  anchor: string;
  examples: DocExample[];
  group: string;
  kind: "class" | "const" | "function" | "interface" | "type";
  members: DocMember[];
  name: string;
  params: DocParam[];
  remarks?: string;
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
  examples: DocExample[];
  name: string;
  remarks?: string;
  source: { file: string; line: number };
  type: string;
}

export interface WcNamedEntry {
  anchor: string;
  defaultValue?: string;
  description: string;
  examples: DocExample[];
  name: string;
  params?: DocParam[];
  provider?: string;
  remarks?: string;
  returnType?: string;
  returns?: string;
  signature?: string;
  source?: { file: string; line: number };
  throws?: string;
  valueType?: string;
}

export interface WcTypeEntry {
  anchor: string;
  examples: DocExample[];
  kind: "interface" | "type";
  members: DocMember[];
  name: string;
  remarks?: string;
  signature: string;
  source: { file: string; line: number };
  summary: string;
  valueType?: string;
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
    examples: DocExample[];
    methods: WcNamedEntry[];
    package: "@social-embed/wc";
    properties: WcNamedEntry[];
    remarks?: string;
    slots: WcNamedEntry[];
    source: { file: string; line: number };
    staticDefaults: WcNamedEntry[];
    summary: string;
    tagName: "o-embed";
    types: WcTypeEntry[];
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

function extractExamplesFromTags(
  tags: readonly ts.JSDocTagInfo[],
  defaultLang = "ts",
): DocExample[] {
  const examples: DocExample[] = [];
  for (const tag of tags) {
    if (tag.name !== "example") continue;
    const text = ts.displayPartsToString(tag.text).trim();
    if (!text) continue;
    const fence = /```([a-zA-Z]*)\n([\s\S]*?)```/.exec(text);
    if (fence) {
      const lang = fence[1]?.trim().toLowerCase() || defaultLang;
      examples.push({ code: fence[2].trim(), lang });
    } else {
      const lang = text.trimStart().startsWith("<") ? "html" : defaultLang;
      examples.push({ code: text, lang });
    }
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
    name === "isValidUrl" ||
    name === "resolveProviderEmbedUrl"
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
  if (decl && ts.isTypeAliasDeclaration(decl)) return "type";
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

function inferProviderFromName(name: string): string | undefined {
  const lower = name.toLowerCase();
  if (lower.includes("youtube")) return "youtube";
  if (lower.includes("spotify")) return "spotify";
  if (lower.includes("vimeo")) return "vimeo";
  if (lower.includes("dailymotion")) return "dailymotion";
  if (lower.includes("loom")) return "loom";
  if (lower.includes("edpuzzle")) return "edpuzzle";
  if (lower.includes("wistia")) return "wistia";
  return undefined;
}

function extractParamDocs(
  tags: readonly ts.JSDocTagInfo[],
): Map<string, string> {
  const paramDocs = new Map<string, string>();
  for (const tag of tags) {
    if (tag.name !== "param") continue;
    const raw = ts.displayPartsToString(tag.text).trim();
    const match = /^([A-Za-z0-9_$]+)\s*(?:-\s*)?([\s\S]*)$/.exec(raw);
    if (match) {
      paramDocs.set(match[1], match[2].trim());
    }
  }
  return paramDocs;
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
    const name = prop.getName();
    const propType = checker.getTypeOfSymbolAtLocation(prop, node);
    const callSig = propType.getCallSignatures()[0];
    const isMethod =
      ts.isMethodDeclaration(propDecl) ||
      ts.isMethodSignature(propDecl) ||
      Boolean(callSig);
    const tags = prop.getJsDocTags(checker);
    const doc = ts
      .displayPartsToString(prop.getDocumentationComment(checker))
      .trim();

    let signature = `${name}: ${checker.typeToString(propType, node)}`;
    let returnType: string | undefined;
    let valueType: string | undefined;
    const params: DocParam[] = [];
    if (isMethod && callSig) {
      const paramDocs = extractParamDocs(tags);
      signature = `${name}${checker.signatureToString(callSig, propDecl)}`;
      returnType = checker.typeToString(callSig.getReturnType(), propDecl);
      for (const param of callSig.getParameters()) {
        const pName = param.getName();
        const pDecl = param.valueDeclaration;
        const optional = Boolean(
          pDecl &&
          ts.isParameter(pDecl) &&
          (pDecl.questionToken || pDecl.initializer),
        );
        params.push({
          description: paramDocs.get(pName) ?? "",
          name: pName,
          ...(optional ? { optional: true } : {}),
          type: checker.typeToString(
            checker.getTypeOfSymbolAtLocation(param, propDecl),
            propDecl,
          ),
        });
      }
    } else {
      valueType = checker.typeToString(
        propType,
        propDecl,
        ts.TypeFormatFlags.NoTruncation,
      );
      signature = `${name}: ${valueType}`;
    }

    const memberRemarks = tagText(tags, "remarks");
    members.push({
      description: doc,
      examples: extractExamplesFromTags(tags, "ts"),
      kind: isMethod ? "method" : "property",
      name,
      params,
      ...(memberRemarks ? { remarks: memberRemarks } : {}),
      ...(returnType ? { returnType } : {}),
      ...(tagText(tags, "returns")
        ? { returns: tagText(tags, "returns") }
        : {}),
      signature,
      source: relSource(propDecl),
      ...(tagText(tags, "throws") ? { throws: tagText(tags, "throws") } : {}),
      ...(valueType ? { valueType } : {}),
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
      kind === "interface" || kind === "type"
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
        const paramDocs = extractParamDocs(tags);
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
    } else if (kind === "type") {
      const typeStr = checker.typeToString(
        type,
        decl,
        ts.TypeFormatFlags.NoTruncation,
      );
      valueType = typeStr;
      signature = `type ${name} = ${typeStr}`;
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

    const expRemarks = tagText(tags, "remarks");
    exports.push({
      anchor: name,
      examples: extractExamplesFromTags(tags, "ts"),
      group: groupForSource(source.file, name),
      kind,
      members,
      name,
      params,
      ...(expRemarks ? { remarks: expRemarks } : {}),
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
    const memberTags = sym ? sym.getJsDocTags(checker) : [];
    const memberSource = relSource(member);
    const provider = inferProviderFromName(name);
    const memberExamples = extractExamplesFromTags(memberTags, "html");
    const memberRemarks = tagText(memberTags, "remarks");
    const memberReturns = tagText(memberTags, "returns");
    const memberThrows = tagText(memberTags, "throws");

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
          ...(defaultValue ? { defaultValue } : {}),
          description,
          examples: memberExamples,
          name,
          ...(provider ? { provider } : {}),
          ...(memberRemarks ? { remarks: memberRemarks } : {}),
          signature: defaultValue
            ? `static ${name}: ${type} = ${defaultValue}`
            : `static ${name}: ${type}`,
          source: memberSource,
          valueType: type,
        });
      } else if (!isStatic && attrNames.has(name)) {
        attributes.push({
          anchor: `attr-${name}`,
          defaultValue,
          description,
          examples: memberExamples,
          name,
          ...(memberRemarks ? { remarks: memberRemarks } : {}),
          source: memberSource,
          type,
        });
      } else if (!isStatic) {
        properties.push({
          anchor: `prop-${name}`,
          description,
          examples: memberExamples,
          name,
          ...(memberRemarks ? { remarks: memberRemarks } : {}),
          signature: `${name}: ${type}`,
          source: memberSource,
        });
      }
    } else if (ts.isGetAccessorDeclaration(member) && !isStatic) {
      const returnType = member.type
        ? member.type.getText(sourceFile)
        : sym
          ? checker.typeToString(
              checker.getTypeOfSymbolAtLocation(sym, member),
              member,
            )
          : "unknown";
      if (attrNames.has(name)) {
        const defaultValue = tagText(memberTags, "defaultValue")?.replace(
          /^`|`$/g,
          "",
        );
        attributes.push({
          anchor: `attr-${name}`,
          ...(defaultValue ? { defaultValue } : {}),
          description,
          examples: memberExamples,
          name,
          ...(memberRemarks ? { remarks: memberRemarks } : {}),
          source: memberSource,
          type: returnType,
        });
      } else {
        properties.push({
          anchor: `prop-${name}`,
          description,
          examples: memberExamples,
          name,
          ...(memberRemarks ? { remarks: memberRemarks } : {}),
          signature: `readonly ${name}: ${returnType}`,
          source: memberSource,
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
      const paramDocs = extractParamDocs(memberTags);
      const methodParams: DocParam[] = sig
        ? sig.getParameters().map((param) => {
            const pDecl = param.valueDeclaration;
            const optional = Boolean(
              pDecl &&
              ts.isParameter(pDecl) &&
              (pDecl.questionToken || pDecl.initializer),
            );
            return {
              description: paramDocs.get(param.getName()) ?? "",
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
        examples: memberExamples,
        name,
        ...(methodParams.length > 0 ? { params: methodParams } : {}),
        ...(provider ? { provider } : {}),
        ...(memberRemarks ? { remarks: memberRemarks } : {}),
        ...(methodReturnType ? { returnType: methodReturnType } : {}),
        ...(memberReturns ? { returns: memberReturns } : {}),
        signature,
        source: memberSource,
        ...(memberThrows ? { throws: memberThrows } : {}),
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
        examples: [],
        name: parsed.name,
        source: relSource(classDecl),
      };
    });

  const cssProps: WcNamedEntry[] = rawTags
    .filter((t) => t.name === "cssprop")
    .map((t) => {
      const parsed = parseNamedTag(t.text);
      return {
        anchor: `css-${parsed.name.replace(/^--/, "")}`,
        description: parsed.description,
        examples: [],
        name: parsed.name,
        source: relSource(classDecl),
      };
    });

  attributes.sort((a, b) => a.name.localeCompare(b.name));
  properties.sort((a, b) => a.name.localeCompare(b.name));
  staticDefaults.sort((a, b) => a.name.localeCompare(b.name));
  methods.sort((a, b) => a.name.localeCompare(b.name));

  const types: WcTypeEntry[] = [];
  for (const exported of checker.getExportsOfModule(moduleSymbol)) {
    const exportedName = exported.getName();
    if (exportedName === "OEmbedElement") continue;
    const sym =
      exported.flags & ts.SymbolFlags.Alias
        ? checker.getAliasedSymbol(exported)
        : exported;
    const decl = sym.valueDeclaration ?? sym.declarations?.[0];
    if (!decl) continue;
    const declSource = relSource(decl);
    if (declSource.file.startsWith("packages/lib/")) continue;
    if (!ts.isInterfaceDeclaration(decl) && !ts.isTypeAliasDeclaration(decl)) {
      continue;
    }
    const kind: WcTypeEntry["kind"] = ts.isInterfaceDeclaration(decl)
      ? "interface"
      : "type";
    const tags = sym.getJsDocTags(checker);
    const typeRemarks = tagText(tags, "remarks");
    const typeSummary = ts
      .displayPartsToString(sym.getDocumentationComment(checker))
      .trim();
    const declaredType = checker.getDeclaredTypeOfSymbol(sym);
    const valueType =
      kind === "type"
        ? checker.typeToString(
            declaredType,
            decl,
            ts.TypeFormatFlags.NoTruncation,
          )
        : undefined;
    const signature =
      kind === "interface"
        ? `interface ${exportedName}`
        : `type ${exportedName} = ${valueType}`;
    const members =
      kind === "interface" ? extractMembers(declaredType, checker, decl) : [];

    types.push({
      anchor: exportedName,
      examples: extractExamplesFromTags(tags, "ts"),
      kind,
      members,
      name: exportedName,
      ...(typeRemarks ? { remarks: typeRemarks } : {}),
      signature,
      source: relSource(decl),
      summary: typeSummary,
      ...(valueType ? { valueType } : {}),
    });
  }
  types.sort((a, b) => a.name.localeCompare(b.name));

  const classRemarks = tagText(classTags, "remarks");
  return {
    attributes,
    className: "OEmbedElement",
    cssProps,
    examples: extractExamplesFromTags(classTags, "html"),
    methods,
    package: "@social-embed/wc",
    properties,
    ...(classRemarks ? { remarks: classRemarks } : {}),
    slots,
    source: relSource(classDecl),
    staticDefaults,
    summary,
    tagName: "o-embed",
    types,
  };
}

const model: ApiModel = {
  lib: extractLibModel(),
  wc: extractWcModel(),
};

function validateJsDocLinks(api: ApiModel): void {
  const known = new Set<string>();
  for (const exp of api.lib.exports) {
    known.add(exp.name);
    for (const m of exp.members) {
      known.add(`${exp.name}.${m.name}`);
      known.add(`${exp.name}.${m.name}()`);
    }
  }
  known.add(api.wc.className);
  known.add(`<${api.wc.tagName}>`);
  for (const m of api.wc.methods) {
    known.add(`${api.wc.className}.${m.name}`);
    known.add(`${api.wc.className}.${m.name}()`);
  }
  for (const a of api.wc.attributes) {
    known.add(`${api.wc.className}.${a.name}`);
  }
  for (const p of api.wc.properties) {
    known.add(`${api.wc.className}.${p.name}`);
  }
  for (const d of api.wc.staticDefaults) {
    known.add(`${api.wc.className}.${d.name}`);
  }
  for (const c of api.wc.cssProps) {
    known.add(c.name);
  }
  for (const t of api.wc.types) {
    known.add(t.name);
    for (const m of t.members) {
      known.add(`${t.name}.${m.name}`);
      if (m.kind === "method") {
        known.add(`${t.name}.${m.name}()`);
      }
    }
  }

  const linkRe = /\{@link(?:plain|code)?\s+([^}\s|]+)(?:[\s|][^}]*)?\}/g;
  const broken: string[] = [];
  const checkText = (text: string | undefined, owner: string, ctx?: string) => {
    if (!text) return;
    for (const match of text.matchAll(linkRe)) {
      const target = (match[1] ?? "").trim();
      if (!target || /^https?:\/\//i.test(target)) continue;
      const clean = target.replace(/\(\)$/, "");
      if (known.has(clean) || (ctx && known.has(`${ctx}.${clean}`))) continue;
      broken.push(`${owner}: unresolved {@link ${target}}`);
    }
  };

  for (const exp of api.lib.exports) {
    checkText(exp.summary, `lib:${exp.name}`);
    checkText(exp.remarks, `lib:${exp.name}@remarks`);
    checkText(exp.returns, `lib:${exp.name}@returns`);
    checkText(exp.throws, `lib:${exp.name}@throws`);
    for (const p of exp.params) {
      checkText(p.description, `lib:${exp.name}@param ${p.name}`, exp.name);
    }
    for (const m of exp.members) {
      checkText(m.description, `lib:${exp.name}.${m.name}`, exp.name);
      checkText(m.remarks, `lib:${exp.name}.${m.name}@remarks`, exp.name);
      checkText(m.returns, `lib:${exp.name}.${m.name}@returns`, exp.name);
      checkText(m.throws, `lib:${exp.name}.${m.name}@throws`, exp.name);
      for (const p of m.params) {
        checkText(
          p.description,
          `lib:${exp.name}.${m.name}@param ${p.name}`,
          exp.name,
        );
      }
    }
  }
  checkText(api.wc.summary, `wc:${api.wc.className}`, api.wc.className);
  checkText(api.wc.remarks, `wc:${api.wc.className}@remarks`, api.wc.className);
  for (const a of api.wc.attributes) {
    checkText(a.description, `wc:${a.name}`, api.wc.className);
    checkText(a.remarks, `wc:${a.name}@remarks`, api.wc.className);
  }
  for (const p of api.wc.properties) {
    checkText(p.description, `wc:${p.name}`, api.wc.className);
    checkText(p.remarks, `wc:${p.name}@remarks`, api.wc.className);
  }
  for (const d of api.wc.staticDefaults) {
    checkText(d.description, `wc:${d.name}`, api.wc.className);
    checkText(d.remarks, `wc:${d.name}@remarks`, api.wc.className);
  }
  for (const s of api.wc.slots) {
    checkText(s.description, `wc:slot:${s.name}`, api.wc.className);
  }
  for (const c of api.wc.cssProps) {
    checkText(c.description, `wc:css:${c.name}`, api.wc.className);
  }
  for (const m of api.wc.methods) {
    checkText(m.description, `wc:${m.name}`, api.wc.className);
    checkText(m.remarks, `wc:${m.name}@remarks`, api.wc.className);
    checkText(m.returns, `wc:${m.name}@returns`, api.wc.className);
    checkText(m.throws, `wc:${m.name}@throws`, api.wc.className);
    for (const p of m.params ?? []) {
      checkText(
        p.description,
        `wc:${m.name}@param ${p.name}`,
        api.wc.className,
      );
    }
  }
  for (const t of api.wc.types) {
    checkText(t.summary, `wc:${t.name}`, t.name);
    checkText(t.remarks, `wc:${t.name}@remarks`, t.name);
    for (const m of t.members) {
      checkText(m.description, `wc:${t.name}.${m.name}`, t.name);
      checkText(m.remarks, `wc:${t.name}.${m.name}@remarks`, t.name);
      checkText(m.returns, `wc:${t.name}.${m.name}@returns`, t.name);
      checkText(m.throws, `wc:${t.name}.${m.name}@throws`, t.name);
      for (const p of m.params) {
        checkText(
          p.description,
          `wc:${t.name}.${m.name}@param ${p.name}`,
          t.name,
        );
      }
    }
  }
  if (broken.length > 0) {
    console.error(`Unresolved JSDoc {@link} targets:\n${broken.join("\n")}`);
    process.exit(1);
  }
}

validateJsDocLinks(model);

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
