export function ModuleSourceSkeleton(){
  return <div aria-busy="true" className="module-detail" style={{paddingTop:96}}>
    <div className="detail-header">
      <div className="detail-cover"/>
      <div style={{display:"grid",gap:18}}>
        {[60,30,86,45].map((size,i)=><span key={size} style={{width:size+"%",height:i===0?36:20,background:"#18181a",borderRadius:10}}/>)}
      </div>
    </div>
  </div>
}
