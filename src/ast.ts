// TypeScript 7.1's own AST module, copied by scripts/sync-typescript-files.js. Its guards,
// visitors and token helpers read nodes by kind and property, so they work unchanged on the
// 7.1-shaped nodes that `Program.getSourceFile` returns from every backend.
export * from './typescript71/dist/ast/index.js'
