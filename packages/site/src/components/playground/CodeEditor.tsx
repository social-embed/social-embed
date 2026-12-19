import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import {
  bracketMatching,
  defaultHighlightStyle,
  syntaxHighlighting,
} from "@codemirror/language";
import { Compartment, EditorState } from "@codemirror/state";
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { seDark } from "./codemirror-dark";
import { seLight } from "./codemirror-light";

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language?: "html" | "javascript";
  theme?: "light" | "dark" | "auto";
  className?: string;
  readOnly?: boolean;
}

function getDocumentTheme(): "light" | "dark" {
  return document.documentElement.getAttribute("data-theme") === "light"
    ? "light"
    : "dark";
}

function getServerDocumentTheme(): "light" | "dark" {
  return "dark";
}

function subscribeDocumentTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributeFilter: ["data-theme"],
    attributes: true,
  });
  return () => observer.disconnect();
}

/**
 * CodeMirror 6 editor wrapper for React.
 * Manages EditorView lifecycle manually since no native React wrapper exists.
 */
export function CodeEditor({
  value,
  onChange,
  language = "html",
  theme = "auto",
  className = "",
  readOnly = false,
}: CodeEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const themeCompartmentRef = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  const isInternalChange = useRef(false);
  const isExternalSync = useRef(false);
  const documentTheme = useSyncExternalStore(
    subscribeDocumentTheme,
    getDocumentTheme,
    getServerDocumentTheme,
  );
  const resolvedTheme = theme === "auto" ? documentTheme : theme;

  // Keep onChange ref updated for the CodeMirror update listener
  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  });

  // Read the latest value/theme when creating the editor without making the
  // editor recreate on every keystroke or theme switch (preserving undo history).
  const getInitialDoc = useEffectEvent(() => value);
  const getInitialTheme = useEffectEvent(() => resolvedTheme);

  // Create editor on mount
  useLayoutEffect(() => {
    if (!containerRef.current) return;

    const extensions = [
      EditorState.readOnly.of(readOnly),
      lineNumbers(),
      EditorView.editable.of(!readOnly),
      EditorView.contentAttributes.of({
        "aria-label":
          language === "html" ? "HTML code editor" : "JavaScript code editor",
      }),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      history(),
      bracketMatching(),
      closeBrackets(),
      syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
      keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap]),
      language === "html" ? html() : javascript(),
      EditorView.updateListener.of((update) => {
        // Only fire onChange for user edits, not external syncs
        if (update.docChanged && !isExternalSync.current) {
          isInternalChange.current = true;
          onChangeRef.current(update.state.doc.toString());
        }
      }),
      EditorView.theme({
        ".cm-content": {
          fontFamily: "var(--font-ibm-plex-mono)",
          lineHeight: "1.5",
          padding: "8px 0",
        },
        ".cm-gutters": {
          borderRight: "none",
          lineHeight: "1.5",
        },
        ".cm-scroller": {
          fontFamily: "var(--font-ibm-plex-mono)",
          lineHeight: "1.5",
          overflow: "auto",
        },
        "&": {
          fontSize: "13px",
          height: "100%",
        },
        "&.cm-focused": {
          outline: "2px solid var(--focus-ring)",
          outlineOffset: "-2px",
        },
      }),
      themeCompartmentRef.current.of(
        getInitialTheme() === "dark" ? seDark : seLight,
      ),
    ];

    const state = EditorState.create({
      doc: getInitialDoc(),
      extensions,
    });

    const view = new EditorView({
      parent: containerRef.current,
      state,
    });

    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [language, readOnly]);

  // Reconfigure theme in place without losing cursor or undo history
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: themeCompartmentRef.current.reconfigure(
        resolvedTheme === "dark" ? seDark : seLight,
      ),
    });
  }, [resolvedTheme]);

  // Sync value from props (external changes)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    // Skip if this is an internal change (from typing)
    if (isInternalChange.current) {
      isInternalChange.current = false;
      return;
    }

    const currentDoc = view.state.doc.toString();
    if (currentDoc !== value) {
      // Mark as external sync so updateListener doesn't fire onChange
      isExternalSync.current = true;
      view.dispatch({
        changes: { from: 0, insert: value, to: currentDoc.length },
      });
      isExternalSync.current = false;
    }
  }, [value]);

  return (
    <div className={`h-full overflow-hidden ${className}`} ref={containerRef} />
  );
}
