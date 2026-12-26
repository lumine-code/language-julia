const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("Julia upstream structural queries", () => {
  let editor;

  beforeEach(async () => {
    for (const name of ["language-gfm", "language-regex", "language-shellscript", "language-julia"])
      await lumine.packages.activatePackage(name);
    editor = await lumine.workspace.open("structure.jl");
    editor.setTabLength(2);
  });

  afterEach(() => editor.destroy());

  it("folds and indents unindented blocks including branch bodies", async () => {
    editor.setText("function greet(name)\nif name\nreturn name\nelse\nreturn nothing\nend\nend");
    assert.equal(await editor.whenGrammarSettled(), true);
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
    assert.equal(editor.isFoldableAtBufferRow(0), true);
    await editor.autoIndentBufferRows(0, 6);
    assert.deepEqual(
      [1, 2, 3, 4, 5, 6].map((row) => editor.indentationForBufferRow(row)),
      [1, 2, 1, 2, 1, 0],
    );
  });

  it("injects docstrings, explicit markdown, regex and commands without ordinary strings", async () => {
    editor.setText(
      '"""**Function docs**"""\nfunction greet()\nend\npattern = r"[a-z]+"\nreadme = md"**Hello**"\ncmd = `echo hello`\nplain = "[ordinary]"\n',
    );
    assert.equal(await editor.whenGrammarSettled(), true);
    const scopes = (row, col) =>
      editor.scopeDescriptorForBufferPosition([row, col]).getScopesArray();
    assert.ok(scopes(0, 6).includes("source.gfm"));
    assert.ok(scopes(3, 14).includes("source.regexp"));
    assert.ok(scopes(4, 15).includes("source.gfm"));
    assert.ok(scopes(5, 8).includes("source.shell"));
    assert.ok(!scopes(6, 11).includes("source.regexp"));
    assert.ok(!scopes(6, 11).includes("source.gfm"));
  });

  it("keeps Julia interpolation outside shell content", async () => {
    editor.setText("cmd = `echo $name`\n");
    assert.equal(await editor.whenGrammarSettled(), true);
    assert.ok(
      editor.scopeDescriptorForBufferPosition([0, 8]).getScopesArray().includes("source.shell"),
    );
    assert.ok(
      !editor.scopeDescriptorForBufferPosition([0, 13]).getScopesArray().includes("source.shell"),
    );
  });
});
