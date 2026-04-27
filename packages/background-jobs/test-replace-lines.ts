// Test the splice logic for replaceLinesInFile
import { logger } from "@fifth-door/logger";

// Simulate the current implementation
function testReplace(lines: string[], startLine: number, endLine: number, newContent: string) {
  const newContentLines = newContent.split("\n");
  const copy = [...lines];
  copy.splice(startLine - 1, endLine - startLine + 1, ...newContentLines);
  return copy;
}

// Test case 1: Replace lines 2-3 with new content
const test1 = ["line 1", "line 2", "line 3", "line 4", "line 5"];

logger.info("Test 1: Replace lines 2-3");
logger.info("Original:", test1);
logger.info("Replace lines 2-3 with 'NEW LINE'");
logger.info("Result:", testReplace(test1, 2, 3, "NEW LINE"));
logger.info("Expected: ['line 1', 'NEW LINE', 'line 4', 'line 5']");

logger.info("--------------------------------");

// Test case 2: Replace single line
logger.info("Test 2: Replace line 3 only");
logger.info("Original:", test1);
logger.info("Replace line 3 with 'REPLACED'");
logger.info("Result:", testReplace(test1, 3, 3, "REPLACED"));
logger.info("Expected: ['line 1', 'line 2', 'REPLACED', 'line 4', 'line 5']");

logger.info("--------------------------------");

// Test case 3: Replace with multiple lines
logger.info("Test 3: Replace line 2 with multiple lines");
logger.info("Original:", test1);
logger.info("Replace line 2 with 'NEW1\\nNEW2\\nNEW3'");
logger.info("Result:", testReplace(test1, 2, 2, "NEW1\nNEW2\nNEW3"));
logger.info("Expected: ['line 1', 'NEW1', 'NEW2', 'NEW3', 'line 3', 'line 4', 'line 5']");
