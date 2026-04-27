import * as diff from "diff";

/**
 * Create a diff between two text strings using line-by-line comparison
 */
export function createDiff(oldText: string | null | undefined, newText: string | null | undefined) {
  return diff.diffLines(oldText || "", newText || "", {
    ignoreWhitespace: true,
    ignoreNewlineAtEof: true,
  });
}

export type DiffChange = {
  count: number;
  added?: boolean;
  removed?: boolean;
  value: string | null | undefined;
};

interface DiffDisplayProps {
  diff: DiffChange[];
}

/**
 * Displays a side-by-side diff view with line numbers and color-coded changes
 */
export function DiffDisplay({ diff }: DiffDisplayProps) {
  let oldLineNumber = 0;
  let newLineNumber = 0;

  return (
    <div className="font-mono text-sm max-h-96 overflow-y-auto border rounded-lg">
      {/* Header */}
      <div className="flex bg-gray-100 text-gray-600 text-xs font-medium border-b">
        <div className="w-20 px-2 py-2 border-r border-gray-200 flex justify-between">
          <span>Old</span>
          <span>New</span>
        </div>
        <div className="px-2 py-2 flex-1">Content</div>
      </div>

      {diff.flatMap((change, index) => {
        // Handle null/undefined values from diff library
        const lines = (change.value || "").split("\n");
        // Remove empty line at the end if it exists (from split)
        if (lines[lines.length - 1] === "") {
          lines.pop();
        }

        return lines.map((line, lineIndex) => {
          let oldLine = "";
          let newLine = "";
          let prefix = "";

          if (change.added) {
            newLine = (newLineNumber + 1).toString();
            newLineNumber++;
            prefix = "+ ";
          } else if (change.removed) {
            oldLine = (oldLineNumber + 1).toString();
            oldLineNumber++;
            prefix = "- ";
          } else {
            // Unchanged
            oldLine = (oldLineNumber + 1).toString();
            newLine = (newLineNumber + 1).toString();
            oldLineNumber++;
            newLineNumber++;
            prefix = "  ";
          }

          return (
            <div
              key={`${index}-${lineIndex}`}
              className={`flex ${
                change.added
                  ? "bg-green-50 text-green-800 border-l-4 border-green-400"
                  : change.removed
                    ? "bg-red-50 text-red-800 border-l-4 border-red-400"
                    : "bg-gray-50 text-gray-600"
              }`}
            >
              <div className="w-20 px-2 py-1 text-xs text-gray-500 border-r border-gray-200 flex justify-between">
                <span>{oldLine || " "}</span>
                <span>{newLine || " "}</span>
              </div>
              <div className="px-2 py-1 flex-1">
                <span
                  className={
                    change.added
                      ? "text-green-600"
                      : change.removed
                        ? "text-red-600"
                        : "text-gray-400"
                  }
                >
                  {prefix}
                </span>
                {line}
              </div>
            </div>
          );
        });
      })}
    </div>
  );
}
