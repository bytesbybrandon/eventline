import type { ComponentType } from "react";
import GettingStarted from "./GettingStarted";
import ReadingTheDiagram from "./ReadingTheDiagram";
import LoadsAndPromises from "./LoadsAndPromises";
import ArchLanguage from "./ArchLanguage";
import Rules from "./Rules";

export interface DocPage {
  slug: string;
  title: string;
  section: "Guide" | "Reference";
  summary: string;
  Component: ComponentType;
}

export const DOC_PAGES: DocPage[] = [
  { slug: "getting-started", title: "Getting started", section: "Guide", summary: "Import a model, say what it has to handle, make a decision.", Component: GettingStarted },
  { slug: "reading-the-diagram", title: "Reading the diagram", section: "Guide", summary: "Node kinds, pushed and pulled edges, trace and timeline.", Component: ReadingTheDiagram },
  { slug: "loads", title: "Loads and promises", section: "Guide", summary: "Say how much traffic arrives and what must keep working, and see what that adds.", Component: LoadsAndPromises },
  { slug: "arch-language", title: "The .arch language", section: "Reference", summary: "Every statement and setting of the architecture text.", Component: ArchLanguage },
  { slug: "rules", title: "Rules and findings", section: "Reference", summary: "What each rule checks, why it matters and how to fix it.", Component: Rules },
];
