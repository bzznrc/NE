declare module '*.yaml' {
  const document: import('../core/types').ScriptDocument;
  export const sourceHash: string;
  export default document;
}
