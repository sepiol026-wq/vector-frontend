// Public report contract. No raw module source or tool prompts are stored here.
export const REVIEW_ENGINE = "reader-1";
export type ReviewSymbol = {
  name:string;line:number;end:number;calls:string[];branches:number;decorators:string[];async:boolean;
  suggestion?:string;summary?:string;
};
export type ReviewEvent = {kind:string;name:string;line:number;symbol:number|null};
export type LintIssue = {line:number;rule:string;message:string};
export type ReviewReference = {file:number;line:number;description:string;type:string};
export type ReviewFile = {
  id:number;path:string;lines:number;chars:number;partial:boolean;issue:string|null;issueLine:number|null;
  imports:string[];events:ReviewEvent[];symbols:ReviewSymbol[];lint:LintIssue[];linted:boolean;
  functionCount:number;nodeCount:number;linesSent:number;
};
export type ReviewReport = {
  engine:string;files:ReviewFile[];references:ReviewReference[];totalFiles:number;indexedFiles:number;
  linesSent:number;charsSent:number;partial:boolean;elapsedMs:number;modelOutput:"untrusted";
  steps:{name:string;file?:number;ms:number;ok:boolean}[];
};
