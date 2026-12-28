import {Compartment,EditorState,StateEffect,StateField,type Extension} from "@codemirror/state";
import {EditorView,Decoration,lineNumbers,highlightActiveLineGutter,highlightSpecialChars,drawSelection} from "@codemirror/view";
import {bracketMatching,syntaxHighlighting,HighlightStyle,foldGutter} from "@codemirror/language";
import {SearchCursor} from "@codemirror/search";
import {python} from "@codemirror/lang-python";
import {tags as t} from "@lezer/highlight";

type Selection={from:number;to:number;whole?:boolean};
const show=StateEffect.define<Selection|null>();
const marker=StateField.define({
  create:()=>Decoration.none,
  update:(previous,tr)=>{
    for(const effect of tr.effects)if(effect.is(show)){
      const range=effect.value;
      if(!range)return Decoration.none;
      const item=range.whole?Decoration.line({class:"code-current"}).range(range.from):
        Decoration.mark({class:"code-match"}).range(range.from,range.to);
      return Decoration.set([item]);
    }
    return previous;
  },
  provide:f=>EditorView.decorations.from(f)
});
const light=HighlightStyle.define([
  {tag:[t.keyword,t.controlKeyword,t.modifier,t.operatorKeyword],color:"#deb2ff"},
  {tag:[t.function(t.variableName),t.function(t.propertyName),t.definition(t.variableName)],color:"#81ddff"},
  {tag:[t.string,t.special(t.string),t.regexp],color:"#bbedd1"},
  {tag:[t.className,t.typeName,t.namespace,t.standard(t.variableName)],color:"#ffd091"},
  {tag:[t.number,t.bool,t.null,t.atom,t.self],color:"#ffa6b3"},
  {tag:[t.comment,t.lineComment,t.blockComment],color:"#91a6b0",fontStyle:"italic"},
  {tag:[t.operator,t.meta,t.propertyName],color:"#9cc0fc"},
  {tag:t.punctuation,color:"#b6c8d3"},
]);
export function createEditor(parent:HTMLElement,code:string,language:string,label:string,wrap:boolean,onSelect:(line:number)=>void){
  const wrapping=new Compartment(),syntax=new Compartment();
  const extensions:Extension[]=[
    EditorState.readOnly.of(true),EditorView.editable.of(false),EditorView.contentAttributes.of({tabindex:"0","aria-label":label,spellcheck:"false"}),
    drawSelection(),highlightSpecialChars(),highlightActiveLineGutter(),bracketMatching(),marker,
    wrapping.of(wrap?EditorView.lineWrapping:[]),EditorState.tabSize.of(4),
    lineNumbers({domEventHandlers:{click(view,line){
      const n=view.state.doc.lineAt(line.from).number;
      go(n);return true;
    }}}),
    syntax.of(language==="python"?python():[]),
    syntaxHighlighting(light),foldGutter({openText:"⌄",closedText:"›"}),
    EditorView.updateListener.of(u=>{if(u.selectionSet)onSelect(u.state.doc.lineAt(u.state.selection.main.head).number)}),
  ];
  const view=new EditorView({doc:code,extensions,parent});
  let disposed=false;
  if(["js","ts","typescript","javascript","json"].includes(language)){
    const parser=language==="json"?import("@codemirror/lang-json").then(m=>m.json()):import("@codemirror/lang-javascript").then(m=>m.javascript({typescript:["ts","typescript"].includes(language)}));
    parser.then(p=>{if(!disposed)view.dispatch({effects:syntax.reconfigure(p)})}).catch(()=>{});
  }
  function focus(range:Selection){
    view.dispatch({selection:{anchor:range.from,head:range.to},effects:[show.of(range),EditorView.scrollIntoView(range.from,{y:"center",x:"nearest"})]});
  }
  function go(n:number){
    const row=view.state.doc.line(Math.min(view.state.doc.lines,Math.max(1,Math.floor(n))));
    focus({from:row.from,to:row.from,whole:true});onSelect(row.number);
  }
  let matches:Selection[]=[];
  return {
    go,refresh(){view.requestMeasure()},
    wrap(value:boolean){view.dispatch({effects:wrapping.reconfigure(value?EditorView.lineWrapping:[])})},
    find(input:string){
      matches=[];
      if(input){
        const cursor=new SearchCursor(view.state.doc,input,0,undefined,s=>s.toLowerCase());
        while(!cursor.next().done&&matches.length<10000)matches.push({...cursor.value});
      }
      if(matches[0])focus(matches[0]);else view.dispatch({effects:show.of(null)});
      return matches.length;
    },
    match(index:number){if(matches[index])focus(matches[index]!)},
    selected(){return view.state.sliceDoc(view.state.selection.main.from,view.state.selection.main.to)},
    destroy(){disposed=true;view.destroy()}
  };
}
