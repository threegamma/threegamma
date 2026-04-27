// Constants for SEARCH/REPLACE block markers
const SEARCH_BLOCK_START = "------- SEARCH";

const SEARCH_BLOCK_START_REGEX = /^[-]{3,} SEARCH>?$/;
const SEARCH_BLOCK_END_REGEX = /^[=]{3,}$/;
const REPLACE_BLOCK_END_REGEX = /^[+]{3,} REPLACE>?$/;

export function isSearchBlockStart(line: string): boolean {
  return SEARCH_BLOCK_START_REGEX.test(line);
}

export function isSearchBlockEnd(line: string): boolean {
  return SEARCH_BLOCK_END_REGEX.test(line);
}

export function isReplaceBlockEnd(line: string): boolean {
  return REPLACE_BLOCK_END_REGEX.test(line);
}

export function lineTrimmedFallbackMatch(
  originalContent: string,
  searchContent: string,
  startIndex: number,
): [number, number] | false {
  const originalLines = originalContent.split("\n");
  const searchLines = searchContent.split("\n");

  if (searchLines[searchLines.length - 1] === "") {
    searchLines.pop();
  }

  let startLineNum = 0;
  let currentIndex = 0;
  while (currentIndex < startIndex && startLineNum < originalLines.length) {
    currentIndex += originalLines[startLineNum].length + 1;
    startLineNum++;
  }

  for (let i = startLineNum; i <= originalLines.length - searchLines.length; i++) {
    let matches = true;
    for (let j = 0; j < searchLines.length; j++) {
      if (originalLines[i + j].trim() !== searchLines[j].trim()) {
        matches = false;
        break;
      }
    }

    if (matches) {
      let matchStartIndex = 0;
      for (let k = 0; k < i; k++) {
        matchStartIndex += originalLines[k].length + 1;
      }

      let matchEndIndex = matchStartIndex;
      for (let k = 0; k < searchLines.length; k++) {
        matchEndIndex += originalLines[i + k].length;
        if (i + k < originalLines.length - 1) {
          matchEndIndex += 1;
        }
      }

      return [matchStartIndex, matchEndIndex];
    }
  }

  return false;
}

export function blockAnchorFallbackMatch(
  originalContent: string,
  searchContent: string,
  startIndex: number,
): [number, number] | false {
  const originalLines = originalContent.split("\n");
  const searchLines = searchContent.split("\n");

  if (searchLines[searchLines.length - 1] === "") {
    searchLines.pop();
  }

  if (searchLines.length < 3) {
    return false;
  }

  const firstLineSearch = searchLines[0].trim();
  const lastLineSearch = searchLines[searchLines.length - 1].trim();
  const searchBlockSize = searchLines.length;

  let startLineNum = 0;
  let currentIndex = 0;
  while (currentIndex < startIndex && startLineNum < originalLines.length) {
    currentIndex += originalLines[startLineNum].length + 1;
    startLineNum++;
  }

  for (let i = startLineNum; i <= originalLines.length - searchBlockSize; i++) {
    if (originalLines[i].trim() !== firstLineSearch) {
      continue;
    }

    if (originalLines[i + searchBlockSize - 1].trim() !== lastLineSearch) {
      continue;
    }

    let matchStartIndex = 0;
    for (let k = 0; k < i; k++) {
      matchStartIndex += originalLines[k].length + 1;
    }

    let matchEndIndex = matchStartIndex;
    for (let k = 0; k < searchBlockSize; k++) {
      matchEndIndex += originalLines[i + k].length;
      if (k < searchBlockSize - 1) {
        matchEndIndex += 1;
      }
    }

    return [matchStartIndex, matchEndIndex];
  }

  return false;
}

export function applyDiffBlocks(diffContent: string, originalContent: string): string {
  let result = "";
  let lastProcessedIndex = 0;

  const lines = diffContent.split("\n");

  let currentSearchContent = "";
  let currentReplaceContent = "";
  let inSearch = false;
  let inReplace = false;
  let searchMatchIndex = -1;
  let searchEndIndex = -1;

  const replacements: Array<{ start: number; end: number; content: string }> = [];

  for (const line of lines) {
    if (isSearchBlockStart(line)) {
      inSearch = true;
      currentSearchContent = "";
      currentReplaceContent = "";
      continue;
    }

    if (isSearchBlockEnd(line)) {
      inSearch = false;
      inReplace = true;

      if (!currentSearchContent || currentSearchContent.trim() === "") {
        if (originalContent.length === 0) {
          searchMatchIndex = 0;
          searchEndIndex = 0;
        } else {
          searchMatchIndex = 0;
          searchEndIndex = originalContent.length;
        }
      } else {
        const exactIndex = originalContent.indexOf(currentSearchContent, lastProcessedIndex);
        if (exactIndex !== -1) {
          searchMatchIndex = exactIndex;
          searchEndIndex = exactIndex + currentSearchContent.length;
        } else {
          const lineMatch = lineTrimmedFallbackMatch(
            originalContent,
            currentSearchContent,
            lastProcessedIndex,
          );
          if (lineMatch) {
            [searchMatchIndex, searchEndIndex] = lineMatch;
          } else {
            const blockMatch = blockAnchorFallbackMatch(
              originalContent,
              currentSearchContent,
              lastProcessedIndex,
            );
            if (blockMatch) {
              [searchMatchIndex, searchEndIndex] = blockMatch;
            } else {
              throw new Error(
                `The SEARCH block:\n${currentSearchContent.trimEnd()}\n...does not match anything in the file.`,
              );
            }
          }
        }
      }
      continue;
    }

    if (isReplaceBlockEnd(line)) {
      if (searchMatchIndex === -1) {
        throw new Error("Invalid SEARCH/REPLACE block structure");
      }

      let replacementContent = currentReplaceContent;
      if (replacementContent.endsWith("\n") && !currentSearchContent.endsWith("\n")) {
        replacementContent = replacementContent.slice(0, -1);
      }
      replacements.push({
        start: searchMatchIndex,
        end: searchEndIndex,
        content: replacementContent,
      });

      lastProcessedIndex = searchEndIndex;
      inSearch = false;
      inReplace = false;
      currentSearchContent = "";
      currentReplaceContent = "";
      searchMatchIndex = -1;
      searchEndIndex = -1;
      continue;
    }

    if (inSearch) {
      currentSearchContent += `${line}\n`;
    } else if (inReplace) {
      currentReplaceContent += `${line}\n`;
    }
  }

  if (inReplace && searchMatchIndex !== -1) {
    let replacementContent = currentReplaceContent;
    if (replacementContent.endsWith("\n") && !currentSearchContent.endsWith("\n")) {
      replacementContent = replacementContent.slice(0, -1);
    }
    replacements.push({
      start: searchMatchIndex,
      end: searchEndIndex,
      content: replacementContent,
    });
  }

  replacements.sort((a, b) => a.start - b.start);

  let currentPos = 0;
  for (const replacement of replacements) {
    result += originalContent.slice(currentPos, replacement.start);
    result += replacement.content;
    currentPos = replacement.end;
  }

  result += originalContent.slice(currentPos);

  return result.trimEnd();
}

export { SEARCH_BLOCK_START };
