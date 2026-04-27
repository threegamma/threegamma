import { getAllFrameworkFiles } from "../src/sandbox/framework-files";

const files = await getAllFrameworkFiles();
files.sort((a, b) => a.sandboxPath.localeCompare(b.sandboxPath));

for (const f of files) {
  console.log(f.sandboxPath);
}

console.log(`\n${files.length} files`);
