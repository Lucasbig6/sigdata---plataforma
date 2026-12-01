"use client";

import type { NotebookBlock } from "@shared/domain/cells";
import { InputBlock } from "./input-block";
import { SqlBlock } from "./sql-block";
import { TextBlock } from "./text-block";
import { VizBlock } from "./viz-block";

/** Bloco do notebook conforme o tipo. */
export const BlockView = ({ projectId, block }: { projectId: string; block: NotebookBlock }) => {
  switch (block.type) {
    case "texto":
      return <TextBlock projectId={projectId} block={block} />;
    case "visualizacao":
      return <VizBlock projectId={projectId} block={block} />;
    case "input":
      return <InputBlock projectId={projectId} block={block} />;
    default:
      return <SqlBlock projectId={projectId} block={block} />;
  }
};
